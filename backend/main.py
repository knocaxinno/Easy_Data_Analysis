from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel

from backend.doc_engine import HAS_DOCX, HAS_PDF, refine_document, refine_documents_bundle
from backend.insight_engine import run_auto_discovery_analysis, run_multi_auto_discovery_analysis
from backend.llm_planner import (
    DAILY_LIMIT,
    LLM_MODEL,
    LLM_SMART_MODEL,
    check_access_allowed,
    curate_auto_insights,
    generate_doc_qa,
    generate_multi_query_code,
    generate_query_code,
    is_llm_available,
    is_open_ended_prompt,
    plan_from_prompt,
    refine_user_prompt,
    summarize_analysis_result,
)
from backend.ml_engine import (
    HAS_LGBM,
    HAS_SM,
    HAS_XGB,
    load_dataframe,
    profile_dataframe,
    run_tabular_analysis,
)
from backend.preprocess_engine import prepare_multi_tables, run_separate_tables_summary
from backend.query_engine import execute_multi_query_code, execute_query_code
from backend.schemas import (
    AnalysisPlan,
    AnalysisResult,
    AnalysisSpec,
    ChartPayload,
    KnowledgeDoc,
    PromptRefineResponse,
    QAPair,
)

ROOT_DIR = Path(__file__).resolve().parent.parent
MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB

ALLOWED_STATIC_FILES: dict[str, tuple[str, str]] = {
    "index.html": ("index.html", "text/html; charset=utf-8"),
    "styles.css": ("styles.css", "text/css; charset=utf-8"),
    "app.js": ("app.js", "application/javascript; charset=utf-8"),
    "engine.js": ("engine.js", "application/javascript; charset=utf-8"),
}

MODEL_ALIAS_MAP = {
    "auto": "auto",
    "lightgbm": "lightgbm",
    "lgbm": "lightgbm",
    "xgb": "xgboost",
    "xgboost": "xgboost",
    "rf": "random_forest",
    "random_forest": "random_forest",
    "linear": "ridge",
    "ridge": "ridge",
    "arima": "auto_arima",
    "chronos": "auto_arima",
    "auto_arima": "auto_arima",
    "isolation": "isolation_forest",
    "isolation_forest": "isolation_forest",
    "kmeans": "kmeans",
}

VALID_TASKS = {"query", "comprehensive", "profile", "aggregate", "predict", "classify", "forecast", "anomaly", "cluster"}

app = FastAPI(
    title="Easy Data Analysis API",
    version="1.2.0",
    docs_url="/api/docs",
    redoc_url=None,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://knocaxinno.github.io",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
        "http://localhost:3000",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


class JsonAnalyzeRequest(BaseModel):
    filename: str = "data.csv"
    csv_text: str
    prompt: str = ""
    task: str = "comprehensive"
    model: str = "auto"
    target_col: str = ""
    access_code: str = ""


async def _read_upload(file: UploadFile) -> tuple[str, bytes]:
    filename = file.filename or "uploaded_file"
    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="빈 파일입니다.")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"파일 크기가 제한({MAX_UPLOAD_BYTES // (1024 * 1024)}MB)을 초과했습니다.",
        )
    return filename, raw


