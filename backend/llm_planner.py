from __future__ import annotations

import datetime as dt
import hashlib
import json
import os
import threading
from collections import OrderedDict
from typing import Any

from backend.schemas import AnalysisPlan, AnalysisResult

try:
    from google import genai
    from google.genai import types
    HAS_GENAI = True
except Exception:
    HAS_GENAI = False

LLM_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite").strip() or "gemini-3.5-flash-lite"
LLM_SMART_MODEL = os.environ.get("GEMINI_SMART_MODEL", "").strip() or LLM_MODEL
DAILY_LIMIT = int(os.environ.get("DAILY_LLM_LIMIT", "60"))
DAILY_SMART_REFINE_LIMIT = int(os.environ.get("DAILY_SMART_REFINE_LIMIT", "80"))
USE_VERTEX_AI = os.environ.get("USE_VERTEX_AI", "").strip().lower() in ("1", "true", "yes")
GCP_PROJECT = os.environ.get("GOOGLE_CLOUD_PROJECT", "").strip()
VERTEX_LOCATION = os.environ.get("VERTEX_LOCATION", "global").strip() or "global"

_lock = threading.Lock()
_usage = {"date": "", "count": 0}
_refine_usage = {"date": "", "smart_count": 0}
_refine_cache: OrderedDict[str, dict[str, Any]] = OrderedDict()
_REFINE_CACHE_MAX = 200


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


def _consume_smart_refine_slot() -> str:
    if LLM_SMART_MODEL == LLM_MODEL:
        return LLM_MODEL
    today = dt.date.today().isoformat()
    with _lock:
        if _refine_usage["date"] != today:
            _refine_usage["date"] = today
            _refine_usage["smart_count"] = 0
        if _refine_usage["smart_count"] >= DAILY_SMART_REFINE_LIMIT:
            return LLM_MODEL
        _refine_usage["smart_count"] += 1
    return LLM_SMART_MODEL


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


def _log_usage(stage: str, ok: bool, resp: Any = None, err: str = "", model: str | None = None) -> None:
    um = getattr(resp, "usage_metadata", None) if resp is not None else None
    rec = {
        "event": "gemini_call",
        "stage": stage,
        "backend": _backend_mode(),
        "model": model or LLM_MODEL,
        "ok": ok,
        "prompt_tokens": getattr(um, "prompt_token_count", 0) or 0,
        "output_tokens": getattr(um, "candidates_token_count", 0) or 0,
        "total_tokens": getattr(um, "total_token_count", 0) or 0,
    }
    if err:
        rec["error"] = err[:240]
    print(json.dumps(rec, ensure_ascii=False), flush=True)


def _build_gen_config(model_name: str, cfg_kwargs: dict[str, Any], limit_thinking: bool = False):
    kw = dict(cfg_kwargs)
    low_name = (model_name or "").lower()
    if limit_thinking and any(k in low_name for k in ("helium", "hydrogen", "neon", "carbon", "3.8", "3.6", "3.5-flash")):
        if "lite" not in low_name:
            try:
                kw["thinking_config"] = types.ThinkingConfig(thinking_level="LOW")
            except Exception:
                try:
                    kw["thinking_config"] = types.ThinkingConfig(thinking_budget=1024)
                except Exception:
                    pass
    return types.GenerateContentConfig(**kw)


def _generate_with_fallback(stage: str, primary_model: str, contents: str, cfg_kwargs: dict[str, Any], limit_thinking: bool = True) -> tuple[Any, str]:
    target = primary_model or LLM_MODEL
    try:
        resp = _client().models.generate_content(
            model=target,
            contents=contents,
            config=_build_gen_config(target, cfg_kwargs, limit_thinking=limit_thinking),
        )
        _log_usage(stage, True, resp=resp, model=target)
        return resp, target
    except Exception as exc:
        _log_usage(stage, False, err=f"{type(exc).__name__}: {exc}", model=target)
        if target == LLM_MODEL:
            raise
        # Automatic silent fallback to lightweight base model
        resp = _client().models.generate_content(
            model=LLM_MODEL,
            contents=contents,
            config=_build_gen_config(LLM_MODEL, cfg_kwargs, limit_thinking=False),
        )
        _log_usage(f"{stage}_fallback", True, resp=resp, model=LLM_MODEL)
        return resp, LLM_MODEL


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


