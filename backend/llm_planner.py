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


def _norm_col(text: str) -> str:
    import re
    s = re.sub(r"\([^)]*\)|\[[^\]]*\]", "", str(text or ""))
    return re.sub(r"[\s_\-./·,:;]+", "", s).lower()


def _resolve_column(name: str | None, valid_cols: list[str]) -> str | None:
    if not name:
        return None
    raw = str(name).strip()
    if not raw:
        return None
    if raw in valid_cols:
        return raw
    norm_target = _norm_col(raw)
    if not norm_target:
        return None
    norm_map = {c: _norm_col(c) for c in valid_cols}
    for c, nc in norm_map.items():
        if nc == norm_target:
            return c
    # Substring containment match (prefer shortest header containing the target or vice versa)
    sub_hits = [c for c, nc in norm_map.items() if norm_target in nc or (len(nc) >= 2 and nc in norm_target)]
    if sub_hits:
        sub_hits.sort(key=lambda c: abs(len(norm_map[c]) - len(norm_target)))
        return sub_hits[0]
    import difflib
    close = difflib.get_close_matches(raw, valid_cols, n=1, cutoff=0.55)
    if close:
        return close[0]
    close_norm = difflib.get_close_matches(norm_target, list(norm_map.values()), n=1, cutoff=0.6)
    if close_norm:
        for c, nc in norm_map.items():
            if nc == close_norm[0]:
                return c
    return None


def _trim_profile_for_llm(profile: dict[str, Any], prompt: str = "") -> dict[str, Any]:
    import re
    all_cols = profile["columns"]
    all_names = [c["name"] for c in all_cols]
    # Extract 2+ char prompt tokens to prioritize prompt-relevant columns in wide tables (e.g. 388 cols)
    tokens = [t.lower() for t in re.findall(r"[가-힣a-zA-Z0-9]{2,}", prompt or "")]
    selected: list[dict[str, Any]] = []
    seen: set[str] = set()

    def _add(col_obj: dict[str, Any]) -> None:
        nm = col_obj["name"]
        if nm not in seen and len(selected) < 40:
            seen.add(nm)
            selected.append(col_obj)

    # 1) Columns whose names overlap with user prompt keywords
    if tokens:
        for c in all_cols:
            low = c["name"].lower()
            if any(t in low or (len(low) >= 2 and low in t) for t in tokens):
                _add(c)
    # 2) All date / categorical dimension columns (critical in wide cross-tab tables)
    for c in all_cols:
        if c.get("dtype") in ("datetime", "category"):
            _add(c)
    # 3) Fill remaining detailed slots up to 40
    for c in all_cols:
        _add(c)

    selected_names = [c["name"] for c in selected]
    trimmed_rows = []
    for row in profile["sample_rows"][:3]:
        trimmed_rows.append({k: str(row.get(k, ""))[:60] for k in selected_names if k in row})

    return {
        "rows": profile["rows"],
        "total_columns": len(all_names),
        "all_column_names": all_names[:400],
        "columns": selected,
        "sample_rows": trimmed_rows,
    }