def _execute_tabular_pipeline(
    filename: str,
    raw: bytes,
    prompt: str,
    task: str,
    model: str,
    target_col: str,
    access_code: str,
) -> AnalysisResult:
    try:
        df = load_dataframe(filename, raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"표 데이터 로딩 실패: {exc}") from exc

    profile = profile_dataframe(df)
    norm_task = task if task in VALID_TASKS else "comprehensive"
    norm_model = MODEL_ALIAS_MAP.get((model or "auto").lower(), "auto")
    clean_target = target_col.strip() if target_col and target_col.strip() in df.columns else None

    fallback_plan = AnalysisPlan(
        data_type="tabular",
        status="ready",
        analysis=AnalysisSpec(
            task=norm_task,  # type: ignore[arg-type]
            target_column=clean_target,
            feature_columns=[],
            model=norm_model,  # type: ignore[arg-type]
        ),
    )

    plan = fallback_plan
    used_llm = False
    access_notice = ""
    llm_access_ok = False

    def _run_discovery(active_plan: AnalysisPlan) -> AnalysisResult:
        nonlocal used_llm, llm_access_ok, access_notice
        c_fn = None
        if is_llm_available():
            if not llm_access_ok:
                allowed, msg = check_access_allowed(access_code)
                llm_access_ok = allowed
                if not allowed and not access_notice:
                    access_notice = msg
            if llm_access_ok:
                c_fn = curate_auto_insights
        res = run_auto_discovery_analysis(df, active_plan, curate_fn=c_fn)
        used_llm = used_llm or res.used_llm
        return res

    # Fast path: blank or vague open-ended request with default task -> 4-step auto-discovery
    if norm_task == "comprehensive" and is_open_ended_prompt(prompt):
        result = _run_discovery(plan)
        result.used_llm = used_llm
        notices = [n for n in [plan.inference_note, access_notice] if n and n.strip()]
        if notices:
            result.metrics["notice"] = " / ".join(notices)
        return result

    if prompt.strip():
        if is_llm_available():
            allowed, msg = check_access_allowed(access_code)
            if allowed:
                llm_access_ok = True
                plan, planned_by_llm, llm_err = plan_from_prompt(prompt, profile, fallback_plan)
                used_llm = used_llm or planned_by_llm
                if llm_err:
                    access_notice = llm_err
            else:
                access_notice = msg
        else:
            access_notice = "Gemini 연동이 설정되지 않아 자동 분석 모드로 실행했습니다."

    if plan.status in ("clarify", "unsupported"):
        if len(df) >= 2 and len(df.columns) >= 1:
            reason = (plan.clarification or "").strip()
            fallback_note = (
                f"추론·대체 실행: {reason} → 파일 전체 자동 핵심 분석으로 정리했습니다."
                if reason
                else "지시문과 정확히 일치하는 열이 없어 파일 전체 자동 핵심 분석으로 정리했습니다."
            )
            plan = AnalysisPlan(
                data_type="tabular",
                status="ready",
                inference_note=fallback_note,
                analysis=AnalysisSpec(
                    task="comprehensive",
                    target_column=clean_target,
                    feature_columns=[],
                    model=norm_model,  # type: ignore[arg-type]
                ),
            )
        else:
            return AnalysisResult(
                status=plan.status,
                clarification=plan.clarification or "분석 대상 열 또는 조건을 구체적으로 입력해 주십시오.",
                executed_plan=plan,
                selected_model="none",
                selected_model_reason="추가 확인 필요",
                metrics={"rows_used": len(df)},
                chart=ChartPayload(type="bar", title="입력 확인 필요", labels=["전체 행"], values=[float(len(df))], unit="행"),
                tables=[],
                report_summary=plan.clarification or "분석 요청을 처리하기 위해 추가 정보가 필요합니다.",
                used_llm=used_llm,
            )

    result: AnalysisResult | None = None
    ran_discovery = False
    if plan.analysis.task == "query" and prompt.strip() and is_llm_available():
        last_err = ""
        for attempt in range(2):
            code, ok_gen, gen_err = generate_query_code(
                prompt,
                profile,
                inference_note=plan.inference_note or "",
                prev_error=last_err,
            )
            if not ok_gen:
                last_err = gen_err
                if "MAX_TOKENS" in gen_err.upper():
                    continue
                break
            try:
                result = execute_query_code(code, df, plan)
                used_llm = True
                break
            except Exception as exc:
                last_err = f"{type(exc).__name__}: {exc}"
        if result is None:
            print(f"[QUERY_FALLBACK] err={last_err}", flush=True)
            fallback_msg = "복잡한 조건 계산을 마무리하지 못해 파일 전체 자동 핵심 분석으로 대신 정리했습니다. 조건을 나누어 다시 요청해 보실 수 있습니다."
            plan.analysis.task = "comprehensive"
            plan.inference_note = f"{plan.inference_note} / {fallback_msg}" if plan.inference_note else fallback_msg

    if result is None:
        if plan.analysis.task == "comprehensive":
            result = _run_discovery(plan)
            ran_discovery = True
        else:
            try:
                result = run_tabular_analysis(df, plan)
            except ValueError as exc:
                raise HTTPException(status_code=400, detail=str(exc)) from exc
            except Exception as exc:
                raise HTTPException(status_code=500, detail=f"모델 학습 중 오류가 발생했습니다: {exc}") from exc

    should_summarize = (
        not ran_discovery
        and result.status == "ok"
        and plan.output.include_report_summary
        and is_llm_available()
        and (
            (bool(prompt.strip()) and used_llm)
            or (plan.analysis.task == "comprehensive")
        )
    )
    if should_summarize:
        if not llm_access_ok:
            allowed, msg = check_access_allowed(access_code)
            llm_access_ok = allowed
            if not allowed and not access_notice:
                access_notice = msg
        if llm_access_ok:
            summary_text, summarized = summarize_analysis_result(prompt, result)
            if summarized:
                result.report_summary = summary_text
                used_llm = True

    result.used_llm = used_llm
    notices = [n for n in [plan.inference_note, access_notice] if n and n.strip()]
    if notices:
        result.metrics["notice"] = " / ".join(notices)
    return result


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "engine": "python-cloud-run",
        "libraries": {
            "xgboost": HAS_XGB,
            "lightgbm": HAS_LGBM,
            "statsmodels": HAS_SM,
            "python_docx": HAS_DOCX,
            "pypdf": HAS_PDF,
        },
        "llm_enabled": is_llm_available(),
        "llm_model": LLM_MODEL if is_llm_available() else None,
        "llm_smart_model": LLM_SMART_MODEL if is_llm_available() else None,
        "access_code_required": bool(os.environ.get("TEAM_ACCESS_CODE", "").strip()),
        "daily_llm_limit": DAILY_LIMIT,
    }