def _should_force_query(prompt: str, current_task: str) -> bool:
    """Deterministically route natural-language entity/grouping/outlier queries to Pandas query engine."""
    p = (prompt or "").strip().lower()
    if not p:
        return False
    # Only keep ML tasks when the user explicitly requests ML training / future forecasting / clustering algorithms
    explicit_ml_terms = (
        "xgboost", "lightgbm", "random forest", "랜덤포레스트", "ridge", "arima",
        "isolation forest", "lof", "k-means", "kmeans", "군집화", "클러스터링",
        "예측 모델", "분류 모델", "교차검증", "모델 비교", "미래 예측", "향후 예측",
        "내년 예측", "다음 달 예측", "시계열 예측",
    )
    if any(t in p for t in explicit_ml_terms):
        return False
    # If Gemini picked anomaly/profile/aggregate/predict/classify on a concrete Korean analytical prompt, force query
    if current_task in ("anomaly", "aggregate", "profile"):
        return True
    query_signals = (
        "단위", "묶어", "집계", "연도별", "년도별", "년별", "월별", "국가", "지역", "나라",
        "품목", "제품", "항목", "평균", "대비", "이상", "이하", "높은", "낮은", "상위", "하위",
        "순위", "비중", "비율", "증감", "급증", "급감", "튀는", "특이", "이상치", "차이", "격차",
        "찾아", "뽑아", "추출", "비교", "목록", "어디", "어느", "몇",
    )
    if current_task in ("comprehensive", "predict", "classify", "cluster", "forecast") and any(s in p for s in query_signals):
        return True
    return False