def plan_from_prompt(prompt: str, profile: dict[str, Any], fallback_plan: AnalysisPlan) -> tuple[AnalysisPlan, bool, str]:
    if not prompt.strip() or not is_llm_available():
        return fallback_plan, False, ""

    valid_cols = [c["name"] for c in profile["columns"]]
    sys_msg = (
        "당신은 공공기관 데이터 분석 설계자입니다. "
        "사용자의 한국어 요청과 데이터 스키마(all_column_names 전체 열 목록 + columns 상세 요약)를 보고 반드시 AnalysisPlan JSON 형식만 출력하십시오. "
        "규칙:\n"
        "1) [엔진 분기 — 매우 중요] 요청 성격을 먼저 구분하십시오:\n"
        "   - task='query': 조건 조회·비교·추출·순위·비율·증감률·평균 대비 ±N% 기준 검색·특정 항목(지역명/국가명/연도/품목명) 찾기·가로형 교차표(행=연도, 열=지역/국가 등) 조건 계산 요청.\n"
        "     예: '전체 평균 대비 30% 이상 낮은 지역을 연도별로 찾아줘', '전년 대비 감소폭 상위 5개국', '서울과 부산의 연도별 격차', '최근 3년 연속 증가한 항목'.\n"
        "     ※ '평균 대비 30% 낮은 지역 찾기' 같은 규칙 기반 비교·추출은 절대 anomaly(이상탐지 모델)로 보내지 말고 반드시 task='query'로 지정하십시오.\n"
        "   - task='predict'/'classify'/'forecast'/'cluster'/'anomaly': 예측 모델, 분류 모델, 미래 시계열 예측, 군집화, 다변량 ML 이상치 탐지를 명시적으로 요청한 경우.\n"
        "   - task='comprehensive': 구체적 조건 질의 없이 파일 전체의 패턴·종합 분석을 포괄적으로 요청한 경우.\n"
        "2) 열 이름은 반드시 제공된 all_column_names 목록에 존재하는 정확한 문자열만 사용하십시오.\n"
        "3) [적극적 단어·의미 추론] 사용자가 정확한 열 이름 대신 일상어·상위개념·유사어를 쓰더라도 "
        "(예: '제품군'↔'유종'/'품목'/'구분', '판매수/매출'↔'소비현황'/'수출액'/'판매량', '지역'↔열 이름으로 펼쳐진 서울·부산·경기 등, '기간'↔'연도'/'기준월'), "
        "all_column_names와 sample_rows를 보고 의미상 가장 가까운 구조·열로 추론해 매핑하십시오.\n"
        "4) [임의 중단 금지 · 대안 분석 우선] 파일 전체를 확인해도 요청 개념과 정확히 일치하는 열이 없더라도 status='clarify'로 중단하지 말고 "
        "가장 관련 높은 열·구조(task='query' 또는 task='comprehensive')로 status='ready' 계획을 세우고, inference_note에 추론·대체 근거를 한국어 1문장으로 적으십시오.\n"
        "5) status='clarify'는 파일이 비어 있거나 분석 가능한 열 자체가 없는 극단적 예외에만 사용하십시오.\n"
        "6) 사용자가 특정 모델을 지정하지 않으면 analysis.model은 'auto', 전체 열 투입 시 feature_columns는 []로 두십시오.\n"
        "7) filters의 op가 'in'이면 value에 쉼표 구분 문자열(예: 'A,B')을 넣으십시오."
    )
    compact = _trim_profile_for_llm(profile, prompt)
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

        # Fuzzy server-side column verification against actual DataFrame headers
        auto_notes: list[str] = []
        resolved_filters = []
        for f in plan.preprocessing.filters:
            rc = _resolve_column(f.column, valid_cols)
            if rc:
                if rc != f.column:
                    auto_notes.append(f"'{f.column}'→'{rc}'")
                f.column = rc
                resolved_filters.append(f)
        plan.preprocessing.filters = resolved_filters

        if plan.preprocessing.date_column:
            rd = _resolve_column(plan.preprocessing.date_column, valid_cols)
            plan.preprocessing.date_column = rd or profile.get("date_column")

        if plan.analysis.target_column:
            rt = _resolve_column(plan.analysis.target_column, valid_cols)
            if rt:
                if rt != plan.analysis.target_column:
                    auto_notes.append(f"'{plan.analysis.target_column}'→'{rt}'")
                plan.analysis.target_column = rt
            else:
                orig_t = plan.analysis.target_column
                plan.analysis.target_column = None
                if plan.analysis.task != "query":
                    plan.analysis.task = "comprehensive"
                    auto_notes.append(f"'{orig_t}' 열이 없어 전체 열 종합 분석으로 대체")
                plan.status = "ready"

        if plan.analysis.feature_columns:
            res_feats = []
            for c in plan.analysis.feature_columns:
                rc = _resolve_column(c, valid_cols)
                if rc and rc not in res_feats:
                    res_feats.append(rc)
            plan.analysis.feature_columns = res_feats

        if plan.analysis.group_by:
            res_grp = []
            for g in plan.analysis.group_by:
                rg = _resolve_column(g, valid_cols)
                if rg and rg not in res_grp:
                    if rg != g:
                        auto_notes.append(f"'{g}'→'{rg}'")
                    res_grp.append(rg)
            plan.analysis.group_by = res_grp

        if auto_notes:
            note_add = "자동 열 매칭 적용: " + ", ".join(auto_notes)
            plan.inference_note = f"{plan.inference_note} ({note_add})" if plan.inference_note else note_add

        return plan, True, ""
    except Exception as exc:
        err_msg = f"{type(exc).__name__}: {exc}"
        _log_usage("plan", False, err=err_msg)
        return fallback_plan, False, f"Gemini 지시문 해석 실패로 기본 자동 ML을 실행했습니다. ({type(exc).__name__})"


