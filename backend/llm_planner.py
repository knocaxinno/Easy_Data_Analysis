from __future__ import annotations

import datetime as dt
import json
import os
import threading
from typing import Any

from backend.schemas import AnalysisPlan, AnalysisResult

try:
    from google import genai
    from google.genai import types
    HAS_GENAI = True
except Exception:
    HAS_GENAI = False

LLM_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
DAILY_LIMIT = int(os.environ.get("DAILY_LLM_LIMIT", "60"))
USE_VERTEX_AI = os.environ.get("USE_VERTEX_AI", "").strip().lower() in ("1", "true", "yes")
GCP_PROJECT = os.environ.get("GOOGLE_CLOUD_PROJECT", "").strip()
VERTEX_LOCATION = os.environ.get("VERTEX_LOCATION", "global").strip() or "global"

_lock = threading.Lock()
_usage = {"date": "", "count": 0}


def _backend_mode() -> str:
    if not HAS_GENAI:
        return "none"
    if USE_VERTEX_AI and GCP_PROJECT:
        return "vertex_adc"
    if os.environ.get("GEMINI_API_KEY", "").strip():
        return "ai_studio_key"
    return "none"


def is_llm_available() -> bool:
    return _backend_mode() != "none"


def check_access_allowed(access_code: str | None) -> tuple[bool, str]:
    required = os.environ.get("TEAM_ACCESS_CODE", "").strip()
    if required and (access_code or "").strip() != required:
        return False, "팀 접근 코드가 일치하지 않아 기본 자동 ML 모드로 실행합니다."
    today = dt.date.today().isoformat()
    with _lock:
        if _usage["date"] != today:
            _usage["date"] = today
            _usage["count"] = 0
        if _usage["count"] >= DAILY_LIMIT:
            return False, f"일일 프롬프트 호출 한도({DAILY_LIMIT}회)에 도달해 기본 자동 ML 모드로 실행합니다."
        _usage["count"] += 1
    return True, "ok"


_client_lock = threading.Lock()
_cached_client: Any = None


def _client():
    global _cached_client
    with _client_lock:
        if _cached_client is not None:
            return _cached_client
        mode = _backend_mode()
        if mode == "vertex_adc":
            _cached_client = genai.Client(vertexai=True, project=GCP_PROJECT, location=VERTEX_LOCATION)
        else:
            _cached_client = genai.Client(api_key=os.environ["GEMINI_API_KEY"].strip())
        return _cached_client


def _log_usage(stage: str, ok: bool, resp: Any = None, err: str = "") -> None:
    um = getattr(resp, "usage_metadata", None) if resp is not None else None
    rec = {
        "event": "gemini_call",
        "stage": stage,
        "backend": _backend_mode(),
        "model": LLM_MODEL,
        "ok": ok,
        "prompt_tokens": getattr(um, "prompt_token_count", 0) or 0,
        "output_tokens": getattr(um, "candidates_token_count", 0) or 0,
        "total_tokens": getattr(um, "total_token_count", 0) or 0,
    }
    if err:
        rec["error"] = err[:240]
    print(json.dumps(rec, ensure_ascii=False), flush=True)


def _trim_profile_for_llm(profile: dict[str, Any]) -> dict[str, Any]:
    cols = profile["columns"][:40]
    trimmed_rows = []
    for row in profile["sample_rows"][:3]:
        trimmed_rows.append({k: str(v)[:60] for k, v in list(row.items())[:40]})
    return {
        "rows": profile["rows"],
        "columns": cols,
        "sample_rows": trimmed_rows,
    }