def plan_from_prompt(prompt: str, profile: dict[str, Any], fallback_plan: AnalysisPlan) -> tuple[AnalysisPlan, bool, str]:
    if not prompt.strip() or not is_llm_available():
        return fallback_plan, False, ""

    valid_cols = [c["name"] for c in profile["columns"]]
    sys_msg = (
        "당신은 공공기관 데이터 분석 설계자입니다. "
        "사용자의 한국어 요청과 데이터 스키마(all_column_names 전체 열 목록 + columns 상세 요약)를 보고 반드시 AnalysisPlan JSON 형식만 출력하십시오. "
        "규칙:\n"
        "1) [엔진 분기 — 최우선 원칙] 사용자가 자연어 지시문을 입력했다면 기본값은 반드시 task='query'(Pandas 직접 계산)입니다.\n"
        "   - task='query': 다음 요청은 예외 없이 모두 task='query'로 지정하십시오:\n"
        "     · 특정 항목(국가명, 지역명, 품목명, 연도)을 찾아달라는 모든 요청\n"
        "     · 3년 단위·5년 단위·연도별·월별 묶음 집계, 평균 대비 ±N%, 순위, 상위/하위, 증감률, 급증/급감, 격차 비교\n"
        "     · '이상치/튀는 국가/특이 지역/변동이 큰 항목'을 찾아달라는 요청 (※ 절대 anomaly로 보내지 마십시오!)\n"
        "   - task='predict'/'classify'/'forecast'/'cluster'/'anomaly': 사용자가 '미래/내년 예측(ARIMA)', 'XGBoost/LightGBM 모델 비교', 'K-Means 군집화', 'Isolation Forest 모델'처럼 ML 알고리즘/미래 예측을 명시 요청한 경우에만 선택하십시오.\n"
        "   - task='comprehensive': 구체적 조건 없이 '전체적으로 요약/종합 분석해줘'라고만 한 경우.\n"
        "2) 열 이름은 반드시 제공된 all_column_names 목록에 존재하는 정확한 문자열만 사용하십시오.\n"
        "3) [적극적 단어·의미 추론] 사용자가 일상어·유사어('제품군'↔'유종'/'품목', '판매수/매출'↔'소비현황'/'수출액', '지역/국가'↔열 이름으로 펼쳐진 서울·일본·미국 등)를 쓰면 실제 열·구조로 적극 추론하십시오.\n"
        "4) [임의 중단 금지] 요청 개념이 파일에 정확히 없어도 status='clarify'로 중단하지 말고 가장 가까운 기준(task='query' 또는 'comprehensive')으로 status='ready' 계획을 세우십시오.\n"
        "5) [inference_note 규칙 — 중요] 사용자의 요청을 정상적으로 이해해 수행할 수 있다면 inference_note는 반드시 null로 비워두십시오. "
        "파일에 없는 개념을 다른 기준으로 '대체'한 경우에만 일반 사무직이 이해할 수 있는 짧은 자연어 1문장(예: '파일에 제품군 항목이 없어 국가별 수출량 기준으로 대신 분석했습니다.')으로 적으십시오. "
        "'(열 2)', '헤더', '필터링', '내림차순', '행' 같은 개발자·코드 용어는 절대 쓰지 마십시오.\n"
        "6) status='clarify'는 파일이 비어 있거나 분석 가능한 데이터가 전혀 없는 경우에만 사용하십시오.\n"
        "7) 사용자가 모델을 지정하지 않으면 analysis.model='auto', feature_columns=[]로 두십시오."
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

        # Deterministic guard: prevent entity/grouping/outlier prompts from falling into rigid ML templates
        if _should_force_query(prompt, plan.analysis.task):
            plan.analysis.task = "query"
            plan.status = "ready"

        # Strip overly technical jargon from inference_note if model accidentally emitted column-index specs
        if plan.inference_note:
            import re as _re
            txt_note = plan.inference_note.strip()
            if _re.search(r"\(열\s*\d+\)|열\s*\d+|\d+번째\s*행|필터링|내림차순|오름차순|헤더|쿼리|\[내부\s*참고|키워드\s*매칭|세로형|Pandas", txt_note, _re.I):
                plan.inference_note = None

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
                    auto_notes.append(f"'{orig_t}' 항목이 없어 전체 종합 분석으로 대신 진행했습니다.")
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

        if auto_notes and plan.analysis.task != "query":
            note_add = "항목 자동 연결: " + ", ".join(auto_notes)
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
        "3) [가로형 교차표(Wide Table: 연도×국가, 연도×지역 등) 필수 처리]\n"
        "   - `all_column_names`와 `sample_rows`를 보고 행이 연도/기간이고 열이 국가명·지역명·품목명인 가로형 표라면:\n"
        "   - 연도/기간 열에서 4자리 연도(`re.search(r'(19|20)\\d{2}', str(v))`)를 추출하고, 나머지 수치 열(국가·지역·품목) 전체를 분석 대상으로 삼으십시오(앞 12개만 자르지 마십시오!).\n"
        "   - 평균·이상치 계산 시 '합계', '총계', '계', '소계', '평균', '전체', '전국', '기타' 등 요약 열은 반드시 제외하십시오.\n"
        "   - 결과 차트 라벨과 표에는 반드시 **구체적인 국가명·지역명·항목명과 기간(연도/3년 구간)**을 직접 표기하십시오. 절대 '정상/주의/고위험 건수' 같은 추상 라벨을 쓰지 마십시오.\n"
        "4) [대표 실무 패턴 구현 가이드]\n"
        "   - 패턴 A (N년 단위 집계 + 이상치/급변 국가·지역 찾기): 각 행의 연도를 N년 구간(예: `1992~1994년`, `1995~1997년`...)으로 묶어 국가/지역별 구간 합계(또는 평균)를 구한 뒤, 각 국가/지역의 전체 구간 평균·표준편차 대비 z-score(`|z| >= 1.8`) 또는 직전 구간 대비 증감률(%)이 가장 큰 **구체적 국가명·구간·수치·편차(%)**를 추출하십시오.\n"
        "     · chart: 상위 10개 특이 국가명(또는 `국가명(구간)`)을 라벨로, 편차(%) 또는 변동폭을 값으로 표시.\n"
        "     · tables[0]: `['기간(3년 단위)', '국가명', '구간 실적', '해당 국가 평균', '평균 대비(%)', '판정(급증/급감)']` 상위 20~30건.\n"
        "     · tables[1]: 국가별 이상 발생 횟수 및 최대 편차 요약 상위 15개국.\n"
        "   - 패턴 B (연도별 전체 평균 대비 ±N% 이상/이하 지역·국가 찾기): 각 연도별로 요약 열 제외 평균을 구해 조건 충족 지역명과 편차(%)를 연도별 표(`['연도', '연도 평균', '해당 수', '해당 지역/국가 (편차%)']`)와 지역별 횟수 차트로 제시하십시오.\n"
        "   - 패턴 C (상위/하위 순위·비중·증감률 비교): 요청 기준에 따라 정렬된 실제 항목명(국가/지역/품목)과 수치·비중(%)을 표와 차트로 제시하십시오.\n"
        "5) 문자열 숫자(쉼표 포함)가 있을 수 있으므로 `pd.to_numeric(s.astype(str).str.replace(',', '', regex=False), errors='coerce')`로 안전 변환하고, 0으로 나누기·NaN을 반드시 방지하십시오.\n"
        "6) 반환값은 반드시 아래 키를 가진 Python `dict`여야 합니다:\n"
        "   {\n"
        "     'title': '질문에 직결되는 한국어 분석 제목',\n"
        "     'chart': {'type': 'bar' 또는 'line', 'title': '차트 제목', 'labels': [실제 국가명/지역명/기간 최대 12개], 'values': [숫자 최대 12개], 'unit': '단위(예: %, 회, 건, 천배럴)'},\n"
        "     'extra_charts': [선택, 보조 차트 최대 2개],\n"
        "     'tables': [{'title': '표 제목', 'columns': [...], 'rows': [[값, ...], ...]}],  # 최대 3개 표, 각 최대 50행\n"
        "     'metrics': {'핵심지표명': 값},\n"
        "     'summary': '질문에 대한 직접 답변 2~4문장 (실제 국가명/지역명·구간·확정 수치 포함, 칭찬·감탄·추상적 권고 금지)'\n"
        "   }\n"
        "7) 마크다운 설명 없이 오직 실행 가능한 Python 코드만 출력하십시오.\n"
        "8) 코드는 반드시 75줄 이내로 간결하게 작성하고, 불필요한 주석이나 긴 한 줄 삼항연산자(`a if cond else b`) 중첩을 피하십시오."
    )
    user_payload: dict[str, Any] = {
        "user_prompt": prompt.strip()[:800],
        "inference_note": inference_note,
        **compact,
    }
    if prev_error:
        user_payload["previous_execution_error_to_fix"] = (
            prev_error[:500]
            + " (이전 코드가 너무 길거나 문법 오류가 발생했습니다. 반드시 55줄 이내의 단순한 if/else 구문으로 간결하게 다시 작성하십시오.)"
        )

    try:
        resp, _ = _generate_with_fallback(
            "query_codegen",
            LLM_SMART_MODEL,
            json.dumps(user_payload, ensure_ascii=False),
            {
                "system_instruction": sys_msg,
                "temperature": 0.05,
                "max_output_tokens": 6000,
            },
            limit_thinking=True,
        )
        code = (resp.text or "").strip()
        # Detect MAX_TOKENS truncation explicitly so retry rewrites more concisely
        try:
            cands = getattr(resp, "candidates", None) or []
            if cands:
                fr = str(getattr(cands[0], "finish_reason", "") or "")
                if "MAX_TOKENS" in fr.upper():
                    return "", False, "코드 출력 길이 초과(MAX_TOKENS)로 중간 절단됨"
        except Exception:
            pass
        if not code:
            return "", False, "빈 코드 반환"
        return code, True, ""
    except Exception as exc:
        err_msg = f"{type(exc).__name__}: {exc}"
        return "", False, err_msg


