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
        "4) [임의 중단 금지] 요청 개념이 파일에 정확히 없어도 status='clarify'로 중단하지 말고 가장 가까운 기준(task='query' 또는 'comprehensive')으로 status='ready' 계획을 세우고, inference_note에 실제 수행할 대체 기준만 사실대로 1문장으로 적으십시오.\n"
        "5) status='clarify'는 파일이 비어 있거나 분석 가능한 데이터가 전혀 없는 경우에만 사용하십시오.\n"
        "6) 사용자가 모델을 지정하지 않으면 analysis.model='auto', feature_columns=[]로 두십시오."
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
        resp, _ = _generate_with_fallback(
            "query_codegen",
            LLM_SMART_MODEL,
            json.dumps(user_payload, ensure_ascii=False),
            {
                "system_instruction": sys_msg,
                "temperature": 0.05,
                "max_output_tokens": 2600,
            },
            limit_thinking=True,
        )
        code = (resp.text or "").strip()
        if not code:
            return "", False, "빈 코드 반환"
        return code, True, ""
    except Exception as exc:
        err_msg = f"{type(exc).__name__}: {exc}"
        return "", False, err_msg


def refine_user_prompt(
    filename: str,
    columns: list[str],
    sample_rows: list[dict[str, Any]],
    user_input: str,
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """Translate casual Korean user text into a precise, data-grounded analysis prompt."""
    clean_input = (user_input or "").strip()[:500]
    if not clean_input:
        return {
            "assistant_reply": "원하시는 분석 내용을 편하게 입력해 주십시오.",
            "refined_prompt": "",
            "replacements": [],
            "execution_mode": "대기",
            "used_llm": False,
        }
    if not is_llm_available():
        return {
            "assistant_reply": "입력하신 내용을 그대로 분석 지시문으로 적용합니다.",
            "refined_prompt": clean_input,
            "replacements": [],
            "execution_mode": "조건 질의 · Pandas 직접 계산",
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
        "당신은 공공기관 데이터 분석 지시문 정제 어시스턴트입니다. "
        "사용자가 일상어로 대충 적은 분석 요청을 현재 업로드된 파일의 실제 열 이름과 표 구조(가로형 연도×국가/지역 표인지, 세로형 표인지)에 맞춰 "
        "AI 분석 엔진이 오해 없이 정확히 실행할 수 있는 명확한 한국어 분석 지시문으로 번역·정제하십시오.\n"
        "규칙:\n"
        "1) assistant_reply: 사용자가 의도한 바를 파일의 실제 열 구조에 맞춰 어떻게 구체화했는지 정중하고 간결한 한국어 1~2문장으로 답하십시오(칭찬·아첨·감탄 금지).\n"
        "2) refined_prompt: 실제 분석 엔진에 넘길 구체적 지시문 1~2문장. 반드시 ① 기준 열(연도 등), ② 비교 대상(국가명·지역명·실제 열), ③ 계산 조건(예: 3년 단위 묶음, 평균 대비 -30% 이하, z-score/증감률 상위), ④ 출력 형태(구체적 국가명/지역명과 편차% 표·차트)를 명시하십시오.\n"
        "3) replacements: 사용자가 쓴 원래 표현(before)이 어떤 정제 표현(after)으로 바뀌었는지 핵심 2~4쌍을 추출하십시오.\n"
        "   - 예: {\"before\": \"3년씩 묶어서\", \"after\": \"연도 열을 3년 단위 구간으로 집계\"}, {\"before\": \"튀는 나라\", \"after\": \"국가별 평균 대비 편차 상위 국가명\"}\n"
        "   - 중요: 각 항목의 `after` 문자열은 반드시 `refined_prompt` 안에 **토씨 하나 틀리지 않고 그대로 포함**되어 있어야 화면에서 하이라이트됩니다.\n"
        "4) execution_mode: 조건 조회·비교·집계·특이 항목 찾기는 '조건 질의 · Pandas 직접 계산', 미래 시계열 예측·ML 모델 비교는 '경량 ML 예측·분류'로 적으십시오.\n"
        "5) history에 이전 대화와 정제 지시문이 있으면, 새 입력을 후속 수정 요청(예: '상위 5개만', '최근 10년만')으로 반영해 refined_prompt와 replacements를 업데이트하십시오."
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
                "max_output_tokens": 700,
            },
            limit_thinking=True,
        )
        parsed = PromptRefineResponse.model_validate_json(resp.text)
        refined = parsed.refined_prompt.strip() or clean_input
        reps = [
            {"before": r.before.strip()[:60], "after": r.after.strip()[:80]}
            for r in (parsed.replacements or [])[:5]
            if r.before.strip() and r.after.strip() and r.after.strip() in refined
        ]
        out = {
            "assistant_reply": parsed.assistant_reply.strip(),
            "refined_prompt": refined,
            "replacements": reps,
            "execution_mode": parsed.execution_mode.strip() or "조건 질의 · Pandas 직접 계산",
            "used_llm": True,
        }
        with _lock:
            _refine_cache[cache_key] = dict(out)
            if len(_refine_cache) > _REFINE_CACHE_MAX:
                _refine_cache.popitem(last=False)
        return out
    except Exception:
        return {
            "assistant_reply": "자동 정제 호출에 실패해 입력하신 문장을 그대로 유지했습니다.",
            "refined_prompt": clean_input,
            "replacements": [],
            "execution_mode": "조건 질의 · Pandas 직접 계산",
            "used_llm": False,
        }


def summarize_analysis_result(prompt: str, result: AnalysisResult) -> tuple[str, bool]:
    if not is_llm_available():
        return result.report_summary, False
    task = result.executed_plan.analysis.task
    is_comp = task == "comprehensive"
    is_query = task == "query"
    payload = {
        "user_prompt": prompt[:500] or "(지시문 없음 · 파일 전체 종합 자동 분석)",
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
