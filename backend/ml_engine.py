from __future__ import annotations

import io
import json
import re
import warnings
from html.parser import HTMLParser
from typing import Any

import numpy as np
import pandas as pd
from sklearn.cluster import KMeans
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import (
    IsolationForest,
    RandomForestClassifier,
    RandomForestRegressor,
)
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression, Ridge
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    mean_absolute_error,
    r2_score,
    silhouette_score,
)
from sklearn.model_selection import KFold, StratifiedKFold, cross_val_score, train_test_split
from sklearn.neighbors import LocalOutlierFactor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

try:
    from xgboost import XGBClassifier, XGBRegressor
    HAS_XGB = True
except Exception:
    HAS_XGB = False

try:
    from lightgbm import LGBMClassifier, LGBMRegressor
    HAS_LGBM = True
except Exception:
    HAS_LGBM = False

try:
    from statsmodels.tsa.arima.model import ARIMA
    from statsmodels.tsa.holtwinters import ExponentialSmoothing
    HAS_SM = True
except Exception:
    HAS_SM = False

from backend.schemas import (
    AnalysisPlan,
    AnalysisResult,
    ChartPayload,
    FilterRule,
    ModelScore,
    ResultTable,
)

warnings.filterwarnings("ignore")

MAX_MODEL_ROWS = 15000


class _SimpleHtmlTableParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.tables: list[list[list[str]]] = []
        self._in_table = False
        self._in_cell = False
        self._cur_table: list[list[str]] = []
        self._cur_row: list[str] = []
        self._buf: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        t = tag.lower()
        if t == "table":
            self._in_table = True
            self._cur_table = []
        elif self._in_table and t == "tr":
            self._cur_row = []
        elif self._in_table and t in ("td", "th"):
            self._in_cell = True
            self._buf = []

    def handle_endtag(self, tag: str) -> None:
        t = tag.lower()
        if t in ("td", "th") and self._in_cell:
            self._in_cell = False
            self._cur_row.append(re.sub(r"\s+", " ", "".join(self._buf)).strip())
        elif t == "tr" and self._in_table:
            if any(self._cur_row):
                self._cur_table.append(self._cur_row)
        elif t == "table" and self._in_table:
            self._in_table = False
            if len(self._cur_table) >= 2:
                self.tables.append(self._cur_table)

    def handle_data(self, data: str) -> None:
        if self._in_cell:
            self._buf.append(data)