def generate_multi_query_code(
    prompt: str,
    file_profiles: list[dict[str, Any]],
    prev_error: str = "",
) -> tuple[str, bool, str]:
    """Generate `def run_query(dfs):` for multiple unrelated tables analyzed separately."""
    if not prompt.strip() or not is_llm_available():
        return "", False, "LLM 미연동"

    sys_msg = (
        "당신은 공공데이터 Python(Pandas) 분석 코드 작성자입니다. "
        "서로 공통 연결 기준이 없는 여러 개의 표(`dfs: dict[str, pd.DataFrame]`)를 받아, "
        "억지로 병합(merge)하지 않고 파일별로 나누어 분석하는 함수 `def run_query(dfs):` 코드만 출력하십시오.\n"
        "엄수 규칙:\n"
        "1) `import`, `while`, `with`, `class`, 밑줄(`_`) 속성, 파일·네트워크·시스템 호출(`open`, `read_*`, `to_*`, `eval`, `exec`, `query`) 절대 금지.\n"
        "2) 전역 `pd`, `np`, `math`, `re` 바로 사용. `dfs`의 키는 제공된 `filename` 문자열 그대로입니다.\n"
        "3) 두 표에 공통 키가 없으므로 억지 `pd.merge`를 하지 말고, 각 파일(`dfs[fname]`)에서 요청 조건에 해당하는 핵심 지표를 각각 계산한 뒤 한 차트와 파일별 결과표(`tables`)로 정리하십시오.\n"
        "4) 반환 dict 구조: {'title': ..., 'chart': {'type': 'bar'|'line', 'title': ..., 'labels': [...], 'values': [...], 'unit': ...}, "
        "'tables': [{'title': '파일명별 결과표', 'columns': [...], 'rows': [[...]]}], 'metrics': {...}, 'summary': '파일별 확정 수치와 비교 2~4문장'}\n"
        "5) 코드는 반드시 75줄 이내로 간결하게 작성하고 마크다운 설명 없이 Python 코드만 출력하십시오."
    )
    compact_files = [
        {
            "filename": fp["filename"],
            **_trim_profile_for_llm(fp["profile"], prompt),
        }
        for fp in file_profiles[:5]
    ]
    payload: dict[str, Any] = {
        "user_prompt": prompt.strip()[:800],
        "files": compact_files,
    }
    if prev_error:
        payload["previous_execution_error_to_fix"] = (
            prev_error[:400] + " (55줄 이내의 단순한 구문으로 다시 작성하십시오.)"
        )

    try:
        resp, _ = _generate_with_fallback(
            "multi_query_codegen",
            LLM_SMART_MODEL,
            json.dumps(payload, ensure_ascii=False),
            {
                "system_instruction": sys_msg,
                "temperature": 0.05,
                "max_output_tokens": 6000,
            },
            limit_thinking=True,
        )
        code = (resp.text or "").strip()
        if not code:
            return "", False, "빈 코드 반환"
        return code, True, ""
    except Exception as exc:
        return "", False, f"{type(exc).__name__}: {exc}"