@app.post("/api/profile")
async def api_profile(file: UploadFile = File(...)) -> dict[str, Any]:
    filename, raw = await _read_upload(file)
    try:
        df = load_dataframe(filename, raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"파일을 읽지 못했습니다: {exc}") from exc
    return {"filename": filename, "profile": profile_dataframe(df)}


@app.post("/api/analyze", response_model=AnalysisResult)
async def api_analyze(
    file: UploadFile = File(...),
    prompt: str = Form(""),
    task: str = Form("predict"),
    model: str = Form("auto"),
    target_col: str = Form(""),
    access_code: str = Form(""),
) -> AnalysisResult:
    filename, raw = await _read_upload(file)
    return _execute_tabular_pipeline(filename, raw, prompt, task, model, target_col, access_code)


@app.post("/api/analyze-json", response_model=AnalysisResult)
async def api_analyze_json(req: JsonAnalyzeRequest) -> AnalysisResult:
    raw = req.csv_text.encode("utf-8")
    if not raw.strip():
        raise HTTPException(status_code=400, detail="전송된 표 데이터가 비어 있습니다.")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="전송 데이터 크기가 15MB를 초과했습니다.")
    fname = req.filename if req.filename.lower().endswith(".csv") else f"{req.filename}.csv"
    return _execute_tabular_pipeline(
        fname, raw, req.prompt, req.task, req.model, req.target_col, req.access_code
    )


@app.post("/api/prepare-tables")
async def api_prepare_tables(files: list[UploadFile] = File(...)) -> dict[str, Any]:
    items: list[tuple[str, bytes]] = []
    total_size = 0
    for f in files[:10]:
        fname, raw = await _read_upload(f)
        total_size += len(raw)
        if total_size > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="전체 파일 용량이 15MB를 초과했습니다.")
        items.append((fname, raw))
    try:
        return prepare_multi_tables(items)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"표 자동 정리 실패: {exc}") from exc


class MultiTableItem(BaseModel):
    filename: str
    csv_text: str


class MultiTableAnalyzeRequest(BaseModel):
    tables: list[MultiTableItem]
    prompt: str = ""
    task: str = "comprehensive"
    model: str = "auto"
    access_code: str = ""


@app.post("/api/analyze-multi", response_model=AnalysisResult)
async def api_analyze_multi(req: MultiTableAnalyzeRequest) -> AnalysisResult:
    if not req.tables:
        raise HTTPException(status_code=400, detail="분석할 표 데이터가 없습니다.")
    loaded: list[tuple[str, Any]] = []
    total_bytes = 0
    for item in req.tables[:5]:
        raw = item.csv_text.encode("utf-8")
        total_bytes += len(raw)
        if total_bytes > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="전송 데이터 크기가 15MB를 초과했습니다.")
        fname = item.filename if item.filename.lower().endswith(".csv") else f"{item.filename}.csv"
        try:
            df = load_dataframe(fname, raw)
            if not df.empty:
                loaded.append((item.filename, df))
        except Exception:
            continue
    if not loaded:
        raise HTTPException(status_code=400, detail="유효한 표 데이터를 읽지 못했습니다.")

    plan = AnalysisPlan(
        data_type="tabular",
        status="ready",
        analysis=AnalysisSpec(task="comprehensive", model="auto"),
    )

    result: AnalysisResult | None = None
    used_llm = False
    open_ended = is_open_ended_prompt(req.prompt)
    if not open_ended and req.prompt.strip() and is_llm_available():
        allowed, _ = check_access_allowed(req.access_code)
        if allowed:
            dfs_map = {fn: df for fn, df in loaded}
            profiles = [{"filename": fn, "profile": profile_dataframe(df)} for fn, df in loaded]
            last_err = ""
            for _ in range(2):
                code, ok_gen, gen_err = generate_multi_query_code(
                    req.prompt, profiles, prev_error=last_err
                )
                if not ok_gen:
                    last_err = gen_err
                    break
                try:
                    result = execute_multi_query_code(code, dfs_map, plan)
                    used_llm = True
                    break
                except Exception as exc:
                    last_err = f"{type(exc).__name__}: {exc}"
            if result is None:
                print(f"[MULTI_QUERY_FALLBACK] err={last_err}", flush=True)

    if result is None:
        c_fn = None
        if is_llm_available():
            allowed, _ = check_access_allowed(req.access_code)
            if allowed:
                c_fn = curate_auto_insights
        result = run_multi_auto_discovery_analysis(loaded, plan, curate_fn=c_fn)
        if result is not None:
            used_llm = used_llm or result.used_llm
        else:
            result = run_separate_tables_summary(loaded, plan)
            if is_llm_available():
                allowed, _ = check_access_allowed(req.access_code)
                if allowed:
                    summary_text, summarized = summarize_analysis_result(req.prompt, result)
                    if summarized:
                        result.report_summary = summary_text
                        used_llm = True

    result.used_llm = used_llm
    return result


