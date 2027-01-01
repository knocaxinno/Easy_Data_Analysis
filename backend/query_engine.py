from __future__ import annotations

import ast
import concurrent.futures
import math
import re
from types import SimpleNamespace
from typing import Any

import numpy as np
import pandas as pd

from backend.schemas import AnalysisPlan, AnalysisResult, ChartPayload, ResultTable

_FORBIDDEN_AST_NODES = (
    ast.Import,
    ast.ImportFrom,
    ast.While,
    ast.ClassDef,
    ast.AsyncFunctionDef,
    ast.Await,
    ast.Global,
    ast.Nonlocal,
    ast.With,
    ast.AsyncWith,
)

_FORBIDDEN_NAMES = {
    "eval", "exec", "compile", "open", "input", "__import__", "getattr",
    "setattr", "delattr", "globals", "locals", "vars", "dir", "breakpoint",
    "exit", "quit", "help", "memoryview", "type", "object", "super",
    "classmethod", "staticmethod", "property", "format_map",
}

_FORBIDDEN_ATTRS = {
    "eval", "exec", "query", "pipe", "system", "popen", "spawn", "fork",
    "kill", "open", "load", "save", "savez", "loadtxt", "savetxt",
    "fromfile", "tofile", "memmap", "read_csv", "read_excel", "read_json",
    "read_sql", "read_pickle", "read_parquet", "read_table", "read_html",
    "read_fwf", "read_clipboard", "to_csv", "to_excel", "to_json", "to_sql",
    "to_pickle", "to_parquet", "to_html", "to_clipboard", "to_feather",
    "to_hdf", "to_stata", "to_xml", "to_latex", "to_markdown", "to_orc",
}

_SAFE_BUILTINS: dict[str, Any] = {
    "abs": abs,
    "all": all,
    "any": any,
    "bool": bool,
    "dict": dict,
    "enumerate": enumerate,
    "filter": filter,
    "float": float,
    "int": int,
    "isinstance": isinstance,
    "len": len,
    "list": list,
    "map": map,
    "max": max,
    "min": min,
    "pow": pow,
    "range": range,
    "reversed": reversed,
    "round": round,
    "set": set,
    "slice": slice,
    "sorted": sorted,
    "str": str,
    "sum": sum,
    "tuple": tuple,
    "zip": zip,
    "None": None,
    "True": True,
    "False": False,
    "ValueError": ValueError,
    "TypeError": TypeError,
    "KeyError": KeyError,
    "IndexError": IndexError,
    "ZeroDivisionError": ZeroDivisionError,
}


def _build_safe_pd() -> SimpleNamespace:
    return SimpleNamespace(
        DataFrame=pd.DataFrame,
        Series=pd.Series,
        Index=pd.Index,
        to_numeric=pd.to_numeric,
        to_datetime=pd.to_datetime,
        concat=pd.concat,
        melt=pd.melt,
        merge=pd.merge,
        pivot_table=pd.pivot_table,
        crosstab=pd.crosstab,
        isna=pd.isna,
        notna=pd.notna,
        isnull=pd.isnull,
        notnull=pd.notnull,
        cut=pd.cut,
        qcut=pd.qcut,
        date_range=pd.date_range,
        NA=pd.NA,
        NaT=pd.NaT,
        api=SimpleNamespace(types=pd.api.types),
    )


def _build_safe_np() -> SimpleNamespace:
    return SimpleNamespace(
        array=np.array,
        asarray=np.asarray,
        arange=np.arange,
        linspace=np.linspace,
        zeros=np.zeros,
        ones=np.ones,
        nan=np.nan,
        inf=np.inf,
        isnan=np.isnan,
        isfinite=np.isfinite,
        where=np.where,
        select=np.select,
        clip=np.clip,
        abs=np.abs,
        round=np.round,
        floor=np.floor,
        ceil=np.ceil,
        sqrt=np.sqrt,
        log=np.log,
        log10=np.log10,
        exp=np.exp,
        sum=np.sum,
        mean=np.mean,
        median=np.median,
        std=np.std,
        var=np.var,
        min=np.min,
        max=np.max,
        percentile=np.percentile,
        quantile=np.quantile,
        nanmean=np.nanmean,
        nanmedian=np.nanmedian,
        nansum=np.nansum,
        nanstd=np.nanstd,
        nanmin=np.nanmin,
        nanmax=np.nanmax,
        argsort=np.argsort,
        argmax=np.argmax,
        argmin=np.argmin,
        unique=np.unique,
        corrcoef=np.corrcoef,
        number=np.number,
        floating=np.floating,
        integer=np.integer,
    )


def strip_code_fences(raw: str) -> str:
    txt = (raw or "").strip()
    m = re.search(r"```(?:python|py)?\s*\n([\s\S]*?)```", txt, flags=re.IGNORECASE)
    if m:
        return m.group(1).strip()
    return txt