def refine_user_prompt(
    filename: str,
    columns: list[str],
    sample_rows: list[dict[str, Any]],
    user_input: str,
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """Translate casual Korean user text into a clean human-readable prompt + hidden technical spec."""
    clean_input = (user_input or "").strip()[:500]
    if not clean_input:
        return {
            "assistant_reply": "원하시는 분석 내용을 편하게 입력해 주십시오.",
            "refined_prompt": "",
            "technical_spec": "",
            "replacements": [],
            "execution_mode": "대기",
            "used_llm": False,
        }
    if not is_llm_available():
        return {
            "assistant_reply": "입력하신 내용을 그대로 반영했습니다.",
            "refined_prompt": clean_input,
            "technical_spec": "",
            "replacements": [],
            "execution_mode": "조건 조회 · 비교",
            "used_llm": False,
        }

    # Memory LRU cache for identical (column signature + user_input + current refined prompt)
    last_refined = ""
    for h in reversed(history or []):
        if h.get("role") == "refined_current" and h.get("text"):
            last_refined = str(h["text"]).strip()
            break
    cache_raw = json.dumps(
        {"cols": columns[:60], "input": clean_input, "prev": last_refined},
        ensure_ascii=False,
        sort_keys=True,
    )
    cache_key = hashlib.sha256(cache_raw.encode("utf-8")).hexdigest()
    with _lock:
        cached = _refine_cache.get(cache_key)
        if cached is not None:
            _refine_cache.move_to_end(cache_key)
            return dict(cached)

    from backend.schemas import PromptRefineResponse

    sys_msg = (
        "당신은 공공기관 실무자의 요청 문장을 이해하기 쉽게 다듬어 주는 도우미입니다. "
        "사용자가 대충 적은 요청을 보고, **일반 사무직이 읽었을 때 자연스럽고 깔끔하게 정돈된 한국어 문장(`refined_prompt`)**과 "
        "**내부 분석 엔진만 참고할 기술 명세(`technical_spec`)**를 분리해서 작성하십시오.\n"
        "엄수 규칙:\n"
        "1) assistant_reply (화면 노출): 어떤 기준으로 요청을 다듬었는지 정중하고 쉬운 한국어 1문장으로 답하십시오. "
        "절대 '3번째 행', '헤더', '(열 2)', '세로형 표', '필터링', '내림차순' 같은 개발자·데이터베이스 용어를 쓰지 마십시오.\n"
        "2) refined_prompt (화면·보고서 노출 — 가장 중요!): 일반인이 읽고 바로 고개를 끄덕일 수 있는 깔끔하고 구체적인 한국어 1~2문장으로 작성하십시오.\n"
        "   - 좋은 예: '전체 과제 중 비축과 관련된 분석 항목만 추려내고, 우선등급과 종합점수가 높은 순으로 정리해 보여줍니다.'\n"
        "   - 나쁜 예(절대 금지): '3번째 행을 열 헤더로 인식한 뒤, 대분류(열 2), 중분류(열 3) 중 비축 키워드가 포함된 행만 필터링하여 종합점수 내림차순 정렬하십시오.'\n"
        "   - 금지 표현: `(열 N)`, `N번째 행`, `헤더`, `필터링`, `내림차순/오름차순`, `키워드 매칭`, `Pandas`, `쿼리`, `z-score` 등 기술·코드식 표현 전부 금지!\n"
        "3) technical_spec (화면 비노출 · 내부 엔진 전용): 실제 분석 엔진이 정확히 계산할 수 있도록 필요한 열 이름, 헤더 위치, 정렬 기준 등을 간결하게 적어 두십시오.\n"
        "4) replacements (화면 하이라이트): 사용자가 쓴 일상 표현(`before`)이 `refined_prompt` 속 자연스러운 표현(`after`)으로 어떻게 다듬어졌는지 **짧고 간결한 2~3쌍만** 추출하십시오.\n"
        "   - 각 `after`는 최대 24자 이내의 짧은 구절이어야 하며, `refined_prompt` 안에 토씨 하나 틀리지 않고 그대로 포함되어야 합니다.\n"
        "   - 예: {\"before\": \"비축 관련\", \"after\": \"비축과 관련된 분석 항목\"}, {\"before\": \"추려줘\", \"after\": \"종합점수가 높은 순으로 정리\"}\n"
        "5) execution_mode: 일반 조회·비교·추출은 '조건 조회 · 비교', 예측·분류 모델은 '예측 · 분류 모델'로 적으십시오.\n"
        "6) history에 이전 대화가 있으면 후속 수정 요청을 반영해 refined_prompt, technical_spec, replacements를 갱신하십시오."
    )
    payload = {
        "filename": filename[:120],
        "total_columns": len(columns),
        "all_column_names": columns[:250],
        "sample_rows": [
            {k: str(v)[:50] for k, v in list(r.items())[:25]}
            for r in (sample_rows or [])[:2]
        ],
        "history": (history or [])[-6:],
        "user_input": clean_input,
    }
    try:
        chosen_model = _consume_smart_refine_slot()
        resp, _ = _generate_with_fallback(
            "refine_prompt",
            chosen_model,
            json.dumps(payload, ensure_ascii=False),
            {
                "system_instruction": sys_msg,
                "response_mime_type": "application/json",
                "response_schema": PromptRefineResponse,
                "temperature": 0.15,
                "max_output_tokens": 800,
            },
            limit_thinking=True,
        )
        parsed = PromptRefineResponse.model_validate_json(resp.text)
        refined = parsed.refined_prompt.strip() or clean_input
        reps = [
            {"before": r.before.strip()[:40], "after": r.after.strip()[:36]}
            for r in (parsed.replacements or [])[:3]
            if r.before.strip() and r.after.strip() and len(r.after.strip()) <= 36 and r.after.strip() in refined
        ]
        out = {
            "assistant_reply": parsed.assistant_reply.strip(),
            "refined_prompt": refined,
            "technical_spec": (parsed.technical_spec or "").strip()[:500],
            "replacements": reps,
            "execution_mode": parsed.execution_mode.strip() or "조건 조회 · 비교",
            "used_llm": True,
        }
        with _lock:
            _refine_cache[cache_key] = dict(out)
            if len(_refine_cache) > _REFINE_CACHE_MAX:
                _refine_cache.popitem(last=False)
        return out
    except Exception:
        return {
            "assistant_reply": "입력하신 요청을 그대로 적용했습니다.",
            "refined_prompt": clean_input,
            "technical_spec": "",
            "replacements": [],
            "execution_mode": "조건 조회 · 비교",
            "used_llm": False,
        }


def summarize_analysis_result(prompt: str, result: AnalysisResult) -> tuple[str, bool]:
    if not is_llm_available():
        return result.report_summary, False
    task = result.executed_plan.analysis.task
    is_comp = task == "comprehensive"
    is_query = task == "query"
    clean_prompt = (prompt or "").split("\n[내부 참고 정보]", 1)[0].strip()
    payload = {
        "user_prompt": clean_prompt[:500] or "(지시문 없음 · 파일 전체 종합 자동 분석)",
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
        "제공된 chart와 tables에 실제로 출력된 확정 항목과 수치만 근거로 삼아 보고서에 바로 붙여 넣을 수 있는 "
        "정중하고 객관적인 한국어 핵심 요약 3~4문장을 작성하십시오. "
        + (
            "데이터 조건 질의 결과이므로 사용자 질문에 대한 직접 답변(해당 국가명·지역명·항목명·기간·핵심 수치)을 첫 문장부터 명확히 제시하고, 불필요한 모델 설명이나 추상적 권고 문구를 쓰지 마십시오. "
            if is_query else (
                "다각도 종합 분석 결과이므로 ① 핵심 영향 요인·그룹 편차, ② 다변량 이상치·군집 패턴, ③ 실무 확인 포인트를 한 번에 종합해 정리하십시오. "
                if is_comp else ""
            )
        )
        + "chart와 tables에 실제로 나타나지 않은 집계 방식(예: 실행되지 않은 3년 집계)이나 숫자를 절대 지어내지 말고, 칭찬·감탄·구어체를 쓰지 마십시오."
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


def is_open_ended_prompt(prompt: str) -> bool:
    """Detect blank or vague 'just analyze this for me' prompts that should trigger auto-discovery."""
    import re as _re
    p = (prompt or "").split("\n[내부 참고 정보]", 1)[0].strip()
    if not p:
        return True
    if len(p) > 45:
        return False
    # If prompt mentions specific numbers, years, percentages, or comparison filters, treat as specific query
    if _re.search(r"\d+|상위|하위|비교|추려|필터|만\s*보|제외|이상|이하|초과|미만|별\s|연도별|월별|지역별|국가별|품목별|예측|분류|군집", p):
        return False
    open_re = _re.compile(
        r"알아서|정리해|요약해|분석해|뽑아|인사이트|특이|문제\s*있|이상한\s*거|핵심|볼\s*만한|뭐가\s*있|살펴봐|검토해|보고서",
        _re.I,
    )
    return bool(open_re.search(p))


def curate_auto_insights(
    candidates: list[dict[str, Any]],
    meta: dict[str, Any],
) -> tuple[Any, bool]:
    """Curate top 3-5 business-worthy findings from Python-verified candidates using 1 lightweight LLM call."""
    from backend.schemas import AutoInsightCuration

    if not candidates or not is_llm_available():
        return None, False

    sys_msg = (
        "당신은 공공기관 실무 보고서 작성 전문가입니다. "
        "Python이 실제 데이터에서 이미 계산·검증한 후보 발견 목록(`candidates`)을 받아, "
        "중복을 제거하고 보고서 가치가 가장 높은 **핵심 발견 3~4건만** 엄선해 AutoInsightCuration JSON으로 출력하십시오.\n"
        "엄수 규칙:\n"
        "1) 후보 목록에 없는 수치·항목명·배경 원인을 절대 지어내지 마십시오. 모든 숫자와 항목명은 입력된 `facts` 값만 그대로 인용하십시오.\n"
        "2) `primary_candidate_id`: 실무 임팩트가 가장 큰 후보 1개의 `id`(예: `C1`)를 선택하십시오.\n"
        "3) `title`: 대표 차트와 표가 **무엇을 비교한 수치인지** 단번에 알 수 있는 명확한 제목(예: '품목별 매출 대비 순이익 하위 항목', '브렌트유·WTI 연도별 평균 가격 격차').\n"
        "4) `insights`: 최대 4건(3~4건 권장, 서로 다른 관점으로 중복 금지). 각 항목의 `badge`는 짧은 분류명('적자 항목', '효율 격차', '기준선 변화', '급변 시점', '상위 집중', '평균 이탈'), "
        "`headline`은 대상·지표·핵심 수치가 명확히 드러나는 1줄 결론(42자 이내), `detail`은 그 수치가 무엇을 의미하는지 1문장으로 간결하게 설명.\n"
        "5) `executive_summary`: 가장 중요한 결론만 2문장 이내로 압축(인사말·칭찬·추상적 제언 금지, 확정 수치와 대상명만 기재).\n"
        "6) `suggested_followups`: 방금 발견된 구체적 항목명·시점·기준선을 바로 파고들 수 있는 자연스러운 후속 질문 3개.\n"
        "7) 기술 용어(`z-score`, `표준편차`, `DecisionTree`, `Pandas`, `열 2` 등)는 절대 쓰지 마십시오."
    )
    payload = {"dataset_meta": meta, "candidates": candidates[:10]}
    try:
        resp = _client().models.generate_content(
            model=LLM_MODEL,
            contents=json.dumps(payload, ensure_ascii=False),
            config=types.GenerateContentConfig(
                system_instruction=sys_msg,
                response_mime_type="application/json",
                response_schema=AutoInsightCuration,
                temperature=0.15,
                max_output_tokens=1200,
            ),
        )
        _log_usage("curate_insights", True, resp=resp)
        parsed = AutoInsightCuration.model_validate_json(resp.text)
        return parsed, True
    except Exception as exc:
        _log_usage("curate_insights", False, err=f"{type(exc).__name__}: {exc}")
        return None, False