def generate_query_code(
    prompt: str,
    profile: dict[str, Any],
    inference_note: str = "",
    prev_error: str = "",
) -> tuple[str, bool, str]:
    if not prompt.strip() or not is_llm_available():
        return "", False, "LLM 미연동"

    compact = _trim_profile_for_llm(profile, prompt)
    sys_msg = (
        "당신은 공공데이터 Python(Pandas) 분석 코드 작성자입니다. "
        "사용자 지시문에 정확히 답하는 읽기 전용 함수 `def run_query(df):` 코드만 출력하십시오.\n"
        "엄수 규칙:\n"
        "1) `import` 문, `while` 문, `with` 문, `class` 정의, 밑줄(`_`)로 시작하는 속성/메서드, 파일·네트워크·시스템 입출력(`open`, `read_*`, `to_*`, `eval`, `exec`, `query`)은 절대 사용하지 마십시오.\n"
        "2) 전역에 이미 `pd`, `np`, `math`, `re`가 주입되어 있으므로 바로 사용하십시오.\n"
        "3) [가로형 교차표(Wide Table) 필수 처리] `all_column_names`와 `sample_rows`를 확인해 행이 연도/기간이고 열이 지역명(서울, 부산, 경기 등)이나 국가명·항목명으로 펼쳐진 가로형 표라면:\n"
        "   - 연도/기간/구분 열을 기준축으로 삼고, 나머지 수치 열(지역·국가·품목)을 대상으로 계산하십시오.\n"
        "   - 평균·합계 비교 시 '합계', '총계', '계', '소계', '평균', '전체', '전국' 같은 요약 열은 개별 지역/항목 비교 대상에서 반드시 제외하십시오.\n"
        "   - 결과 표와 차트 라벨에는 반드시 구체적인 지역명·국가명·항목명과 연도를 그대로 표기하십시오.\n"
        "4) 문자열 숫자(쉼표 포함)가 섞여 있을 수 있으므로 `pd.to_numeric(s.astype(str).str.replace(',', '', regex=False), errors='coerce')`로 안전하게 변환하십시오.\n"
        "5) 반환값은 반드시 아래 키를 가진 Python `dict`여야 합니다:\n"
        "   {\n"
        "     'title': '질문에 직결되는 한국어 분석 제목',\n"
        "     'chart': {'type': 'bar' 또는 'line', 'title': '차트 제목', 'labels': [문자열 최대 12개], 'values': [숫자 최대 12개], 'unit': '단위(예: 회, %, 건)'},\n"
        "     'extra_charts': [선택, 보조 차트 최대 2개],\n"
        "     'tables': [{'title': '표 제목', 'columns': ['연도', ...], 'rows': [[값, ...], ...]}],  # 표는 최대 3개, 각 최대 50행\n"
        "     'metrics': {'핵심지표명': 값},\n"
        "     'summary': '질문에 대한 직접 답변 2~4문장 (실제 지역명·연도·확정 수치 포함, 칭찬·감탄·추상적 권고 금지)'\n"
        "   }\n"
        "6) 예: '전체 평균 대비 30% 이상 낮은 지역을 연도별로 찾아줘' 요청이라면:\n"
        "   - 각 연도별로 요약 열을 제외한 지역들의 연도 평균을 구하고, 값이 `평균 * 0.7` 이하인 지역명과 편차(%)를 추출하십시오.\n"
        "   - tables[0]에 `['연도', '연도 평균', '평균 대비 -30% 이하 지역 (건수)', '해당 지역 목록 (편차%)']`처럼 연도별 전체 목록을 보여주고, 필요 시 tables[1]에 지역별 해당 횟수·평균 편차 요약을 추가하십시오.\n"
        "   - chart에는 지역별 기준 미달 횟수 상위(또는 평균 편차율)를 실제 지역명 라벨로 표시하십시오.\n"
        "7) 마크다운 설명 없이 오직 실행 가능한 Python 코드만 출력하십시오."
    )
    user_payload: dict[str, Any] = {
        "user_prompt": prompt.strip()[:800],
        "inference_note": inference_note,
        **compact,
    }
    if prev_error:
        user_payload["previous_execution_error_to_fix"] = prev_error[:500]

    try:
        resp = _client().models.generate_content(
            model=LLM_MODEL,
            contents=json.dumps(user_payload, ensure_ascii=False),
            config=types.GenerateContentConfig(
                system_instruction=sys_msg,
                temperature=0.05,
                max_output_tokens=2200,
            ),
        )
        _log_usage("query_codegen", True, resp=resp)
        code = (resp.text or "").strip()
        if not code:
            return "", False, "빈 코드 반환"
        return code, True, ""
    except Exception as exc:
        err_msg = f"{type(exc).__name__}: {exc}"
        _log_usage("query_codegen", False, err=err_msg)
        return "", False, err_msg