def validate_query_code(code: str) -> ast.Module:
    if not code or len(code) > 12000:
        raise ValueError("생성된 질의 코드가 비어 있거나 허용 길이를 초과했습니다.")
    try:
        tree = ast.parse(code, mode="exec")
    except SyntaxError as exc:
        raise ValueError(f"질의 코드 문법 오류: {exc.msg} (줄 {exc.lineno})") from exc

    has_run_query = False
    for node in ast.walk(tree):
        if isinstance(node, _FORBIDDEN_AST_NODES):
            raise ValueError(f"허용되지 않는 구문이 포함되어 있습니다: {type(node).__name__}")
        if isinstance(node, ast.FunctionDef) and node.name == "run_query":
            has_run_query = True
        if isinstance(node, ast.Name):
            if node.id.startswith("__") or node.id in _FORBIDDEN_NAMES:
                raise ValueError(f"허용되지 않는 식별자입니다: {node.id}")
        if isinstance(node, ast.Attribute):
            if node.attr.startswith("_") or node.attr in _FORBIDDEN_ATTRS:
                raise ValueError(f"허용되지 않는 속성 접근입니다: {node.attr}")

    if not has_run_query:
        raise ValueError("질의 코드에 run_query(df) 함수가 정의되어 있지 않습니다.")
    return tree


def _to_safe_float(val: Any) -> float:
    try:
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return 0.0
        return round(f, 3)
    except Exception:
        return 0.0


def _to_safe_cell(val: Any) -> Any:
    if val is None:
        return "-"
    try:
        if pd.isna(val):
            return "-"
    except Exception:
        pass
    if isinstance(val, (bool, np.bool_)):
        return "예" if bool(val) else "아니오"
    if isinstance(val, (int, np.integer)):
        return int(val)
    if isinstance(val, (float, np.floating)):
        f = float(val)
        if math.isnan(f) or math.isinf(f):
            return "-"
        return int(round(f)) if abs(f) >= 100 and abs(f - round(f)) < 1e-6 else round(f, 2)
    return str(val)[:180]


def _normalize_chart(raw: Any, fallback_title: str) -> ChartPayload:
    if not isinstance(raw, dict):
        return ChartPayload(type="bar", title=fallback_title, labels=["결과"], values=[0.0], unit="")
    ctype = "line" if str(raw.get("type", "bar")).lower() == "line" else "bar"
    title = str(raw.get("title") or fallback_title)[:80]
    raw_labels = raw.get("labels") or []
    raw_values = raw.get("values") or []
    n = min(len(raw_labels), len(raw_values), 15)
    labels = [str(raw_labels[i])[:24] for i in range(n)]
    values = [_to_safe_float(raw_values[i]) for i in range(n)]
    if not labels:
        labels, values = ["결과 없음"], [0.0]
    unit = str(raw.get("unit") or "")[:12]
    return ChartPayload(type=ctype, title=title, labels=labels, values=values, unit=unit)


def _normalize_tables(raw_tables: Any) -> list[ResultTable]:
    out: list[ResultTable] = []
    if not isinstance(raw_tables, list):
        return out
    for idx, t in enumerate(raw_tables[:5]):
        if not isinstance(t, dict):
            continue
        cols = [str(c)[:40] for c in (t.get("columns") or [])[:12]]
        if not cols:
            continue
        rows: list[list[Any]] = []
        for r in (t.get("rows") or [])[:60]:
            if isinstance(r, (list, tuple)):
                norm_r = [_to_safe_cell(r[i]) if i < len(r) else "-" for i in range(len(cols))]
                rows.append(norm_r)
        if rows:
            out.append(
                ResultTable(
                    title=str(t.get("title") or f"질의 결과 표 {idx + 1}")[:80],
                    columns=cols,
                    rows=rows,
                )
            )
    return out