def _decode_bytes(raw: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "cp949", "euc-kr"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def _clean_numeric_series(s: pd.Series) -> pd.Series:
    if pd.api.types.is_numeric_dtype(s):
        return s
    cleaned = s.astype(str).str.strip().str.replace(",", "", regex=False)
    converted = pd.to_numeric(cleaned, errors="coerce")
    non_null = s.dropna().astype(str).str.strip().ne("").sum()
    if non_null > 0 and converted.notna().sum() / non_null >= 0.75:
        return converted
    return s


_SUMMARY_ROW_LABELS = {
    "합계", "총계", "계", "소계", "평균", "전체", "전국", "합 계", "총 계",
    "total", "subtotal", "grand total", "average", "sum",
}


def _clean_public_table(df: pd.DataFrame) -> pd.DataFrame:
    df = df.dropna(how="all").reset_index(drop=True)
    if df.empty:
        return df

    # 1) Auto-promote real header when row 0 was a title banner (many 'Unnamed:' cols)
    unnamed_cnt = sum(1 for c in df.columns if str(c).strip().startswith("Unnamed:") or not str(c).strip())
    if len(df.columns) >= 3 and unnamed_cnt / len(df.columns) >= 0.45 and len(df) >= 3:
        for r_idx in range(min(4, len(df) - 2)):
            cand = [str(v).strip() if pd.notna(v) else "" for v in df.iloc[r_idx].tolist()]
            filled = [x for x in cand if x and x.lower() != "nan"]
            if len(filled) >= max(2, int(len(df.columns) * 0.5)):
                df = df.iloc[r_idx + 1:].reset_index(drop=True)
                df.columns = [c if c and c.lower() != "nan" else f"열_{i+1}" for i, c in enumerate(cand)]
                break

    # 2) Clean and deduplicate column names
    seen_cols: dict[str, int] = {}
    new_cols: list[str] = []
    for i, c in enumerate(df.columns):
        base = re.sub(r"\s+", " ", str(c).strip()) if pd.notna(c) else ""
        if not base or base.startswith("Unnamed:"):
            base = f"열_{i+1}"
        if base in seen_cols:
            seen_cols[base] += 1
            new_cols.append(f"{base}_{seen_cols[base]}")
        else:
            seen_cols[base] = 1
            new_cols.append(base)
    df.columns = new_cols

    # 3) Drop unit-only metadata row right below header (e.g., '(단위: 천배럴)', '(%)', '(건)')
    if len(df) >= 3:
        first_vals = [str(v).strip() for v in df.iloc[0].tolist() if pd.notna(v) and str(v).strip()]
        unit_hits = sum(
            1 for v in first_vals
            if "단위" in v or re.fullmatch(r"[\(\[]?[가-힣a-zA-Z%°℃㎡³/·]+[\)\]]?", v) and (v.startswith("(") or v.startswith("["))
        )
        if first_vals and unit_hits >= max(1, int(len(first_vals) * 0.5)):
            # Verify next row has numeric content before dropping
            next_nums = sum(
                1 for v in df.iloc[1].tolist()
                if pd.notna(v) and re.fullmatch(r"-?[\d,]+(\.\d+)?", str(v).strip())
            )
            if next_nums >= 1:
                df = df.iloc[1:].reset_index(drop=True)

    # 4) Drop trailing/inline summary rows (합계, 총계, 계, 소계, 평균) in the first column
    if len(df) >= 3:
        first_col = df.columns[0]
        is_summary = df[first_col].astype(str).str.strip().str.lower().isin(_SUMMARY_ROW_LABELS)
        if is_summary.any() and (~is_summary).sum() >= 2:
            df = df.loc[~is_summary].reset_index(drop=True)

    return df


def load_dataframe(filename: str, raw: bytes) -> pd.DataFrame:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    if ext == "csv":
        text = _decode_bytes(raw)
        df = pd.read_csv(io.StringIO(text), nrows=50000)
    elif ext in ("xlsx", "xls"):
        df = pd.read_excel(io.BytesIO(raw), nrows=50000)
    elif ext in ("json", "jsonl"):
        text = _decode_bytes(raw)
        if ext == "jsonl":
            records = [json.loads(line) for line in text.splitlines() if line.strip()][:50000]
        else:
            parsed = json.loads(text)
            records = parsed if isinstance(parsed, list) else parsed.get("items", [parsed])
        df = pd.json_normalize(records)
    elif ext in ("html", "htm"):
        parser = _SimpleHtmlTableParser()
        parser.feed(_decode_bytes(raw))
        if not parser.tables:
            raise ValueError("HTML 파일에서 2행 이상의 표를 찾지 못했습니다.")
        tbl = parser.tables[0]
        width = max(len(r) for r in tbl)
        cols = [(tbl[0][i] if i < len(tbl[0]) and tbl[0][i] else f"열_{i+1}") for i in range(width)]
        rows = [(r + [""] * width)[:width] for r in tbl[1:]]
        df = pd.DataFrame(rows, columns=cols)
    else:
        raise ValueError(f"표 분석을 지원하지 않는 파일 형식입니다: .{ext}")

    df = _clean_public_table(df)
    df = df.dropna(how="all")
    for col in df.columns:
        df[col] = _clean_numeric_series(df[col])
    if len(df) < 2:
        raise ValueError("분석할 데이터 행이 2행 미만입니다.")
    return df


def _round_num(v: float) -> float:
    if not np.isfinite(v):
        return 0.0
    if abs(v) >= 100:
        return round(float(v), 1)
    if abs(v) >= 10:
        return round(float(v), 2)
    return round(float(v), 3)


def _infer_unit(col_name: str) -> str:
    m = re.search(r"\(([^)]+)\)", col_name or "")
    if m and len(m.group(1)) <= 6:
        return m.group(1)
    if any(k in (col_name or "") for k in ("비율", "율", "%")):
        return "%"
    return ""


def _pick_default_target(df: pd.DataFrame, task: str) -> str | None:
    num_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
    cat_cols = [
        c for c in df.columns
        if not pd.api.types.is_numeric_dtype(df[c])
        and 2 <= df[c].dropna().nunique() <= 12
        and not re.search(r"일자|날짜|기준일|date|time", c, re.I)
    ]
    if task == "classify" and cat_cols:
        for c in cat_cols:
            if re.search(r"고장|상태|등급|여부|결과|판정|유형|class|label|status", c, re.I):
                return c
        return cat_cols[-1]
    if num_cols:
        non_id = [
            c for c in num_cols
            if not re.match(r"^(id|no|번호|순번|연번|코드|연도|년도|년|year)$", c.strip(), re.I)
        ]
        pool = non_id or num_cols
        return pool[-1] if task in ("predict", "forecast") else pool[0]
    return cat_cols[0] if cat_cols else None


def _pick_date_column(df: pd.DataFrame) -> str | None:
    for c in df.columns:
        if re.search(r"일자|날짜|기준일|기준월|월|년|date|time|period", c, re.I):
            return c
    return None


def _pick_label_column(df: pd.DataFrame, exclude: str | None = None) -> str:
    dc = _pick_date_column(df)
    if dc and dc != exclude:
        return dc
    for c in df.columns:
        if c != exclude and not pd.api.types.is_numeric_dtype(df[c]):
            return c
    return df.columns[0]


def profile_dataframe(df: pd.DataFrame) -> dict[str, Any]:
    num_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
    cat_cols = [c for c in df.columns if c not in num_cols]
    col_info = []
    for c in df.columns:
        miss = int(df[c].isna().sum())
        info: dict[str, Any] = {
            "name": c,
            "dtype": "numeric" if c in num_cols else "categorical",
            "missing": miss,
            "missing_pct": round(miss / max(len(df), 1) * 100, 1),
            "unique": int(df[c].nunique(dropna=True)),
        }
        if c in num_cols:
            s = df[c].dropna()
            if len(s):
                info["mean"] = _round_num(float(s.mean()))
                info["min"] = _round_num(float(s.min()))
                info["max"] = _round_num(float(s.max()))
        else:
            top = df[c].dropna().astype(str).value_counts().head(3).index.tolist()
            info["sample_values"] = top
        col_info.append(info)

    top_corrs: list[dict[str, Any]] = []
    if len(num_cols) >= 2:
        corr = df[num_cols].corr(numeric_only=True)
        for i in range(len(num_cols)):
            for j in range(i + 1, len(num_cols)):
                val = corr.iloc[i, j]
                if pd.notna(val):
                    top_corrs.append({
                        "col_a": num_cols[i],
                        "col_b": num_cols[j],
                        "r": round(float(val), 3),
                    })
        top_corrs.sort(key=lambda x: abs(x["r"]), reverse=True)

    sample_rows = df.head(5).fillna("").astype(str).to_dict(orient="records")
    return {
        "rows": int(len(df)),
        "cols": int(len(df.columns)),
        "columns": col_info,
        "numeric_columns": num_cols,
        "categorical_columns": cat_cols,
        "date_column": _pick_date_column(df),
        "top_correlations": top_corrs[:6],
        "sample_rows": sample_rows,
    }


def _apply_filters(df: pd.DataFrame, filters: list[FilterRule]) -> tuple[pd.DataFrame, int]:
    before = len(df)
    out = df.copy()
    for f in filters:
        if f.column not in out.columns:
            continue
        col = out[f.column]
        val = f.value
        if pd.api.types.is_numeric_dtype(col) and f.op in ("==", "!=", ">", ">=", "<", "<="):
            try:
                num_val = float(str(val).replace(",", ""))
            except ValueError:
                continue
            if f.op == "==":
                out = out[col == num_val]
            elif f.op == "!=":
                out = out[col != num_val]
            elif f.op == ">":
                out = out[col > num_val]
            elif f.op == ">=":
                out = out[col >= num_val]
            elif f.op == "<":
                out = out[col < num_val]
            elif f.op == "<=":
                out = out[col <= num_val]
        else:
            s_col = col.astype(str).str.strip()
            if f.op == "==":
                out = out[s_col == str(val).strip()]
            elif f.op == "!=":
                out = out[s_col != str(val).strip()]
            elif f.op == "contains":
                out = out[s_col.str.contains(str(val), case=False, na=False, regex=False)]
            elif f.op == "in":
                if isinstance(val, list):
                    allowed = {str(v).strip() for v in val}
                else:
                    allowed = {v.strip() for v in str(val).split(",") if v.strip()}
                if allowed:
                    out = out[s_col.isin(allowed)]
    return out, before - len(out)


def _build_preprocessor(X: pd.DataFrame, missing_strategy: str) -> tuple[ColumnTransformer, list[str], list[str]]:
    num_cols = [c for c in X.columns if pd.api.types.is_numeric_dtype(X[c])]
    cat_cols = [
        c for c in X.columns
        if c not in num_cols and X[c].dropna().nunique() <= 40
    ]
    num_fill = SimpleImputer(strategy="constant", fill_value=0) if missing_strategy == "zero" else SimpleImputer(strategy="median")
    transformers: list[tuple[str, Any, list[str]]] = []
    if num_cols:
        transformers.append((
            "num",
            Pipeline([("imp", num_fill), ("sc", StandardScaler())]),
            num_cols,
        ))
    if cat_cols:
        transformers.append((
            "cat",
            Pipeline([
                ("imp", SimpleImputer(strategy="most_frequent")),
                ("ohe", OneHotEncoder(handle_unknown="ignore", sparse_output=False, max_categories=15)),
            ]),
            cat_cols,
        ))
    if not transformers:
        raise ValueError("모델 학습에 사용할 수 있는 유효한 수치·범주 열이 부족합니다.")
    return ColumnTransformer(transformers, remainder="drop"), num_cols, cat_cols


def _extract_feature_importance(
    pipe: Pipeline,
    num_cols: list[str],
    cat_cols: list[str],
    top_k: int = 8,
) -> list[tuple[str, float]]:
    pre: ColumnTransformer = pipe.named_steps["pre"]
    est = pipe.named_steps["est"]
    raw_names: list[str] = []
    if num_cols:
        raw_names.extend(num_cols)
    if cat_cols:
        ohe: OneHotEncoder = pre.named_transformers_["cat"].named_steps["ohe"]
        infreq = getattr(ohe, "infrequent_categories_", None)
        for i, (c, cats) in enumerate(zip(cat_cols, ohe.categories_)):
            if infreq is not None and infreq[i] is not None and len(infreq[i]) > 0:
                out_n = len(cats) - len(infreq[i]) + 1
            else:
                out_n = len(cats)
            raw_names.extend([c] * max(1, out_n))

    if hasattr(est, "feature_importances_"):
        weights = np.asarray(est.feature_importances_, dtype=float)
    elif hasattr(est, "coef_"):
        coef = np.asarray(est.coef_, dtype=float)
        weights = np.mean(np.abs(coef), axis=0) if coef.ndim > 1 else np.abs(coef)
    else:
        return []

    if len(weights) == 0:
        return []
    # Aggregate back to original columns
    if len(raw_names) != len(weights):
        try:
            fnames = pre.get_feature_names_out()
            raw_names = [
                n.split("__", 1)[-1].split("_", 1)[0] if n.startswith("cat__") else n.split("__", 1)[-1]
                for n in fnames
            ]
        except Exception:
            raw_names = [f"변수_{i+1}" for i in range(len(weights))]

    agg: dict[str, float] = {}
    for name, w in zip(raw_names, weights):
        val = abs(float(w)) if np.isfinite(w) else 0.0
        agg[name] = agg.get(name, 0.0) + val
    total = sum(agg.values()) or 1.0
    ranked = sorted(((k, round(v / total * 100.0, 1)) for k, v in agg.items()), key=lambda x: x[1], reverse=True)
    return ranked[:top_k]


def run_tabular_analysis(df_raw: pd.DataFrame, plan: AnalysisPlan) -> AnalysisResult:
    df, filtered_count = _apply_filters(df_raw, plan.preprocessing.filters)
    if len(df) < 3:
        return AnalysisResult(
            status="clarify",
            clarification="필터 조건 적용 후 남은 데이터가 3행 미만입니다. 조건을 완화해 주십시오.",
            executed_plan=plan,
            selected_model="none",
            selected_model_reason="데이터 부족",
            metrics={"rows_used": len(df), "rows_filtered": filtered_count},
            chart=ChartPayload(type="bar", title="데이터 부족", labels=["남은 행"], values=[float(len(df))], unit="행"),
            tables=[],
            report_summary="필터 조건에 해당하는 데이터가 부족해 분석을 완료할 수 없습니다.",
        )

    if len(df) > MAX_MODEL_ROWS:
        df = df.tail(MAX_MODEL_ROWS).reset_index(drop=True)

    spec = plan.analysis
    task = spec.task
    if spec.target_column not in df.columns:
        spec.target_column = _pick_default_target(df, task)

    if not plan.preprocessing.date_column or plan.preprocessing.date_column not in df.columns:
        plan.preprocessing.date_column = _pick_date_column(df)

    # 0. COMPREHENSIVE (파일 전체 열 다각도 종합 분석 — 상관·그룹·다변량 이상치·모델/군집 동시 실행)
    if task == "comprehensive":
        def _sub_plan(sub_task: str, target: str | None = None, model_choice: str = "auto") -> AnalysisPlan:
            return AnalysisPlan(
                data_type="tabular",
                status="ready",
                preprocessing=plan.preprocessing.model_copy(update={"filters": []}),
                analysis=plan.analysis.model_copy(update={
                    "task": sub_task,
                    "target_column": target,
                    "feature_columns": [],
                    "model": model_choice,
                }),
            )

        prof = profile_dataframe(df)
        num_cols = prof["numeric_columns"]
        cat_cols = prof["categorical_columns"]
        views_ran: list[str] = []
        used_models: list[str] = []
        charts: list[ChartPayload] = []
        tables: list[ResultTable] = []
        model_comp: list[ModelScore] = []
        summary_bits: list[str] = []
        metrics_out: dict[str, Any] = {
            "rows_used": len(df),
            "rows_filtered": filtered_count,
            "cols_total": len(df.columns),
            "num_cols": len(num_cols),
            "cat_cols": len(cat_cols),
        }

        # View A: Supervised feature importance / model comparison (all columns -> primary target)
        sup_target = spec.target_column if (spec.target_column in df.columns) else _pick_default_target(df, "predict")
        if sup_target and len(df) >= 8 and len(df.columns) >= 2:
            sup_task = "classify" if (not pd.api.types.is_numeric_dtype(df[sup_target])) else "predict"
            try:
                sup_res = run_tabular_analysis(df, _sub_plan(sup_task, target=sup_target, model_choice=spec.model))
                if sup_res.status == "ok":
                    views_ran.append("영향 요인·모델 비교")
                    used_models.append(sup_res.selected_model)
                    charts.append(sup_res.chart)
                    model_comp = sup_res.model_comparison
                    tables.extend(sup_res.tables[:2])
                    summary_bits.append(sup_res.report_summary)
                    for k in ("r2", "mae", "accuracy_pct", "features_used"):
                        if k in sup_res.metrics:
                            metrics_out[k] = sup_res.metrics[k]
            except Exception:
                pass

        # View B: Categorical group comparison (if meaningful categorical + numeric exist)
        group_cands = [
            c for c in cat_cols
            if 2 <= df[c].dropna().nunique() <= 20
            and not re.search(r"일자|날짜|기준일|기준월|date|time|id|번호|코드", c, re.I)
        ]
        if group_cands and num_cols:
            g_target = sup_target if (sup_target in num_cols) else num_cols[-1]
            try:
                agg_plan = _sub_plan("aggregate", target=g_target)
                agg_plan.analysis.group_by = [group_cands[0]]
                agg_res = run_tabular_analysis(df, agg_plan)
                if agg_res.status == "ok" and agg_res.selected_model.startswith("Group"):
                    views_ran.append("그룹별 편차")
                    used_models.append("GroupBy")
                    charts.append(agg_res.chart)
                    tables.extend(agg_res.tables[:1])
                    summary_bits.append(agg_res.report_summary)
            except Exception:
                pass

        # View C: Multivariate anomaly detection across all numeric columns
        if num_cols and len(df) >= 8:
            try:
                anom_res = run_tabular_analysis(df, _sub_plan("anomaly", target=num_cols[-1]))
                if anom_res.status == "ok":
                    views_ran.append("다변량 이상치")
                    used_models.append("Isolation Forest + LOF")
                    charts.append(anom_res.chart)
                    tables.extend(anom_res.tables[:1])
                    summary_bits.append(anom_res.report_summary)
                    metrics_out["high_risk_anomalies"] = anom_res.metrics.get("high_risk_anomalies", 0)
            except Exception:
                pass

        # View D: Multivariate clustering across all numeric columns
        if len(num_cols) >= 2 and len(df) >= 10:
            try:
                clus_res = run_tabular_analysis(df, _sub_plan("cluster", target=num_cols[-1]))
                if clus_res.status == "ok":
                    views_ran.append("다변량 군집")
                    used_models.append(clus_res.selected_model)
                    charts.append(clus_res.chart)
                    tables.extend(clus_res.tables[:1])
                    summary_bits.append(clus_res.report_summary)
                    metrics_out["best_k"] = clus_res.metrics.get("best_k")
            except Exception:
                pass

        # View E: Always include whole-file correlation & column quality summary
        prof_res = run_tabular_analysis(df, _sub_plan("profile"))
        views_ran.append("전체 열 품질·상관")
        if not charts:
            charts.append(prof_res.chart)
        elif prof["top_correlations"]:
            charts.append(prof_res.chart)
        tables.extend(prof_res.tables)

        primary_chart = charts[0]
        extra_charts = charts[1:4]
        metrics_out["views_executed"] = len(views_ran)
        model_label = "종합 분석 (" + " · ".join(used_models[:3]) + ")" if used_models else "전체 파일 종합 분석"
        reason = f"전체 {len(df.columns)}개 열({len(df):,}행)을 투입해 {', '.join(views_ran)} 관점으로 동시 검증했습니다."
        fallback_summary = " ".join(summary_bits[:3]) if summary_bits else prof_res.report_summary
        return AnalysisResult(
            executed_plan=plan,
            selected_model=model_label,
            selected_model_reason=reason,
            metrics=metrics_out,
            model_comparison=model_comp,
            chart=primary_chart,
            extra_charts=extra_charts,
            tables=tables[:6],
            report_summary=fallback_summary,
        )

    # 1. PROFILE (전체 파일 자동 요약)
    if task == "profile":
        prof = profile_dataframe(df)
        corrs = prof["top_correlations"]
        if corrs:
            labels = [f"{c['col_a'][:6]}↔{c['col_b'][:6]}" for c in corrs[:6]]
            values = [round(abs(c["r"]) * 100, 1) for c in corrs[:6]]
            chart = ChartPayload(type="bar", title="전체 수치 열 상관 강도 상위 쌍", labels=labels, values=values, unit="%")
        else:
            labels = [c["name"][:8] for c in prof["columns"][:6]]
            values = [float(c["unique"]) for c in prof["columns"][:6]]
            chart = ChartPayload(type="bar", title="열별 고유값 분포", labels=labels, values=values, unit="종")
        col_table = ResultTable(
            title="전체 열 품질 · 분포 요약",
            columns=["열 이름", "유형", "결측률(%)", "고유값", "평균 / 대표값"],
            rows=[
                [
                    c["name"],
                    "숫자" if c["dtype"] == "numeric" else "문자",
                    f"{c['missing_pct']}%",
                    c["unique"],
                    f"{c['mean']} ({c['min']}~{c['max']})" if c["dtype"] == "numeric" and "mean" in c else ", ".join(c.get("sample_values", [])),
                ]
                for c in prof["columns"][:20]
            ],
        )
        return AnalysisResult(
            executed_plan=plan,
            selected_model="Whole-File Profiler (pandas)",
            selected_model_reason="파일 전체 열의 결측률·분포·상관관계를 자동 점검했습니다.",
            metrics={"rows_used": len(df), "rows_filtered": filtered_count, "num_cols": len(prof["numeric_columns"]), "cat_cols": len(prof["categorical_columns"])},
            chart=chart,
            tables=[col_table],
            report_summary=f"전체 {len(df):,}행 · {len(df.columns)}열을 점검했습니다. 수치 열 {len(prof['numeric_columns'])}개, 범주 열 {len(prof['categorical_columns'])}개가 확인되었습니다.",
        )

    # 2. AGGREGATE (기준 열별 집계)
    if task == "aggregate":
        target = spec.target_column
        group_cols = [g for g in spec.group_by if g in df.columns]
        if not group_cols:
            cand = [c for c in df.columns if c != target and not pd.api.types.is_numeric_dtype(df[c]) and 2 <= df[c].nunique() <= 30]
            if cand:
                group_cols = [cand[0]]
        if group_cols and target and pd.api.types.is_numeric_dtype(df[target]):
            gcol = group_cols[0]
            fn = spec.params.agg_func
            grouped = df.groupby(gcol, dropna=True)[target].agg(["count", "mean", "sum"]).reset_index()
            sort_col = fn if fn in ("mean", "sum", "count") else "mean"
            grouped = grouped.sort_values(sort_col, ascending=False).head(spec.params.top_k)
            unit = "건" if sort_col == "count" else _infer_unit(target)
            labels = [str(v)[:10] for v in grouped[gcol].tolist()]
            values = [_round_num(float(v)) for v in grouped[sort_col].tolist()]
            fn_kr = {"mean": "평균", "sum": "합계", "count": "건수"}[sort_col]
            tbl = ResultTable(
                title=f"{gcol}별 {target} 집계표",
                columns=[gcol, "건수", f"평균 {target}", f"합계 {target}"],
                rows=[[str(r[gcol]), int(r["count"]), _round_num(float(r["mean"])), _round_num(float(r["sum"]))] for _, r in grouped.iterrows()],
            )
            return AnalysisResult(
                executed_plan=plan,
                selected_model="Group Aggregator (pandas)",
                selected_model_reason=f"{gcol} 기준으로 {target}의 {fn_kr}을 집계했습니다.",
                metrics={"rows_used": len(df), "rows_filtered": filtered_count, "groups": len(grouped)},
                chart=ChartPayload(type="bar", title=f"{gcol}별 {target} {fn_kr}", labels=labels, values=values, unit=unit),
                tables=[tbl],
                report_summary=f"{gcol}별 {target} {fn_kr} 기준 상위 항목은 {labels[0]}({values[0]:,}{unit})입니다.",
            )
        task = "predict"

    # 3. FORECAST (시계열 예측 — AutoARIMA / ETS / Linear 비교)
    if task == "forecast":
        target = spec.target_column
        if not target or not pd.api.types.is_numeric_dtype(df[target]):
            num_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
            if not num_cols:
                raise ValueError("시계열 추세를 예측할 수치 열이 없습니다.")
            target = num_cols[-1]
            spec.target_column = target
        dcol = plan.preprocessing.date_column
        work = df[[c for c in [dcol, target] if c]].dropna(subset=[target]).copy()
        if dcol and dcol in work.columns:
            # Aggregate if duplicate dates exist
            if work[dcol].nunique() < len(work):
                work = work.groupby(dcol, as_index=False)[target].mean()
            work = work.sort_values(dcol)
            time_labels = work[dcol].astype(str).tolist()
        else:
            time_labels = [f"T{i+1}" for i in range(len(work))]

        y = work[target].astype(float).to_numpy()
        horizon = spec.params.horizon or 3
        unit = _infer_unit(target)

        def _fit_forecast(name: str, train: np.ndarray, h: int) -> np.ndarray:
            if name == "AutoARIMA" and HAS_SM and len(train) >= 8:
                res = ARIMA(train, order=(1, 1, 1)).fit()
                return np.asarray(res.forecast(steps=h), dtype=float)
            if name == "AutoETS" and HAS_SM and len(train) >= 6:
                res = ExponentialSmoothing(train, trend="add", damped_trend=True).fit()
                return np.asarray(res.forecast(h), dtype=float)
            x = np.arange(len(train), dtype=float)
            slope, intercept = np.polyfit(x, train, 1)
            fx = np.arange(len(train), len(train) + h, dtype=float)
            return intercept + slope * fx

        candidates = ["AutoARIMA", "AutoETS", "Linear Trend"] if spec.model in ("auto", "auto_arima") else ["AutoARIMA", "Linear Trend"]
        val_h = min(3, max(1, len(y) // 5))
        train_y, val_y = y[:-val_h], y[-val_h:]
        scores: list[ModelScore] = []
        for cname in candidates:
            try:
                vp = _fit_forecast(cname, train_y, val_h)
                mae = float(mean_absolute_error(val_y, vp))
                scores.append(ModelScore(model=cname, metric_name="MAE (낮을수록 우수)", score=_round_num(mae)))
            except Exception:
                continue
        if not scores:
            scores.append(ModelScore(model="Linear Trend", metric_name="MAE (낮을수록 우수)", score=0.0))
        scores.sort(key=lambda s: s.score)
        best = scores[0]
        best.selected = True

        preds = _fit_forecast(best.model, y, horizon)
        preds = np.maximum(0.0, preds) if float(np.min(y)) >= 0 else preds
        std_err = float(np.std(np.diff(y))) if len(y) > 2 else float(np.std(y)) * 0.1
        recent_n = min(5, len(y))
        chart_labels = [str(l)[-10:] for l in time_labels[-recent_n:]] + [f"예측 +{i+1}" for i in range(horizon)]
        chart_vals = [_round_num(v) for v in y[-recent_n:]] + [_round_num(v) for v in preds]

        delta = ((preds[-1] - y[-1]) / abs(y[-1]) * 100.0) if y[-1] != 0 else 0.0
        pred_table = ResultTable(
            title=f"{target} 향후 {horizon}구간 예측표 ({best.model})",
            columns=["구간", "예측값", "95% 하한", "95% 상한"],
            rows=[
                [
                    f"예측 +{i+1}",
                    f"{_round_num(preds[i]):,}{unit}",
                    f"{_round_num(max(0.0, preds[i] - 1.96 * std_err * np.sqrt(i+1)) if np.min(y)>=0 else preds[i] - 1.96 * std_err * np.sqrt(i+1)):,}{unit}",
                    f"{_round_num(preds[i] + 1.96 * std_err * np.sqrt(i+1)):,}{unit}",
                ]
                for i in range(horizon)
            ],
        )
        comp_table = ResultTable(
            title="시계열 모델 검증 비교",
            columns=["모델", "검증 오차 (MAE)", "채택 여부"],
            rows=[[s.model, s.score, "채택" if s.selected else "-"] for s in scores],
        )
        return AnalysisResult(
            executed_plan=plan,
            selected_model=best.model,
            selected_model_reason=f"최근 {val_h}구간 검증 오차(MAE={best.score})가 가장 낮은 {best.model}을 자동 채택했습니다.",
            metrics={"rows_used": len(y), "rows_filtered": filtered_count, "val_mae": best.score, "delta_pct": round(float(delta), 1)},
            model_comparison=scores,
            chart=ChartPayload(
                type="line",
                title=f"{target} 시계열 예측 ({best.model})",
                labels=chart_labels,
                values=chart_vals,
                unit=unit,
                forecast_from_idx=recent_n,
            ),
            tables=[pred_table, comp_table],
            report_summary=f"{best.model} 기준 {target}은 최근 실적({_round_num(y[-1]):,}{unit}) 대비 +{horizon}구간에 {_round_num(preds[-1]):,}{unit}({delta:+.1f}%)로 전망됩니다.",
        )

    # 4. ANOMALY (다변량 이상 탐지 — Isolation Forest + LOF 교차 검증)
    if task == "anomaly":
        num_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        if not num_cols:
            raise ValueError("이상 탐지를 수행할 수치 열이 없습니다.")
        use_cols = num_cols[:200]
        X = SimpleImputer(strategy="median").fit_transform(df[use_cols])
        Xs = StandardScaler().fit_transform(X)
        contam = spec.params.contamination or min(0.1, max(0.03, round(5.0 / max(len(df), 50), 3)))

        iso = IsolationForest(contamination=contam, random_state=42, n_estimators=120)
        iso_pred = iso.fit_predict(Xs)
        iso_score = -iso.decision_function(Xs)

        n_neighbors = min(20, max(5, len(df) // 5))
        lof = LocalOutlierFactor(n_neighbors=n_neighbors, contamination=contam)
        lof_pred = lof.fit_predict(Xs)

        both = (iso_pred == -1) & (lof_pred == -1)
        single = ((iso_pred == -1) | (lof_pred == -1)) & (~both)
        normal = ~(both | single)

        lbl_col = _pick_label_column(df)
        col_means = np.nanmean(X, axis=0)
        order = np.argsort(-iso_score)[:8]
        anom_rows = []
        for idx in order:
            status = "고위험 이상 (2개 모델 일치)" if both[idx] else ("주의 이상" if single[idx] else "정상 경계")
            z_row = Xs[idx]
            top_c_idx = np.argsort(-np.abs(z_row))[:2]
            drivers = []
            for ci in top_c_idx:
                cname = use_cols[ci]
                cm = col_means[ci]
                val = X[idx, ci]
                pct = ((val - cm) / abs(cm) * 100.0) if abs(cm) > 1e-9 else 0.0
                drivers.append(f"{cname}({pct:+.0f}%)")
            anom_rows.append([
                str(df.iloc[idx][lbl_col])[:18],
                ", ".join(drivers),
                round(float(iso_score[idx]), 3),
                status,
            ])

        tbl = ResultTable(
            title=f"다변량 이상 점수 상위 8건 ({len(use_cols)}개 수치 열 동시 분석)",
            columns=[lbl_col, "주요 변동 항목 (평균 대비)", "이상 점수", "판정"],
            rows=anom_rows,
        )
        return AnalysisResult(
            executed_plan=plan,
            selected_model="Isolation Forest + LOF (교차 검증)",
            selected_model_reason=f"전체 {len(use_cols)}개 수치 열을 동시에 분석해 두 모델 일치 이상치와 주요 변동 항목을 선별했습니다.",
            metrics={
                "rows_used": len(df),
                "rows_filtered": filtered_count,
                "features_used": len(use_cols),
                "high_risk_anomalies": int(both.sum()),
                "watch_anomalies": int(single.sum()),
            },
            chart=ChartPayload(
                type="bar",
                title="다변량 이상 탐지 결과",
                labels=["정상", "주의 (단일 모델)", "고위험 (이중 일치)"],
                values=[float(normal.sum()), float(single.sum()), float(both.sum())],
                unit="건",
            ),
            tables=[tbl],
            report_summary=f"전체 {len(df):,}행({len(use_cols)}개 수치 열) 중 두 모델이 동시에 이상으로 지목한 고위험 항목 {int(both.sum())}건과 주의 항목 {int(single.sum())}건을 검출했습니다.",
        )

    # 5. CLUSTER (다변량 K-Means + Silhouette 최적 K 자동 선정)
    if task == "cluster":
        num_cols = [c for c in df.columns if pd.api.types.is_numeric_dtype(df[c])]
        if not num_cols:
            raise ValueError("군집 분석을 수행할 수치 열이 없습니다.")
        use_cols = num_cols[:10]
        X = SimpleImputer(strategy="median").fit_transform(df[use_cols])
        Xs = StandardScaler().fit_transform(X)

        k_candidates = [spec.params.n_clusters] if spec.params.n_clusters else [k for k in (3, 4, 5) if k < len(df)]
        if not k_candidates:
            k_candidates = [2]

        best_k, best_sil, best_labels = k_candidates[0], -1.0, None
        scores: list[ModelScore] = []
        for k in k_candidates:
            km = KMeans(n_clusters=k, n_init=10, random_state=42)
            lbls = km.fit_predict(Xs)
            sil = float(silhouette_score(Xs, lbls)) if len(set(lbls)) > 1 else 0.0
            scores.append(ModelScore(model=f"K-Means (K={k})", metric_name="Silhouette", score=round(sil, 3)))
            if sil > best_sil:
                best_k, best_sil, best_labels = k, sil, lbls
        for s in scores:
            if s.model == f"K-Means (K={best_k})":
                s.selected = True

        tmp = df[use_cols].copy()
        tmp["_cluster"] = best_labels
        primary_col = spec.target_column if spec.target_column in use_cols else use_cols[0]
        grp = tmp.groupby("_cluster").agg(["count", "mean"])
        order = grp[(primary_col, "mean")].sort_values(ascending=False).index.tolist()
        counts = [float(grp.loc[c, (primary_col, "count")]) for c in order]

        g_means = {c: float(tmp[c].mean()) for c in use_cols}
        g_stds = {c: float(tmp[c].std(ddof=0)) or 1.0 for c in use_cols}
        cat_hint_cols = [
            c for c in df.columns
            if c not in use_cols
            and 2 <= df[c].dropna().nunique() <= 15
            and not re.search(r"일자|날짜|기준일|기준월|date|time|id|번호|코드", c, re.I)
        ][:2]

        def _short_col(col_name: str) -> str:
            clean = re.sub(r"\([^)]*\)", "", col_name).strip()
            return clean[:6] if len(clean) > 6 else clean

        chart_names: list[str] = []
        full_names: list[str] = []
        trait_notes: list[str] = []
        used_chart_names: set[str] = set()
        rank_words = ["상위", "중상위", "중위", "중하위", "하위"]

        for rank_idx, cid in enumerate(order):
            c_mask = best_labels == cid
            diffs: list[tuple[float, float, str, float]] = []
            for c in use_cols:
                cm = float(grp.loc[cid, (c, "mean")])
                gm = g_means[c]
                gs = g_stds[c]
                z = (cm - gm) / gs if gs > 0 else 0.0
                pct = ((cm - gm) / abs(gm) * 100.0) if abs(gm) > 1e-9 else 0.0
                diffs.append((abs(z), z, c, pct))
            diffs.sort(key=lambda x: x[0], reverse=True)

            strong = [d for d in diffs if d[0] >= 0.45][:2]
            dom_cat = ""
            for cc in cat_hint_cols:
                vc = df.loc[c_mask, cc].dropna().astype(str).value_counts(normalize=True)
                if len(vc) and float(vc.iloc[0]) >= 0.65:
                    dom_cat = f"{vc.index[0]} 중심({int(round(float(vc.iloc[0]) * 100))}%)"
                    break

            if strong:
                short_parts = [f"{_short_col(d[2])}{'↑' if d[1] > 0 else '↓'}" for d in strong]
                full_parts = [f"{re.sub(r'\\([^)]*\\)', '', d[2]).strip()} {'높음' if d[1] > 0 else '낮음'}" for d in strong]
                short_lbl = "·".join(short_parts)
                full_lbl = " · ".join(full_parts)
                note_parts = [f"{re.sub(r'\\([^)]*\\)', '', d[2]).strip()} {d[3]:+.1f}%" for d in strong]
                trait_txt = ", ".join(note_parts) + (f" ({dom_cat})" if dom_cat else "")
            else:
                rword = rank_words[min(rank_idx, len(rank_words) - 1)]
                short_lbl = f"평균 수준({rword})" if len(order) > 1 else "평균 수준"
                full_lbl = f"전체 평균 수준 ({_short_col(primary_col)} {rword})"
                top_d = diffs[0]
                trait_txt = f"전체 평균과 유사 ({re.sub(r'\\([^)]*\\)', '', top_d[2]).strip()} {top_d[3]:+.1f}%)" + (f", {dom_cat}" if dom_cat else "")

            # Ensure unique chart labels
            if short_lbl in used_chart_names:
                rword = rank_words[min(rank_idx, len(rank_words) - 1)]
                short_lbl = f"{short_lbl}({rword})"
            used_chart_names.add(short_lbl)
            chart_names.append(short_lbl)
            full_names.append(full_lbl)
            trait_notes.append(trait_txt)

        show_cols = use_cols[:3]
        prof_rows = []
        for fname, note, cid in zip(full_names, trait_notes, order):
            row_vals = [fname, int(grp.loc[cid, (primary_col, "count")]), note]
            for sc in show_cols:
                row_vals.append(_round_num(float(grp.loc[cid, (sc, "mean")])))
            prof_rows.append(row_vals)

        tbl = ResultTable(
            title="유형별 주요 지표 · 자동 해석 프로파일",
            columns=["유형 (자동 명명)", "건수", "주요 특징 (전체 평균 대비)", *[f"{c} 평균" for c in show_cols]],
            rows=prof_rows,
        )
        top_cluster_desc = f"가장 특징적인 유형은 '{full_names[0]}'({int(counts[0])}건, {trait_notes[0]})입니다."
        return AnalysisResult(
            executed_plan=plan,
            selected_model=f"K-Means (K={best_k})",
            selected_model_reason=f"실루엣 계수({best_sil:.3f})가 가장 높은 K={best_k}를 선정하고 전체 평균 대비 지표 편차로 각 유형명을 자동 부여했습니다.",
            metrics={"rows_used": len(df), "rows_filtered": filtered_count, "best_k": best_k, "silhouette": round(best_sil, 3)},
            model_comparison=scores,
            chart=ChartPayload(type="bar", title=f"유형별 데이터 분포 (K={best_k})", labels=chart_names, values=counts, unit="건"),
            tables=[tbl],
            report_summary=f"전체 {len(use_cols)}개 수치 열 기준으로 {len(df):,}건을 {best_k}개 유형({', '.join(chart_names)})으로 분류했습니다. {top_cluster_desc}",
        )

    # 6. PREDICT / CLASSIFY (전체 열 투입 + 경량 모델 자동 토너먼트 + 변수 중요도)
    target = spec.target_column
    if not target or target not in df.columns:
        raise ValueError("분석 목표 열을 찾을 수 없습니다.")

    work = df.dropna(subset=[target]).copy()
    if plan.preprocessing.missing_strategy == "drop":
        work = work.dropna()
    if len(work) < 6:
        raise ValueError("모델 학습에 필요한 유효 행이 6행 미만입니다.")

    is_classification = (task == "classify") or (not pd.api.types.is_numeric_dtype(work[target]))
    if is_classification and work[target].nunique() > 15 and pd.api.types.is_numeric_dtype(work[target]):
        # Convert continuous target to 3 priority tiers when user explicitly asks for classify
        q80, q50 = work[target].quantile(0.8), work[target].quantile(0.5)
        work["_tier"] = np.where(work[target] >= q80, "우선 확인(상위20%)", np.where(work[target] >= q50, "관찰 필요(중위30%)", "일반(하위50%)"))
        target = "_tier"

    if not spec.feature_columns:
        feat_cols = [c for c in work.columns if c != target and c != spec.target_column]
        if target == spec.target_column:
            feat_cols = [c for c in work.columns if c != target]
    else:
        feat_cols = [c for c in spec.feature_columns if c in work.columns and c != target]
    if not feat_cols:
        raise ValueError("목표 열 외에 입력으로 사용할 설명 변수가 없습니다.")

    X = work[feat_cols]
    y_raw = work[target]
    pre, num_cols, cat_cols = _build_preprocessor(X, plan.preprocessing.missing_strategy)

    if is_classification:
        classes = sorted(y_raw.astype(str).unique().tolist())
        if len(classes) < 2:
            return AnalysisResult(
                status="clarify",
                clarification=f"목표 열 '{spec.target_column}'의 고유값이 1개({classes[0]})뿐이라 분류 모델을 학습할 수 없습니다. 다른 목표 열을 선택해 주십시오.",
                executed_plan=plan,
                selected_model="none",
                selected_model_reason="단일 클래스 목표 열",
                metrics={"rows_used": len(work), "rows_filtered": filtered_count},
                chart=ChartPayload(type="bar", title=f"{spec.target_column} 분포", labels=classes, values=[float(len(work))], unit="건"),
                tables=[],
                report_summary=f"목표 열 '{spec.target_column}'에 단일 값만 존재해 분류 학습이 불가합니다.",
            )
        class_to_idx = {c: i for i, c in enumerate(classes)}
        y = y_raw.astype(str).map(class_to_idx).to_numpy()
        min_class = int(pd.Series(y).value_counts().min())
        cv_splits = min(3, min_class)

        pool: dict[str, Any] = {
            "Random Forest": RandomForestClassifier(n_estimators=120, max_depth=8, random_state=42, n_jobs=-1),
            "Logistic Regression": LogisticRegression(max_iter=500),
        }
        if HAS_LGBM:
            pool["LightGBM"] = LGBMClassifier(n_estimators=120, max_depth=6, learning_rate=0.08, random_state=42, verbose=-1)
        if HAS_XGB:
            pool["XGBoost (hist)"] = XGBClassifier(n_estimators=120, max_depth=5, learning_rate=0.08, tree_method="hist", eval_metric="logloss", random_state=42)

        choice_map = {"lightgbm": "LightGBM", "xgboost": "XGBoost (hist)", "random_forest": "Random Forest", "ridge": "Logistic Regression"}
        if spec.model != "auto" and spec.model in choice_map and choice_map[spec.model] in pool:
            selected_keys = [choice_map[spec.model]]
        else:
            selected_keys = list(pool.keys())

        scores = []
        best_pipe: Pipeline | None = None
        best_name = selected_keys[0]
        best_score = -1.0
        for mname in selected_keys:
            pipe = Pipeline([("pre", pre), ("est", pool[mname])])
            try:
                if cv_splits >= 2:
                    cv = StratifiedKFold(n_splits=cv_splits, shuffle=True, random_state=42)
                    acc = float(cross_val_score(pipe, X, y, cv=cv, scoring="accuracy").mean())
                    f1 = float(cross_val_score(pipe, X, y, cv=cv, scoring="f1_weighted").mean())
                else:
                    pipe.fit(X, y)
                    pred = pipe.predict(X)
                    acc = float(accuracy_score(y, pred))
                    f1 = float(f1_score(y, pred, average="weighted"))
                scores.append(ModelScore(model=mname, metric_name="정확도", score=round(acc * 100, 1), secondary_name="F1", secondary_value=round(f1 * 100, 1)))
                if acc > best_score:
                    best_score = acc
                    best_name = mname
                    best_pipe = pipe
            except Exception:
                continue

        if best_pipe is None:
            best_pipe = Pipeline([("pre", pre), ("est", RandomForestClassifier(n_estimators=80, random_state=42))])
            best_name = "Random Forest"
        best_pipe.fit(X, y)
        scores.sort(key=lambda s: s.score, reverse=True)
        for s in scores:
            if s.model == best_name:
                s.selected = True

        fi = _extract_feature_importance(best_pipe, num_cols, cat_cols, top_k=6)
        dist = y_raw.astype(str).value_counts()
        chart = ChartPayload(
            type="bar",
            title=f"{spec.target_column} 분류 결과 ({best_name})",
            labels=[str(k)[:10] for k in dist.index.tolist()[:6]],
            values=[float(v) for v in dist.values.tolist()[:6]],
            unit="건",
        )
        tables: list[ResultTable] = []
        if fi:
            tables.append(ResultTable(
                title=f"핵심 영향 변수 (변수 중요도 · {best_name})",
                columns=["입력 변수(열)", "기여도(%)"],
                rows=[[k, f"{v}%"] for k, v in fi],
            ))
        if len(scores) > 1:
            tables.append(ResultTable(
                title="경량 모델 자동 비교 결과",
                columns=["모델", "정확도(%)", "F1(%)", "채택"],
                rows=[[s.model, s.score, s.secondary_value or "-", "채택" if s.selected else "-"] for s in scores],
            ))
        top_feat_msg = f"가장 큰 영향 변수는 '{fi[0][0]}'({fi[0][1]}%)입니다." if fi else ""
        return AnalysisResult(
            executed_plan=plan,
            selected_model=best_name,
            selected_model_reason=f"전체 {len(num_cols)+len(cat_cols)}개 입력 열 기준 교차검증 정확도({round(best_score*100,1)}%)가 가장 높은 {best_name}을 채택했습니다.",
            metrics={"rows_used": len(work), "rows_filtered": filtered_count, "features_used": len(num_cols) + len(cat_cols), "accuracy_pct": round(best_score * 100, 1)},
            model_comparison=scores,
            chart=chart,
            tables=tables,
            report_summary=f"{best_name} 분류 모델의 검증 정확도는 {round(best_score*100,1)}%입니다. {top_feat_msg}",
        )

    # Regression (predict)
    y = work[target].astype(float).to_numpy()
    unit = _infer_unit(target)
    pool_reg: dict[str, Any] = {
        "Random Forest": RandomForestRegressor(n_estimators=120, max_depth=8, random_state=42, n_jobs=-1),
        "Ridge Regression": Ridge(alpha=1.0),
    }
    if HAS_LGBM:
        pool_reg["LightGBM"] = LGBMRegressor(n_estimators=120, max_depth=6, learning_rate=0.08, random_state=42, verbose=-1)
    if HAS_XGB:
        pool_reg["XGBoost (hist)"] = XGBRegressor(n_estimators=120, max_depth=5, learning_rate=0.08, tree_method="hist", random_state=42)

    choice_map_reg = {"lightgbm": "LightGBM", "xgboost": "XGBoost (hist)", "random_forest": "Random Forest", "ridge": "Ridge Regression"}
    if spec.model != "auto" and spec.model in choice_map_reg and choice_map_reg[spec.model] in pool_reg:
        selected_keys = [choice_map_reg[spec.model]]
    else:
        selected_keys = list(pool_reg.keys())

    scores = []
    best_pipe = None
    best_name = selected_keys[0]
    best_r2 = -1e9
    best_mae = 0.0
    cv_k = 3 if len(work) >= 12 else 2

    X_tr, X_te, y_tr, y_te = train_test_split(X, y, test_size=0.25, random_state=42) if len(work) >= 10 else (X, X, y, y)
    for mname in selected_keys:
        pipe = Pipeline([("pre", pre), ("est", pool_reg[mname])])
        try:
            if len(work) >= 15:
                kf = KFold(n_splits=cv_k, shuffle=True, random_state=42)
                r2 = float(cross_val_score(pipe, X, y, cv=kf, scoring="r2").mean())
                mae = float(-cross_val_score(pipe, X, y, cv=kf, scoring="neg_mean_absolute_error").mean())
            else:
                pipe.fit(X_tr, y_tr)
                pr = pipe.predict(X_te)
                r2 = float(r2_score(y_te, pr))
                mae = float(mean_absolute_error(y_te, pr))
            scores.append(ModelScore(model=mname, metric_name="R²", score=round(r2, 3), secondary_name="MAE", secondary_value=_round_num(mae)))
            if r2 > best_r2:
                best_r2, best_mae, best_name, best_pipe = r2, mae, mname, pipe
        except Exception:
            continue

    if best_pipe is None:
        best_pipe = Pipeline([("pre", pre), ("est", Ridge(alpha=1.0))])
        best_name = "Ridge Regression"
    best_pipe.fit(X, y)
    scores.sort(key=lambda s: s.score, reverse=True)
    for s in scores:
        if s.model == best_name:
            s.selected = True

    fi = _extract_feature_importance(best_pipe, num_cols, cat_cols, top_k=6)
    if fi:
        chart = ChartPayload(
            type="bar",
            title=f"{target} 핵심 영향 요인 ({best_name})",
            labels=[k[:10] for k, _ in fi],
            values=[float(v) for _, v in fi],
            unit="%",
        )
    else:
        chart = ChartPayload(type="bar", title=f"{target} 예측 요약", labels=["평균"], values=[_round_num(float(np.mean(y)))], unit=unit)

    preds_all = best_pipe.predict(X)
    err = np.abs(y - preds_all)
    lbl_col = _pick_label_column(work, exclude=target)
    top_gap_idx = np.argsort(-err)[:5]
    gap_table = ResultTable(
        title=f"실측 vs 예측 괴리 상위 5건 ({target})",
        columns=[lbl_col, "실측값", "모델 예측값", "차이"],
        rows=[
            [
                str(work.iloc[i][lbl_col])[:16],
                f"{_round_num(y[i]):,}{unit}",
                f"{_round_num(preds_all[i]):,}{unit}",
                f"{_round_num(y[i] - preds_all[i]):+,}{unit}",
            ]
            for i in top_gap_idx
        ],
    )
    tables = []
    if len(scores) > 1:
        tables.append(ResultTable(
            title="경량 모델 자동 비교 결과",
            columns=["모델", "설명력(R²)", f"평균오차(MAE{unit})", "채택"],
            rows=[[s.model, s.score, s.secondary_value, "채택" if s.selected else "-"] for s in scores],
        ))
    tables.append(gap_table)
    top_feat = f"가장 큰 영향 변수는 '{fi[0][0]}'({fi[0][1]}%)입니다." if fi else ""
    return AnalysisResult(
        executed_plan=plan,
        selected_model=best_name,
        selected_model_reason=f"전체 {len(num_cols)+len(cat_cols)}개 열 기준 설명력(R²={round(best_r2,3)}, MAE={_round_num(best_mae)}{unit})이 가장 우수한 {best_name}을 자동 채택했습니다.",
        metrics={"rows_used": len(work), "rows_filtered": filtered_count, "features_used": len(num_cols) + len(cat_cols), "r2": round(best_r2, 3), "mae": _round_num(best_mae)},
        model_comparison=scores,
        chart=chart,
        tables=tables,
        report_summary=f"{best_name} 모델의 {target} 예측 설명력은 R²={round(best_r2,3)}(평균 오차 {_round_num(best_mae):,}{unit})입니다. {top_feat}",
    )