def summarize_analysis_result(prompt: str, result: AnalysisResult) -> tuple[str, bool]:
    if not is_llm_available():
        return result.report_summary, False
    task = result.executed_plan.analysis.task
    is_comp = task == "comprehensive"
    is_query = task == "query"
    payload = {
        "user_prompt": prompt[:500] or "(지시문 없음 · 파일 전체 종합 자동 분석)",
        "inference_note": result.executed_plan.inference_note or "",
        "selected_model": result.selected_model,
        "selected_model_reason": result.selected_model_reason,
        "draft_summary": result.report_summary if is_query else "",
        "metrics": result.metrics,
        "model_comparison": [m.model_dump() for m in result.model_comparison],
        "chart": result.chart.model_dump(),
        "extra_charts": [c.model_dump() for c in result.extra_charts[:3]],
        "tables": [
            {"title": t.title, "columns": t.columns, "rows": t.rows[:12 if is_query else 8]}
            for t in result.tables[: (5 if is_comp else 3)]
        ],
    }
    sys_msg = (
        "당신은 공공기관 정책 보고서 작성 보조자입니다. "
        "제공된 Python 분석 확정 수치만 근거로 삼아 보고서에 바로 붙여 넣을 수 있는 "
        "정중하고 객관적인 한국어 핵심 요약 3~4문장을 작성하십시오. "
        + (
            "데이터 조건 질의 결과이므로 사용자 질문에 대한 직접 답변(해당 지역명·항목명·연도·핵심 수치·빈도)을 첫 문장부터 명확히 제시하고, 불필요한 모델 설명이나 추상적 권고 문구를 쓰지 마십시오. "
            if is_query else (
                "다각도 종합 분석 결과이므로 ① 핵심 영향 요인·그룹 편차, ② 다변량 이상치·군집 패턴, ③ 실무 확인 포인트를 한 번에 종합해 정리하십시오. "
                if is_comp else ""
            )
        )
        + "inference_note에 열 추론 또는 대체 기준이 명시된 경우, 해당 기준임을 자연스럽게 반영하되 파일에 없는 열이 있는 것처럼 서술하지 마십시오. "
        + "제공되지 않은 숫자를 절대 지어내지 말고, 칭찬·감탄·구어체를 쓰지 마십시오."
    )
    try:
        resp = _client().models.generate_content(
            model=LLM_MODEL,
            contents=json.dumps(payload, ensure_ascii=False),
            config=types.GenerateContentConfig(
                system_instruction=sys_msg,
                temperature=0.2,
                max_output_tokens=500 if (is_comp or is_query) else 360,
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