def execute_query_code(
    raw_code: str,
    df: pd.DataFrame,
    plan: AnalysisPlan,
    timeout_sec: float = 12.0,
) -> AnalysisResult:
    code = strip_code_fences(raw_code)
    tree = validate_query_code(code)
    compiled = compile(tree, "<pandas_query_sandbox>", "exec")

    sandbox_globals: dict[str, Any] = {
        "__builtins__": dict(_SAFE_BUILTINS),
        "pd": _build_safe_pd(),
        "np": _build_safe_np(),
        "math": math,
        "re": re,
    }
    exec(compiled, sandbox_globals, sandbox_globals)
    fn = sandbox_globals.get("run_query")
    if not callable(fn):
        raise ValueError("run_query 함수를 호출할 수 없습니다.")

    df_copy = df.copy(deep=True)
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(fn, df_copy)
        try:
            raw_res = future.result(timeout=timeout_sec)
        except concurrent.futures.TimeoutError as exc:
            raise TimeoutError(f"질의 연산이 제한 시간({int(timeout_sec)}초)을 초과했습니다.") from exc

    if not isinstance(raw_res, dict):
        raise ValueError("run_query(df)는 dict 결과를 반환해야 합니다.")

    title = str(raw_res.get("title") or "데이터 조건 질의 결과")[:80]
    chart = _normalize_chart(raw_res.get("chart"), title)
    extra_charts = [
        _normalize_chart(ch, f"{title} 보조 차트 {i + 1}")
        for i, ch in enumerate((raw_res.get("extra_charts") or [])[:2])
        if isinstance(ch, dict) and ch.get("labels") and ch.get("values")
    ]
    tables = _normalize_tables(raw_res.get("tables"))

    raw_metrics = raw_res.get("metrics") if isinstance(raw_res.get("metrics"), dict) else {}
    metrics: dict[str, Any] = {
        "rows_used": int(len(df)),
        "cols_total": int(len(df.columns)),
    }
    for k, v in list(raw_metrics.items())[:8]:
        ks = str(k)[:32]
        if ks not in ("notice",):
            metrics[ks] = _to_safe_cell(v)

    summary = str(raw_res.get("summary") or "").strip()[:1200]
    if not summary:
        summary = f"요청 조건에 따라 전체 {len(df):,}행 · {len(df.columns)}열 데이터를 직접 계산하여 {len(tables)}개 결과 표를 산출했습니다."

    return AnalysisResult(
        status="ok",
        executed_plan=plan,
        selected_model="Pandas 데이터 질의 엔진",
        selected_model_reason="사용자 지시 조건을 읽기 전용 Python(Pandas) 연산으로 직접 계산·검증했습니다.",
        metrics=metrics,
        model_comparison=[],
        chart=chart,
        extra_charts=extra_charts,
        tables=tables,
        report_summary=summary,
        used_llm=True,
    )


def execute_multi_query_code(
    raw_code: str,
    dfs: dict[str, pd.DataFrame],
    plan: AnalysisPlan,
    timeout_sec: float = 12.0,
) -> AnalysisResult:
    code = strip_code_fences(raw_code)
    tree = validate_query_code(code)
    compiled = compile(tree, "<pandas_multi_query_sandbox>", "exec")

    sandbox_globals: dict[str, Any] = {
        "__builtins__": dict(_SAFE_BUILTINS),
        "pd": _build_safe_pd(),
        "np": _build_safe_np(),
        "math": math,
        "re": re,
    }
    exec(compiled, sandbox_globals, sandbox_globals)
    fn = sandbox_globals.get("run_query")
    if not callable(fn):
        raise ValueError("run_query 함수를 호출할 수 없습니다.")

    dfs_copy = {k: v.copy(deep=True) for k, v in dfs.items()}
    with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
        future = pool.submit(fn, dfs_copy)
        try:
            raw_res = future.result(timeout=timeout_sec)
        except concurrent.futures.TimeoutError as exc:
            raise TimeoutError(f"다중 표 질의 연산이 제한 시간({int(timeout_sec)}초)을 초과했습니다.") from exc

    if not isinstance(raw_res, dict):
        raise ValueError("run_query(dfs)는 dict 결과를 반환해야 합니다.")

    title = str(raw_res.get("title") or "다중 파일 개별 분석 결과")[:80]
    chart = _normalize_chart(raw_res.get("chart"), title)
    extra_charts = [
        _normalize_chart(ch, f"{title} 보조 차트 {i + 1}")
        for i, ch in enumerate((raw_res.get("extra_charts") or [])[:2])
        if isinstance(ch, dict) and ch.get("labels") and ch.get("values")
    ]
    tables = _normalize_tables(raw_res.get("tables"))

    raw_metrics = raw_res.get("metrics") if isinstance(raw_res.get("metrics"), dict) else {}
    metrics: dict[str, Any] = {
        "files_analyzed": len(dfs),
        "rows_used": int(sum(len(v) for v in dfs.values())),
        "notice": f"공통 연결 기준이 없어 {len(dfs)}개 파일을 각각 나누어 분석했습니다.",
    }
    for k, v in list(raw_metrics.items())[:8]:
        ks = str(k)[:32]
        if ks not in ("notice",):
            metrics[ks] = _to_safe_cell(v)

    summary = str(raw_res.get("summary") or "").strip()[:1200]
    if not summary:
        summary = f"공통 연결 기준이 없어 {len(dfs)}개 파일을 각각 나누어 분석하고 {len(tables)}개 결과 표를 산출했습니다."

    return AnalysisResult(
        status="ok",
        executed_plan=plan,
        selected_model="다중 파일 개별 질의 엔진",
        selected_model_reason="공통 연결 기준이 없는 표들을 억지로 합치지 않고 파일별로 나누어 계산했습니다.",
        metrics=metrics,
        model_comparison=[],
        chart=chart,
        extra_charts=extra_charts,
        tables=tables,
        report_summary=summary,
        used_llm=True,
    )