class PromptRefineRequest(BaseModel):
    filename: str = "data.csv"
    columns: list[str] = []
    sample_rows: list[dict[str, Any]] = []
    user_input: str = ""
    history: list[dict[str, str]] = []


@app.post("/api/refine-prompt", response_model=PromptRefineResponse)
async def api_refine_prompt(req: PromptRefineRequest) -> PromptRefineResponse:
    res = refine_user_prompt(
        filename=req.filename,
        columns=req.columns,
        sample_rows=req.sample_rows,
        user_input=req.user_input,
        history=req.history,
    )
    return PromptRefineResponse(**res)


@app.post("/api/document/refine", response_model=KnowledgeDoc)
async def api_document_refine(
    file: UploadFile = File(...),
    department: str = Form("미지정"),
    prompt: str = Form(""),
    access_code: str = Form(""),
) -> KnowledgeDoc:
    filename, raw = await _read_upload(file)
    try:
        doc = refine_document(filename, raw, department=department.strip() or "미지정")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"문서 구조화 실패: {exc}") from exc

    if is_llm_available() and (prompt.strip() or access_code.strip() or not os.environ.get("TEAM_ACCESS_CODE", "").strip()):
        allowed, _ = check_access_allowed(access_code)
        if allowed and doc.sections:
            raw_qa = generate_doc_qa(
                doc.metadata.title,
                [s.model_dump() for s in doc.sections[:6]],
            )
            valid_qa = [
                QAPair(
                    question=str(item["question"]),
                    answer=str(item["answer"]),
                    evidence_section_id=str(item.get("evidence_section_id") or "S-01"),
                )
                for item in raw_qa[:5]
                if isinstance(item, dict) and item.get("question") and item.get("answer")
            ]
            if valid_qa:
                doc.qa_pairs = valid_qa
                doc.used_llm = True

    return doc


@app.post("/api/document/refine-multi", response_model=KnowledgeDoc)
async def api_document_refine_multi(
    files: list[UploadFile] = File(...),
    department: str = Form("미지정"),
    prompt: str = Form(""),
    access_code: str = Form(""),
) -> KnowledgeDoc:
    items: list[tuple[str, bytes]] = []
    total_size = 0
    for f in files[:10]:
        fname, raw = await _read_upload(f)
        total_size += len(raw)
        if total_size > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail="전체 업로드 파일 용량이 15MB를 초과했습니다.")
        items.append((fname, raw))
    try:
        doc = refine_documents_bundle(items, department=department.strip() or "미지정")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"다중 문서 구조화 실패: {exc}") from exc

    if is_llm_available() and (prompt.strip() or access_code.strip() or not os.environ.get("TEAM_ACCESS_CODE", "").strip()):
        allowed, _ = check_access_allowed(access_code)
        if allowed and doc.sections:
            raw_qa = generate_doc_qa(
                doc.metadata.title,
                [s.model_dump() for s in doc.sections[:8]],
            )
            valid_qa = [
                QAPair(
                    question=str(item["question"]),
                    answer=str(item["answer"]),
                    evidence_section_id=str(item.get("evidence_section_id") or "S-01"),
                )
                for item in raw_qa[:5]
                if isinstance(item, dict) and item.get("question") and item.get("answer")
            ]
            if valid_qa:
                doc.qa_pairs = valid_qa
                doc.used_llm = True

    return doc


@app.get("/", include_in_schema=False)
def serve_index() -> FileResponse:
    return FileResponse(ROOT_DIR / "index.html", media_type="text/html; charset=utf-8")


@app.get("/{filename}", include_in_schema=False)
def serve_root_asset(filename: str) -> FileResponse:
    entry = ALLOWED_STATIC_FILES.get(filename)
    if not entry:
        raise HTTPException(status_code=404, detail="Not found")
    path = ROOT_DIR / entry[0]
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Not found")
    return FileResponse(path, media_type=entry[1])