def plan_from_prompt(prompt: str, profile: dict[str, Any], fallback_plan: AnalysisPlan) -> tuple[AnalysisPlan, bool, str]:
    if not prompt.strip() or not is_llm_available():
        return fallback_plan, False, ""

    valid_cols = [c["name"] for c in profile["columns"]]
    sys_msg = (
        "당신은 공공기관 데이터 분석 설계자입니다. "
        "사용자의 한국어 요청과 데이터 열 스키마를 보고 반드시 AnalysisPlan JSON 형식만 출력하십시오. "
        "규칙: 1) 열 이름은 반드시 제공된 columns 목록에 존재하는 정확한 문자열만 사용하십시오. "
        "2) 사용자가 특정 모델을 지정하지 않으면 analysis.model은 반드시 'auto'로 두십시오. "
        "3) 존재하지 않는 열을 요구하거나 분석이 불가능하면 status를 'clarify'로 두고 clarification에 한국어 1줄 질문을 적으십시오. "
        "4) 전체 열을 투입할 때는 feature_columns를 빈 배열 []로 두십시오. "
        "5) filters의 op가 'in'이면 value에 쉼표로 구분한 문자열(예: 'A,B')을 넣으십시오. "
        "6) 사용자가 특정 열 1개만 지정하지 않고 파일 전체의 패턴·종합 분석·분류·특이사항을 포괄적으로 물으면 analysis.task를 'comprehensive'로 두십시오."
    )
    compact = _trim_profile_for_llm(profile)
    user_payload = {
        "user_prompt": prompt.strip()[:800],
        **compact,
    }

    try:
        resp = _client().models.generate_content(
            model=LLM_MODEL,
            contents=json.dumps(user_payload, ensure_ascii=False),
            config=types.GenerateContentConfig(
                system_instruction=sys_msg,
                response_mime_type="application/json",
                response_schema=AnalysisPlan,
                temperature=0.1,
            ),
        )
        _log_usage("plan", True, resp=resp)
        plan = AnalysisPlan.model_validate_json(resp.text)
        # Strict server-side column verification against actual DataFrame headers
        col_set = set(valid_cols)
        plan.preprocessing.filters = [f for f in plan.preprocessing.filters if f.column in col_set]
        if plan.preprocessing.date_column and plan.preprocessing.date_column not in col_set:
            plan.preprocessing.date_column = profile.get("date_column")
        if plan.analysis.target_column and plan.analysis.target_column not in col_set:
            plan.status = "clarify"
            plan.clarification = f"요청하신 '{plan.analysis.target_column}' 열을 파일에서 찾을 수 없습니다. 존재하는 열({', '.join(valid_cols[:6])}) 중 선택해 주십시오."
        if plan.analysis.feature_columns:
            plan.analysis.feature_columns = [c for c in plan.analysis.feature_columns if c in col_set]
        plan.analysis.group_by = [g for g in plan.analysis.group_by if g in col_set]
        return plan, True, ""
    except Exception as exc:
        err_msg = f"{type(exc).__name__}: {exc}"
        _log_usage("plan", False, err=err_msg)
        return fallback_plan, False, f"Gemini 지시문 해석 실패로 기본 자동 ML을 실행했습니다. ({type(exc).__name__})"


def summarize_analysis_result(prompt: str, result: AnalysisResult) -> tuple[str, bool]:
    if not is_llm_available():
        return result.report_summary, False
    is_comp = result.executed_plan.analysis.task == "comprehensive"
    payload = {
        "user_prompt": prompt[:500] or "(지시문 없음 · 파일 전체 종합 자동 분석)",
        "selected_model": result.selected_model,
        "selected_model_reason": result.selected_model_reason,
        "metrics": result.metrics,
        "model_comparison": [m.model_dump() for m in result.model_comparison],
        "chart": result.chart.model_dump(),
        "extra_charts": [c.model_dump() for c in result.extra_charts[:3]],
        "tables": [
            {"title": t.title, "columns": t.columns, "rows": t.rows[:8]}
            for t in result.tables[: (5 if is_comp else 2)]
        ],
    }
    sys_msg = (
        "당신은 공공기관 정책 보고서 작성 보조자입니다. "
        "제공된 Python 분석 확정 수치만 근거로 삼아 보고서에 바로 붙여 넣을 수 있는 "
        "정중하고 객관적인 한국어 핵심 요약 3~4문장을 작성하십시오. "
        + (
            "다각도 종합 분석 결과이므로 ① 핵심 영향 요인·그룹 편차, ② 다변량 이상치·군집 패턴, ③ 실무 확인 포인트를 한 번에 종합해 정리하십시오. "
            if is_comp else ""
        )
        + "제공되지 않은 숫자를 절대 지어내지 말고, 칭찬·감탄·구어체를 쓰지 마십시오."
    )
    try:
        resp = _client().models.generate_content(
            model=LLM_MODEL,
            contents=json.dumps(payload, ensure_ascii=False),
            config=types.GenerateContentConfig(
                system_instruction=sys_msg,
                temperature=0.2,
                max_output_tokens=500 if is_comp else 360,
            ),
        )
        _log_usage("summarize", True, resp=resp)
        txt = (resp.text or "").strip()
        return (txt if txt else result.report_summary), bool(txt)
    except Exception as exc:
        _log_usage("summarize", False, err=f"{type(exc).__name__}: {exc}")
        return result.report_summary, False


def generate_doc_qa(title: str, sections: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if not is_llm_available() or not sections:
        return []
    trimmed = []
    budget = 6000
    for s in sections[:6]:
        content = str(s.get("content", ""))[: min(1200, budget)]
        budget -= len(content)
        trimmed.append({
            "section_id": s.get("section_id", "S-01"),
            "section_path": s.get("section_path", ""),
            "content": content,
        })
        if budget <= 0:
            break
    sys_msg = (
        "제공된 문서 섹션 내용만 근거로 업무 담당자가 자주 물을 대표 질의응답(Q&A) 3건을 "
        "JSON 배열 [{\"question\":\"...\",\"answer\":\"...\",\"evidence_section_id\":\"S-01\"}] 형태로 반환하십시오."
    )
    try:
        resp = _client().models.generate_content(
            model=LLM_MODEL,
            contents=json.dumps({"title": title, "sections": trimmed}, ensure_ascii=False),
            config=types.GenerateContentConfig(
                system_instruction=sys_msg,
                response_mime_type="application/json",
                temperature=0.2,
                max_output_tokens=600,
            ),
        )
        _log_usage("doc_qa", True, resp=resp)
        data = json.loads(resp.text)
        return data if isinstance(data, list) else []
    except Exception as exc:
        _log_usage("doc_qa", False, err=f"{type(exc).__name__}: {exc}")
        return []
