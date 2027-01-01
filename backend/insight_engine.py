from __future__ import annotations

import math
import re
from typing import Any, Callable

import numpy as np
import pandas as pd
from sklearn.tree import DecisionTreeRegressor

from backend.schemas import (
    AnalysisPlan,
    AnalysisResult,
    AutoInsightCuration,
    ChartPayload,
    InsightItem,
    ResultTable,
)

_ID_COL_RE = re.compile(
    r"(^|_|\s)(id|no|번호|순번|연번|일련번호|코드|우편번호|postal|zip|row\s*id|order\s*id|customer\s*id|product\s*id)$",
    re.I,
)
_DATE_COL_RE = re.compile(r"날짜|일자|기준일|연도|년도|년월|기간|월$|date|year|month|time", re.I)
_YEAR_NAME_RE = re.compile(r"^(연도|년도|년|year)$", re.I)
_OUTCOME_PREF_RE = re.compile(
    r"이익|손익|순이익|profit|margin|수익|달성|매출|판매|sales|revenue|소비|가격|유가|price|점수|score|효율|가동|이수",
    re.I,
)
_SUMMARY_SKIP_RE = re.compile(r"^(합계|총계|소계|전체|전국|평균|기타|total|sum|all)$", re.I)
_PERIOD_COL_RE = re.compile(
    r"^(\d{1,2}\s*월|\d\s*분기|q[1-4]|(19|20)\d{2}\s*년?|상반기|하반기|연간|월계|연계|합계|계)$",
    re.I,
)


def _fmt(v: float) -> str:
    if not math.isfinite(v):
        return "-"
    av = abs(v)
    if av >= 1000:
        return f"{v:,.1f}" if abs(v - round(v)) >= 0.05 else f"{int(round(v)):,}"
    if av >= 10:
        return f"{v:,.2f}"
    return f"{v:,.2f}"


def _safe_float(v: Any) -> float:
    try:
        f = float(v)
        return round(f, 3) if math.isfinite(f) else 0.0
    except Exception:
        return 0.0


def _classify_columns(df: pd.DataFrame) -> tuple[str | None, list[str], list[str], str | None]:
    """Classify columns into (date_col, cat_cols, num_cols, label_col)."""
    date_col: str | None = None
    cat_cols: list[str] = []
    num_cols: list[str] = []
    label_col: str | None = None

    n = len(df)
    for col in df.columns:
        cname = str(col)
        s = df[col]
        if _ID_COL_RE.search(cname.strip()):
            continue

        # Detect date column
        if date_col is None:
            if pd.api.types.is_datetime64_any_dtype(s):
                date_col = cname
                continue
            if _DATE_COL_RE.search(cname):
                if pd.api.types.is_numeric_dtype(s):
                    nn = pd.to_numeric(s, errors="coerce").dropna()
                    if len(nn) >= 3 and ((nn >= 1900) & (nn <= 2100)).mean() >= 0.85:
                        date_col = cname
                        continue
                else:
                    parsed = pd.to_datetime(s.dropna().head(60), errors="coerce")
                    if parsed.notna().mean() >= 0.75:
                        date_col = cname
                        continue

        # Numeric column
        if pd.api.types.is_numeric_dtype(s):
            if _YEAR_NAME_RE.match(cname.strip()):
                if date_col is None:
                    date_col = cname
                continue
            nn = pd.to_numeric(s, errors="coerce").dropna()
            if len(nn) >= max(3, int(n * 0.2)) and nn.nunique() >= 2:
                num_cols.append(cname)
            continue

        # Categorical / label column
        non_empty = s.dropna().astype(str).str.strip()
        non_empty = non_empty[non_empty != ""]
        if len(non_empty) < 2:
            continue
        uniq = int(non_empty.nunique())
        avg_len = float(non_empty.head(100).str.len().mean())
        if label_col is None and avg_len <= 40:
            label_col = cname
        if 2 <= uniq <= min(60, max(20, int(n * 0.6))) and avg_len <= 28:
            # Skip date-like string columns
            sample_dt = pd.to_datetime(non_empty.head(30), errors="coerce")
            if sample_dt.notna().mean() >= 0.8:
                if date_col is None:
                    date_col = cname
                continue
            cat_cols.append(cname)

    # Sort cat_cols to prefer mid-cardinality business dimensions (4~30 unique values)
    cat_cols.sort(key=lambda c: (abs(df[c].nunique(dropna=True) - 14), -int(df[c].notna().sum())))
    return date_col, cat_cols[:5], num_cols[:20], label_col or date_col


def _detect_ratio_rank_gaps(
    df: pd.DataFrame,
    cat_cols: list[str],
    num_cols: list[str],
) -> list[dict[str, Any]]:
    """Detector 1: Loss traps (high volume, negative outcome) & ratio/efficiency gaps across categories."""
    candidates: list[dict[str, Any]] = []
    if not cat_cols or len(num_cols) < 2:
        return candidates

    # Prioritize outcome-like columns (profit, sales, budget, etc.)
    ranked_nums = sorted(
        num_cols,
        key=lambda c: (0 if _OUTCOME_PREF_RE.search(c) else 1, -int(df[c].notna().sum())),
    )[:6]

    seen_keys: set[tuple[str, str, str]] = set()
    for cat in cat_cols[:3]:
        grp = df.groupby(cat, dropna=True)[ranked_nums].sum(numeric_only=True)
        grp = grp[~grp.index.astype(str).str.strip().str.match(_SUMMARY_SKIP_RE)]
        if len(grp) < 3:
            continue

        # 1-A) Loss / negative outcome trap: column B has negatives while column A is positive volume
        for col_b in ranked_nums:
            neg_rows = grp[grp[col_b] < 0]
            pos_rows = grp[grp[col_b] > 0]
            if len(neg_rows) == 0 or len(pos_rows) == 0:
                continue
            # Pick best positive volume counterpart A
            col_a = next((c for c in ranked_nums if c != col_b and (grp[c] > 0).mean() >= 0.8), None)
            if not col_a:
                continue
            key = ("loss", cat, col_b)
            if key in seen_keys:
                continue
            seen_keys.add(key)
            worst = grp.sort_values(col_b, ascending=True)
            top_neg = worst[worst[col_b] < 0].head(8)
            w_name = str(top_neg.index[0])
            w_a = float(top_neg.iloc[0][col_a])
            w_b = float(top_neg.iloc[0][col_b])
            a_rank = int((grp[col_a] > w_a).sum()) + 1
            neg_cnt = int(len(neg_rows))
            b_best_name = str(grp[col_b].idxmax())
            b_best_val = float(grp[col_b].max())

            # Chart: bottom 5 (loss) + top 3 (gain)
            chart_df = pd.concat([worst.head(5), worst.tail(3)])
            chart_df = chart_df[~chart_df.index.duplicated(keep="first")]
            labels = [str(x)[:20] for x in chart_df.index]
            values = [_safe_float(x) for x in chart_df[col_b].tolist()]

            tbl_rows = []
            for idx_name, r in worst.head(10).iterrows():
                va, vb = float(r[col_a]), float(r[col_b])
                ratio_pct = round(vb / va * 100.0, 1) if abs(va) > 1e-9 else 0.0
                tbl_rows.append([str(idx_name), _fmt(va), _fmt(vb), f"{ratio_pct:.1f}%"])

            candidates.append({
                "kind": "loss_trap",
                "badge": "적자 · 순위 역전",
                "score": 96.0 if a_rank <= max(3, len(grp) // 2) else 88.0,
                "headline": f"{cat} 중 '{w_name}'이 {col_a} 상위({a_rank}/{len(grp)}위)에도 {col_b} 최하위({_fmt(w_b)})",
                "detail": (
                    f"{cat} 전체 {len(grp)}개 중 {neg_cnt}개 항목이 {col_b} 음수(적자)를 기록했습니다. "
                    f"가장 부진한 '{w_name}'은 {col_a} {_fmt(w_a)} 대비 {col_b} {_fmt(w_b)}이며, "
                    f"최상위 '{b_best_name}'({_fmt(b_best_val)})과 큰 격차를 보입니다."
                ),
                "facts": {
                    "category": cat,
                    "volume_col": col_a,
                    "outcome_col": col_b,
                    "negative_count": neg_cnt,
                    "total_groups": int(len(grp)),
                    "worst_item": w_name,
                    "worst_volume": round(w_a, 2),
                    "worst_volume_rank": a_rank,
                    "worst_outcome": round(w_b, 2),
                    "best_item": b_best_name,
                    "best_outcome": round(b_best_val, 2),
                    "negative_items": [
                        {"name": str(ix), col_a: round(float(r[col_a]), 2), col_b: round(float(r[col_b]), 2)}
                        for ix, r in top_neg.head(5).iterrows()
                    ],
                },
                "chart": ChartPayload(
                    type="bar",
                    title=f"{cat}별 {col_b} 하위 · 상위 비교",
                    labels=labels,
                    values=values,
                    unit="",
                ),
                "table": ResultTable(
                    title=f"{cat}별 {col_a} 대비 {col_b} 부진 항목",
                    columns=[cat, col_a, col_b, f"{col_b}/{col_a}(%)"],
                    rows=tbl_rows,
                ),
                "followup": f"{cat} 중 '{w_name}'에서 {col_b}이 낮게 나온 세부 원인과 하위 내역 보여줘",
            })

        # 1-B) Positive ratio / efficiency gap (e.g. 매출/예산 달성률, 수익률)
        pos_nums = [c for c in ranked_nums if (grp[c] > 0).mean() >= 0.85]
        if len(pos_nums) >= 2:
            for i in range(min(3, len(pos_nums))):
                for j in range(i + 1, min(4, len(pos_nums))):
                    c1, c2 = pos_nums[i], pos_nums[j]
                    # Check if scales are comparable (same order of magnitude: median ratio 0.05 ~ 20)
                    ratios = (grp[c1] / grp[c2].replace(0, np.nan)).dropna()
                    if len(ratios) < 3:
                        continue
                    med = float(ratios.median())
                    if not (0.05 <= med <= 20.0):
                        continue
                    # Pick numerator = 실적/매출/이익, denominator = 예산/계획/비용 if recognizable
                    num_c, den_c = c1, c2
                    if re.search(r"예산|계획|목표|비용|원가|budget|plan|cost", c1, re.I) and not re.search(r"예산|계획|목표|비용|원가|budget|plan|cost", c2, re.I):
                        num_c, den_c = c2, c1
                    eff = (grp[num_c] / grp[den_c].replace(0, np.nan) * 100.0).dropna()
                    if len(eff) < 3:
                        continue
                    min_v, max_v = float(eff.min()), float(eff.max())
                    if max_v - min_v < 15.0 or (max_v / max(min_v, 1e-6)) < 1.25:
                        continue
                    key = ("ratio", cat, f"{num_c}/{den_c}")
                    if key in seen_keys:
                        continue
                    seen_keys.add(key)

                    eff_sorted = eff.sort_values(ascending=True)
                    low_name, low_pct = str(eff_sorted.index[0]), round(float(eff_sorted.iloc[0]), 1)
                    high_name, high_pct = str(eff_sorted.index[-1]), round(float(eff_sorted.iloc[-1]), 1)
                    avg_pct = round(float(grp[num_c].sum() / max(float(grp[den_c].sum()), 1e-9) * 100.0), 1)

                    show_s = pd.concat([eff_sorted.head(5), eff_sorted.tail(5)])
                    show_s = show_s[~show_s.index.duplicated(keep="first")]
                    tbl_rows = []
                    for nm in eff_sorted.head(10).index:
                        tbl_rows.append([
                            str(nm),
                            _fmt(float(grp.loc[nm, num_c])),
                            _fmt(float(grp.loc[nm, den_c])),
                            f"{float(eff.loc[nm]):.1f}%",
                        ])
                    candidates.append({
                        "kind": "efficiency_gap",
                        "badge": "비율 · 효율 격차",
                        "score": 92.0,
                        "headline": f"{cat}별 {den_c} 대비 {num_c} 비율: '{low_name}' 최저({low_pct}%) vs '{high_name}' 최고({high_pct}%)",
                        "detail": (
                            f"전체 평균 비율은 {avg_pct}%이며, '{low_name}'({low_pct}%, {_fmt(float(grp.loc[low_name, num_c]))}/{_fmt(float(grp.loc[low_name, den_c]))})이 가장 낮고 "
                            f"'{high_name}'({high_pct}%)이 가장 높아 항목 간 {round(high_pct - low_pct, 1)}%p 격차가 나타납니다."
                        ),
                        "facts": {
                            "category": cat,
                            "numerator": num_c,
                            "denominator": den_c,
                            "overall_ratio_pct": avg_pct,
                            "lowest_3": [
                                {"name": str(nm), "ratio_pct": round(float(eff.loc[nm]), 1), num_c: round(float(grp.loc[nm, num_c]), 2), den_c: round(float(grp.loc[nm, den_c]), 2)}
                                for nm in eff_sorted.head(3).index
                            ],
                            "highest_3": [
                                {"name": str(nm), "ratio_pct": round(float(eff.loc[nm]), 1), num_c: round(float(grp.loc[nm, num_c]), 2), den_c: round(float(grp.loc[nm, den_c]), 2)}
                                for nm in eff_sorted.tail(3).iloc[::-1].index
                            ],
                        },
                        "chart": ChartPayload(
                            type="bar",
                            title=f"{cat}별 {den_c} 대비 {num_c} 비율(%)",
                            labels=[str(x)[:18] for x in show_s.index],
                            values=[round(float(x), 1) for x in show_s.tolist()],
                            unit="%",
                        ),
                        "table": ResultTable(
                            title=f"{cat}별 {den_c} 대비 {num_c} 하위 10개",
                            columns=[cat, num_c, den_c, "비율(%)"],
                            rows=tbl_rows,
                        ),
                        "followup": f"{cat}별 {den_c} 대비 {num_c} 비율이 평균({avg_pct}%)보다 낮은 항목만 추려줘",
                    })
                    break
    return candidates


def _detect_threshold_splits(
    df: pd.DataFrame,
    num_cols: list[str],
) -> list[dict[str, Any]]:
    """Detector 2: Depth-1 DecisionTree threshold cliffs where an outcome metric jumps/flips."""
    candidates: list[dict[str, Any]] = []
    if len(df) < 20 or len(num_cols) < 2:
        return candidates

    # Choose 1~2 best outcome targets (prefer profit/margin/score/sales)
    targets = sorted(
        num_cols,
        key=lambda c: (0 if _OUTCOME_PREF_RE.search(c) else 1, -int(df[c].notna().sum())),
    )[:2]

    min_leaf = max(5, int(len(df) * 0.03))
    best_split: dict[str, Any] | None = None

    for tgt in targets:
        y_all = pd.to_numeric(df[tgt], errors="coerce")
        for feat in num_cols:
            if feat == tgt:
                continue
            x_all = pd.to_numeric(df[feat], errors="coerce")
            mask = x_all.notna() & y_all.notna()
            if int(mask.sum()) < max(20, min_leaf * 2 + 2):
                continue
            x_vals = x_all[mask].to_numpy().reshape(-1, 1)
            y_vals = y_all[mask].to_numpy()
            if float(np.std(y_vals)) < 1e-9 or float(np.std(x_vals)) < 1e-9:
                continue

            tree = DecisionTreeRegressor(max_depth=1, min_samples_leaf=min_leaf, random_state=42)
            tree.fit(x_vals, y_vals)
            if tree.tree_.node_count < 3:
                continue
            thr = float(tree.tree_.threshold[0])
            r2_gain = float(tree.score(x_vals, y_vals))
            if r2_gain < 0.03:
                continue

            low_y = y_vals[x_vals[:, 0] <= thr]
            high_y = y_vals[x_vals[:, 0] > thr]
            if len(low_y) < min_leaf or len(high_y) < min_leaf:
                continue
            low_mean = float(np.mean(low_y))
            high_mean = float(np.mean(high_y))
            sign_flip = (low_mean > 0 and high_mean < 0) or (low_mean < 0 and high_mean > 0)
            rel_gap = abs(high_mean - low_mean) / max(abs(low_mean), abs(high_mean), 1e-6)
            if not sign_flip and rel_gap < 0.35:
                continue

            score = 94.0 if sign_flip else (78.0 + min(14.0, r2_gain * 40.0))
            if best_split is None or score > best_split["score"]:
                thr_str = f"{thr:,.2f}" if abs(thr) < 100 else f"{thr:,.1f}"
                flip_txt = "음수(적자) 전환" if (low_mean > 0 and high_mean < 0) else ("급감" if high_mean < low_mean else "급증")
                best_split = {
                    "kind": "threshold_cliff",
                    "badge": "기준선 급변",
                    "score": score,
                    "headline": f"'{feat}'이 {thr_str}을 초과하면 평균 '{tgt}'이 {_fmt(low_mean)} → {_fmt(high_mean)}로 {flip_txt}",
                    "detail": (
                        f"전체 {len(y_vals):,}건 분석 결과, '{feat}' ≤ {thr_str} 구간({len(low_y):,}건)의 평균 '{tgt}'은 {_fmt(low_mean)}인 반면, "
                        f"{thr_str} 초과 구간({len(high_y):,}건)은 {_fmt(high_mean)}로 뚜렷한 기준선 격차가 나타납니다."
                    ),
                    "facts": {
                        "feature": feat,
                        "target": tgt,
                        "threshold": round(thr, 4),
                        "low_count": int(len(low_y)),
                        "low_mean": round(low_mean, 2),
                        "high_count": int(len(high_y)),
                        "high_mean": round(high_mean, 2),
                        "sign_flip": sign_flip,
                        "r2_explained": round(r2_gain, 3),
                    },
                    "chart": ChartPayload(
                        type="bar",
                        title=f"{feat} 기준({thr_str}) 전후 평균 {tgt} 비교",
                        labels=[f"{feat} {thr_str} 이하", f"{feat} {thr_str} 초과"],
                        values=[_safe_float(low_mean), _safe_float(high_mean)],
                        unit="",
                    ),
                    "table": ResultTable(
                        title=f"{feat} 기준({thr_str}) 구간별 {tgt} 비교",
                        columns=["비교 구간", "해당 건수", f"평균 {tgt}", f"합계 {tgt}"],
                        rows=[
                            [f"{feat} {thr_str} 이하", f"{len(low_y):,}건", _fmt(low_mean), _fmt(float(np.sum(low_y)))],
                            [f"{feat} {thr_str} 초과", f"{len(high_y):,}건", _fmt(high_mean), _fmt(float(np.sum(high_y)))],
                        ],
                    ),
                    "followup": f"{feat}이 {thr_str}을 초과하는 구간에서 {tgt}이 가장 나쁜 상위 10개 항목 보여줘",
                }
    if best_split:
        candidates.append(best_split)
    return candidates


def _detect_timeseries_shocks(
    df: pd.DataFrame,
    date_col: str | None,
    num_cols: list[str],
    cat_cols: list[str] | None = None,
) -> list[dict[str, Any]]:
    """Detector 3: Wide monthly cross-tab trends, extreme single-series shocks, and valid 2-series spreads."""
    candidates: list[dict[str, Any]] = []
    if not date_col or not num_cols or len(df) < 3:
        return candidates

    cat_cols = cat_cols or []
    period_cols = [c for c in num_cols if _PERIOD_COL_RE.match(c.strip())]

    # 3-0) Wide monthly/quarterly cross-tab (e.g., 연도 | 구분 | 1월 | 2월 ... | 12월)
    if len(period_cols) >= 4:
        use_pcols = period_cols[:12]
        work_cols = [date_col] + ([cat_cols[0]] if cat_cols else []) + use_pcols
        wdf = df[work_cols].copy()
        if pd.api.types.is_numeric_dtype(wdf[date_col]):
            wdf["__dt__"] = pd.to_numeric(wdf[date_col], errors="coerce")
            is_yr = True
        else:
            parsed = pd.to_datetime(wdf[date_col], errors="coerce")
            if parsed.notna().sum() >= 3:
                wdf["__dt__"] = parsed
                is_yr = False
            else:
                wdf["__dt__"] = pd.to_numeric(wdf[date_col].astype(str).str.extract(r"(\d{4})")[0], errors="coerce")
                is_yr = True
        wdf = wdf.dropna(subset=["__dt__"]).sort_values("__dt__")
        if len(wdf) < 3:
            return candidates

        p_num = wdf[use_pcols].apply(pd.to_numeric, errors="coerce")
        wdf["__total__"] = p_num.sum(axis=1, min_count=1)
        wdf["__mean__"] = p_num.mean(axis=1)
        wdf["__peak_col__"] = p_num.idxmax(axis=1)
        wdf = wdf.dropna(subset=["__total__"])
        if len(wdf) < 3:
            return candidates

        def _fmt_pdt(v: Any) -> str:
            return str(int(v)) if is_yr else pd.Timestamp(v).strftime("%Y-%m-%d")

        period_span_lbl = f"{use_pcols[0]}~{use_pcols[-1]}"
        dup_dt = wdf["__dt__"].nunique() < len(wdf)
        split_cat = cat_cols[0] if (dup_dt and cat_cols) else None

        groups: list[tuple[str, pd.DataFrame]] = []
        if split_cat:
            for gname, gdf in wdf.groupby(split_cat, dropna=True):
                gname_s = str(gname).strip()
                if not gname_s or _SUMMARY_SKIP_RE.match(gname_s):
                    continue
                if gdf["__dt__"].nunique() >= 3:
                    groups.append((gname_s, gdf.sort_values("__dt__")))
            groups.sort(key=lambda x: (-x[1]["__dt__"].nunique(), -float(x[1]["__total__"].abs().sum())))
            groups = groups[:2]
        else:
            groups = [("전체", wdf.sort_values("__dt__"))]

        for gname, gdf in groups:
            yr_agg = gdf.groupby("__dt__", as_index=False).agg(
                total=("__total__", "sum"),
                avg=("__mean__", "mean"),
                peak=("__peak_col__", "first"),
            ).sort_values("__dt__")
            if len(yr_agg) < 3:
                continue
            first_dt, last_dt = _fmt_pdt(yr_agg["__dt__"].iloc[0]), _fmt_pdt(yr_agg["__dt__"].iloc[-1])
            first_v, last_v = float(yr_agg["total"].iloc[0]), float(yr_agg["total"].iloc[-1])
            chg_pct = round((last_v - first_v) / max(abs(first_v), 1e-6) * 100.0, 1)
            max_row = yr_agg.loc[yr_agg["total"].idxmax()]
            max_dt, max_v = _fmt_pdt(max_row["__dt__"]), float(max_row["total"])
            label_prefix = f"'{gname}' " if split_cat else ""
            c_labels = [_fmt_pdt(x) for x in yr_agg["__dt__"].tail(12)]
            c_vals = [_safe_float(x) for x in yr_agg["total"].tail(12).tolist()]
            t_rows = [
                [
                    _fmt_pdt(r["__dt__"]),
                    _fmt(float(r["total"])),
                    _fmt(float(r["avg"])),
                    str(r["peak"]),
                ]
                for _, r in yr_agg.tail(10).iloc[::-1].iterrows()
            ]
            direction = "증가" if chg_pct >= 0 else "감소"
            candidates.append({
                "kind": "period_trend",
                "badge": "기간별 추이",
                "score": 91.0 if abs(chg_pct) >= 30 else 82.0,
                "headline": f"{label_prefix}연간 합계({period_span_lbl}): {first_dt}→{last_dt} {abs(chg_pct):.1f}% {direction} (최고 {max_dt} {_fmt(max_v)})",
                "detail": (
                    f"{period_span_lbl} 합산 기준 {label_prefix}수치는 {first_dt}년 {_fmt(first_v)}에서 "
                    f"{last_dt}년 {_fmt(last_v)}로 {chg_pct:+.1f}% 변동했으며, 최고치는 {max_dt}년({_fmt(max_v)})입니다."
                ),
                "facts": {
                    "series": gname,
                    "period_cols": period_span_lbl,
                    "start_period": first_dt,
                    "start_total": round(first_v, 2),
                    "end_period": last_dt,
                    "end_total": round(last_v, 2),
                    "change_pct": chg_pct,
                    "peak_period": max_dt,
                    "peak_total": round(max_v, 2),
                },
                "chart": ChartPayload(
                    type="line",
                    title=f"{label_prefix}연도별 합계 추이 ({period_span_lbl} 합산)",
                    labels=c_labels,
                    values=c_vals,
                    unit="",
                ),
                "table": ResultTable(
                    title=f"{label_prefix}연도별 합계 및 월평균 ({period_span_lbl})",
                    columns=[date_col, f"연간 합계({period_span_lbl})", "기간 평균", "최고 구간"],
                    rows=t_rows,
                ),
                "followup": f"{label_prefix}가장 높았던 {max_dt}년의 월별({period_span_lbl}) 세부 추이 보여줘",
            })
        return candidates

    if len(df) < 6:
        return candidates

    tmp = df[[date_col] + num_cols[:6]].copy()
    if pd.api.types.is_numeric_dtype(tmp[date_col]):
        tmp["__dt__"] = pd.to_numeric(tmp[date_col], errors="coerce")
        is_year_only = True
    else:
        parsed_dt = pd.to_datetime(tmp[date_col], errors="coerce")
        if parsed_dt.notna().sum() < 6:
            return candidates
        tmp["__dt__"] = parsed_dt
        is_year_only = False

    tmp = tmp.dropna(subset=["__dt__"]).sort_values("__dt__")
    if len(tmp) < 6:
        return candidates

    # Skip ungrouped time-series averaging when multiple distinct entities/units share the same date
    dup_ratio = 1.0 - (float(tmp["__dt__"].nunique()) / max(len(tmp), 1))
    if dup_ratio >= 0.25:
        return candidates

    def _fmt_dt(v: Any) -> str:
        if is_year_only:
            return str(int(v))
        return pd.Timestamp(v).strftime("%Y-%m-%d")

    # 3-A) Single-series extreme negative or z-score shock
    for col in num_cols[:4]:
        if _PERIOD_COL_RE.match(col.strip()):
            continue
        s = pd.to_numeric(tmp[col], errors="coerce")
        valid = tmp[s.notna()].copy()
        if len(valid) < 6:
            continue
        vals = pd.to_numeric(valid[col], errors="coerce")
        mean_v, std_v = float(vals.mean()), float(vals.std())
        if std_v < 1e-9:
            continue
        min_idx = vals.idxmin()
        max_idx = vals.idxmax()
        min_v, min_dt = float(vals.loc[min_idx]), _fmt_dt(valid.loc[min_idx, "__dt__"])
        max_v, max_dt = float(vals.loc[max_idx]), _fmt_dt(valid.loc[max_idx, "__dt__"])
        neg_cnt = int((vals < 0).sum())
        has_rare_neg = neg_cnt > 0 and neg_cnt <= max(5, int(len(vals) * 0.02))
        z_min = abs((min_v - mean_v) / std_v)
        z_max = abs((max_v - mean_v) / std_v)

        if has_rare_neg or max(z_min, z_max) >= 2.6:
            if is_year_only:
                agg = valid.groupby("__dt__")[col].mean().tail(12)
                c_labels = [str(int(x)) for x in agg.index]
            else:
                valid["__yr__"] = pd.to_datetime(valid["__dt__"]).dt.year
                agg = valid.groupby("__yr__")[col].mean().tail(12)
                c_labels = [f"{int(x)}년" for x in agg.index]
            c_vals = [_safe_float(x) for x in agg.tolist()]

            valid["__z__"] = ((vals - mean_v) / std_v).abs()
            top_ext = valid.sort_values("__z__", ascending=False).head(8)
            t_rows = [
                [_fmt_dt(r["__dt__"]), _fmt(float(r[col])), _fmt(mean_v), f"{(float(r[col]) - mean_v) / max(abs(mean_v), 1e-6) * 100:+.1f}%"]
                for _, r in top_ext.iterrows()
            ]
            headline = (
                f"'{col}'이 {min_dt}에 사상 최저 음수({_fmt(min_v)}) 기록 (전체 평균 {_fmt(mean_v)}, 최고 {max_dt} {_fmt(max_v)})"
                if has_rare_neg
                else f"'{col}' 변동 급변: 최고 {max_dt}({_fmt(max_v)}) · 최저 {min_dt}({_fmt(min_v)}), 평균 {_fmt(mean_v)}"
            )
            candidates.append({
                "kind": "ts_shock",
                "badge": "급변 시점",
                "score": 97.0 if has_rare_neg else 86.0,
                "headline": headline,
                "detail": (
                    f"{_fmt_dt(valid['__dt__'].iloc[0])}~{_fmt_dt(valid['__dt__'].iloc[-1])} 기간({len(valid):,}건) 중 "
                    f"'{col}'의 최저점은 {min_dt}({_fmt(min_v)}), 최고점은 {max_dt}({_fmt(max_v)})이며 "
                    + (f"0 이하 음수 기록이 {neg_cnt}건 포착되었습니다." if has_rare_neg else f"전체 평균({_fmt(mean_v)})에서 크게 벗어난 변동이 확인됩니다.")
                ),
                "facts": {
                    "column": col,
                    "min_date": min_dt,
                    "min_value": round(min_v, 2),
                    "max_date": max_dt,
                    "max_value": round(max_v, 2),
                    "mean_value": round(mean_v, 2),
                    "negative_count": neg_cnt,
                },
                "chart": ChartPayload(
                    type="line",
                    title=f"연도별 평균 {col} 추이",
                    labels=c_labels,
                    values=c_vals,
                    unit="",
                ),
                "table": ResultTable(
                    title=f"{col} 평균 대비 급변 시점 상위 8건",
                    columns=["일자", col, "전체 평균", "평균 대비 차이"],
                    rows=t_rows,
                ),
                "followup": f"{min_dt[:4]}년 전후 '{col}' 급변 구간의 월별 흐름 자세히 보여줘",
            })

    # 3-B) Two-series spread / maximum gap (e.g., Brent vs WTI; exclude sequential period columns)
    non_period_nums = [c for c in num_cols if not _PERIOD_COL_RE.match(c.strip())]
    if len(non_period_nums) >= 2:
        c1, c2 = non_period_nums[0], non_period_nums[1]
        pair = tmp[["__dt__", c1, c2]].copy()
        pair[c1] = pd.to_numeric(pair[c1], errors="coerce")
        pair[c2] = pd.to_numeric(pair[c2], errors="coerce")
        pair = pair.dropna()
        if len(pair) >= 6:
            m1, m2 = float(pair[c1].abs().median()), float(pair[c2].abs().median())
            if m1 > 0 and m2 > 0 and 0.2 <= (m1 / m2) <= 5.0:
                pair["__diff__"] = pair[c1] - pair[c2]
                pair["__abs_diff__"] = pair["__diff__"].abs()
                top_idx = pair["__abs_diff__"].idxmax()
                top_dt = _fmt_dt(pair.loc[top_idx, "__dt__"])
                top_v1 = float(pair.loc[top_idx, c1])
                top_v2 = float(pair.loc[top_idx, c2])
                top_diff = float(pair.loc[top_idx, "__diff__"])
                avg_diff = float(pair["__diff__"].mean())

                if not is_year_only:
                    pair["__yr__"] = pd.to_datetime(pair["__dt__"]).dt.year
                    yr_sp = pair.groupby("__yr__")["__diff__"].mean().tail(10)
                    sp_labels = [f"{int(x)}년" for x in yr_sp.index]
                    sp_vals = [round(float(x), 2) for x in yr_sp.tolist()]
                else:
                    yr_sp = pair.groupby("__dt__")["__diff__"].mean().tail(10)
                    sp_labels = [str(int(x)) for x in yr_sp.index]
                    sp_vals = [round(float(x), 2) for x in yr_sp.tolist()]

                top_rows = [
                    [_fmt_dt(r["__dt__"]), _fmt(float(r[c1])), _fmt(float(r[c2])), _fmt(float(r["__diff__"]))]
                    for _, r in pair.sort_values("__abs_diff__", ascending=False).head(8).iterrows()
                ]
                candidates.append({
                    "kind": "series_spread",
                    "badge": "두 지표 격차",
                    "score": 95.0,
                    "headline": f"'{c1}'와 '{c2}' 최대 격차는 {top_dt}에 {_fmt(abs(top_diff))} ({_fmt(top_v1)} vs {_fmt(top_v2)})",
                    "detail": (
                        f"전체 기간 평균 차이는 {_fmt(avg_diff)}이나, {top_dt}에 '{c1}' {_fmt(top_v1)}와 '{c2}' {_fmt(top_v2)}로 "
                        f"격차가 {_fmt(abs(top_diff))}까지 벌어졌습니다."
                    ),
                    "facts": {
                        "col1": c1,
                        "col2": c2,
                        "max_gap_date": top_dt,
                        "col1_at_max": round(top_v1, 2),
                        "col2_at_max": round(top_v2, 2),
                        "max_gap": round(abs(top_diff), 2),
                        "avg_diff": round(avg_diff, 2),
                    },
                    "chart": ChartPayload(
                        type="bar",
                        title=f"연도별 평균 차이 ({c1} - {c2})",
                        labels=sp_labels,
                        values=sp_vals,
                        unit="",
                    ),
                    "table": ResultTable(
                        title=f"{c1} vs {c2} 격차 최대 시점 상위 8건",
                        columns=["일자", c1, c2, f"차이 ({c1}-{c2})"],
                        rows=top_rows,
                    ),
                    "followup": f"연도별로 '{c1}'와 '{c2}' 평균과 격차 추이 비교해줘",
                })
    return candidates


def _detect_pareto_concentration(
    df: pd.DataFrame,
    cat_cols: list[str],
    num_cols: list[str],
) -> list[dict[str, Any]]:
    """Detector 4: Top-20% / Top-3 Pareto concentration risk."""
    candidates: list[dict[str, Any]] = []
    if not cat_cols or not num_cols:
        return candidates

    cat = cat_cols[0]
    for col in num_cols[:3]:
        s = pd.to_numeric(df[col], errors="coerce")
        if (s.dropna() < 0).any():
            continue
        grp = df.groupby(cat, dropna=True)[col].sum(numeric_only=True)
        grp = grp[~grp.index.astype(str).str.strip().str.match(_SUMMARY_SKIP_RE)]
        grp = grp[grp > 0].sort_values(ascending=False)
        if len(grp) < 5:
            continue
        total = float(grp.sum())
        if total <= 0:
            continue
        k = max(1, min(3, int(math.ceil(len(grp) * 0.2))))
        top_k = grp.head(k)
        share_pct = round(float(top_k.sum()) / total * 100.0, 1)
        if share_pct < 42.0:
            continue
        top_names = ", ".join(f"{str(nm)}({round(float(v)/total*100,1)}%)" for nm, v in top_k.items())
        show = grp.head(8)
        t_rows = [
            [str(nm), _fmt(float(v)), f"{float(v)/total*100:.1f}%"]
            for nm, v in grp.head(10).items()
        ]
        candidates.append({
            "kind": "pareto",
            "badge": "상위 편중도",
            "score": 80.0 + min(10.0, (share_pct - 40.0) * 0.25),
            "headline": f"{cat} 상위 {k}개 항목이 전체 '{col}'의 {share_pct}% 차지",
            "detail": f"전체 {len(grp)}개 {cat} 중 상위 {k}개({top_names})에 '{col}' 총합({_fmt(total)})의 {share_pct}%가 집중되어 있습니다.",
            "facts": {
                "category": cat,
                "metric": col,
                "total_groups": int(len(grp)),
                "top_k": k,
                "top_k_share_pct": share_pct,
                "top_items": [{"name": str(nm), "value": round(float(v), 2), "share_pct": round(float(v)/total*100, 1)} for nm, v in top_k.items()],
            },
            "chart": ChartPayload(
                type="bar",
                title=f"{cat}별 {col} 상위 8개",
                labels=[str(x)[:18] for x in show.index],
                values=[_safe_float(x) for x in show.tolist()],
                unit="",
            ),
            "table": ResultTable(
                title=f"{cat}별 {col} 비중 상위 10개",
                columns=[cat, col, "비중(%)"],
                rows=t_rows,
            ),
            "followup": f"{cat}별 {col} 하위 5개 항목도 같이 비교해줘",
        })
        break
    return candidates


def _detect_multivariate_outliers(
    df: pd.DataFrame,
    label_col: str | None,
    num_cols: list[str],
) -> list[dict[str, Any]]:
    """Detector 5: Concrete entity rows furthest from dataset averages."""
    candidates: list[dict[str, Any]] = []
    if not num_cols or len(df) < 5:
        return candidates

    use_cols = num_cols[:12]
    num_df = df[use_cols].apply(pd.to_numeric, errors="coerce")
    means = num_df.mean()
    stds = num_df.std().replace(0, np.nan)
    z_df = ((num_df - means) / stds).abs()
    row_max_z = z_df.max(axis=1).dropna()
    if len(row_max_z) == 0 or float(row_max_z.max()) < 2.2:
        return candidates

    top_idx = row_max_z.sort_values(ascending=False).head(8).index
    labels: list[str] = []
    values: list[float] = []
    rows: list[list[Any]] = []
    top_facts: list[dict[str, Any]] = []

    for r_i in top_idx:
        entity = str(df.loc[r_i, label_col])[:22] if (label_col and label_col in df.columns and pd.notna(df.loc[r_i, label_col])) else f"행 {int(r_i)+1}"
        best_c = str(z_df.loc[r_i].idxmax())
        val = float(num_df.loc[r_i, best_c])
        avg = float(means[best_c])
        dev_pct = round((val - avg) / max(abs(avg), 1e-6) * 100.0, 1)
        labels.append(f"{entity[:12]}({best_c[:8]})")
        values.append(dev_pct)
        rows.append([entity, best_c, _fmt(val), _fmt(avg), f"{dev_pct:+.1f}%"])
        top_facts.append({"entity": entity, "column": best_c, "value": round(val, 2), "avg": round(avg, 2), "dev_pct": dev_pct})

    first = top_facts[0]
    candidates.append({
        "kind": "outliers",
        "badge": "평균 대비 특이 항목",
        "score": 76.0,
        "headline": f"'{first['entity']}'의 '{first['column']}'이 평균 대비 {first['dev_pct']:+.1f}% 이탈 ({_fmt(first['value'])})",
        "detail": f"전체 {len(df):,}행 기준 '{first['entity']}'의 '{first['column']}' 값({_fmt(first['value'])})이 전체 평균({_fmt(first['avg'])})과 가장 크게 차이 납니다.",
        "facts": {"top_outliers": top_facts[:5]},
        "chart": ChartPayload(
            type="bar",
            title="전체 평균 대비 차이가 가장 큰 항목 (%)",
            labels=labels,
            values=values,
            unit="%",
        ),
        "table": ResultTable(
            title="전체 평균 대비 차이가 큰 항목 상위 8건",
            columns=["항목명", "해당 지표", "실제 값", "전체 평균", "평균 대비 차이"],
            rows=rows,
        ),
        "followup": f"'{first['column']}' 값이 평균에서 크게 벗어난 상위 10개 항목 상세 내역 보여줘",
    })
    return candidates


def _collect_candidates_for_df(df: pd.DataFrame) -> tuple[list[dict[str, Any]], dict[str, Any]]:
    df_clean = df.reset_index(drop=True)
    date_col, cat_cols, num_cols, label_col = _classify_columns(df_clean)
    raw_candidates: list[dict[str, Any]] = []
    raw_candidates.extend(_detect_ratio_rank_gaps(df_clean, cat_cols, num_cols))
    raw_candidates.extend(_detect_threshold_splits(df_clean, num_cols))
    raw_candidates.extend(_detect_timeseries_shocks(df_clean, date_col, num_cols, cat_cols))
    raw_candidates.extend(_detect_pareto_concentration(df_clean, cat_cols, num_cols))
    raw_candidates.extend(_detect_multivariate_outliers(df_clean, label_col, num_cols))
    meta = {
        "rows": int(len(df_clean)),
        "cols": int(len(df_clean.columns)),
        "date_col": date_col,
        "cat_cols": cat_cols,
        "num_cols": num_cols[:10],
    }
    return raw_candidates, meta


def _curate_and_build_result(
    candidates: list[dict[str, Any]],
    meta: dict[str, Any],
    plan: AnalysisPlan,
    rows_used: int,
    cols_total: int,
    curate_fn: Callable[[list[dict[str, Any]], dict[str, Any]], tuple[AutoInsightCuration | None, bool]] | None = None,
) -> AnalysisResult:
    curation: AutoInsightCuration | None = None
    used_llm = False
    if curate_fn is not None:
        llm_input = [
            {
                "id": c["id"],
                "badge": c["badge"],
                "headline": c["headline"],
                "detail": c["detail"],
                "facts": c["facts"],
                "default_followup": c["followup"],
            }
            for c in candidates
        ]
        curation, used_llm = curate_fn(llm_input, meta)

    cand_by_id = {c["id"]: c for c in candidates}
    if curation and curation.insights:
        primary = cand_by_id.get(curation.primary_candidate_id) or candidates[0]
        insights = curation.insights[:4]
        summary = curation.executive_summary.strip()
        followups = [q.strip() for q in curation.suggested_followups if q and q.strip()][:3]
        main_title = curation.title.strip() or primary["chart"].title
    else:
        primary = candidates[0]
        insights = [
            InsightItem(badge=c["badge"], headline=c["headline"], detail=c["detail"])
            for c in candidates[:4]
        ]
        summary = " ".join(c["headline"] + "." for c in candidates[:3])
        followups = []
        for c in candidates:
            if c["followup"] not in followups:
                followups.append(c["followup"])
            if len(followups) >= 3:
                break
        main_title = primary["chart"].title

    main_chart = primary["chart"].model_copy(update={"title": main_title[:80]})
    extra_charts: list[ChartPayload] = []
    tables: list[ResultTable] = [primary["table"]]
    used_kinds = {primary["kind"]}

    for c in candidates:
        if c["id"] == primary["id"]:
            continue
        if len(extra_charts) < 2 and c["kind"] not in used_kinds:
            extra_charts.append(c["chart"])
            used_kinds.add(c["kind"])
        if len(tables) < 3:
            tables.append(c["table"])

    return AnalysisResult(
        status="ok",
        executed_plan=plan,
        selected_model="자동 핵심 분석 엔진",
        selected_model_reason="비율·순위 역전, 기준선 급변, 시계열 이상, 상위 편중도, 평균 이탈 항목을 자동 점검해 핵심 발견을 선별했습니다.",
        metrics={
            "rows_used": int(rows_used),
            "cols_total": int(cols_total),
            "insights_found": len(insights),
            "detectors_hit": len({c["kind"] for c in candidates}),
        },
        chart=main_chart,
        extra_charts=extra_charts,
        tables=tables,
        insights=insights,
        suggested_followups=followups,
        report_summary=summary,
        used_llm=used_llm,
    )


def run_auto_discovery_analysis(
    df: pd.DataFrame,
    plan: AnalysisPlan,
    curate_fn: Callable[[list[dict[str, Any]], dict[str, Any]], tuple[AutoInsightCuration | None, bool]] | None = None,
) -> AnalysisResult:
    """Run all 5 deterministic Python detectors and optionally curate top 3-5 insights with lightweight LLM."""
    raw_candidates, meta = _collect_candidates_for_df(df)

    raw_candidates.sort(key=lambda x: -float(x.get("score", 0.0)))
    candidates: list[dict[str, Any]] = []
    kind_counts: dict[str, int] = {}
    for c in raw_candidates:
        k = c["kind"]
        if kind_counts.get(k, 0) >= 2:
            continue
        kind_counts[k] = kind_counts.get(k, 0) + 1
        c["id"] = f"C{len(candidates) + 1}"
        candidates.append(c)
        if len(candidates) >= 10:
            break

    if not candidates:
        first_col = str(df.columns[0]) if len(df.columns) else "항목"
        vc = df[first_col].astype(str).value_counts().head(8) if len(df.columns) else pd.Series(dtype=int)
        top_label = str(vc.index[0]) if len(vc) else "-"
        top_cnt = int(vc.iloc[0]) if len(vc) else 0
        chart = ChartPayload(
            type="bar",
            title=f"{first_col}별 항목 분포",
            labels=[str(x)[:18] for x in vc.index] or ["데이터 없음"],
            values=[float(v) for v in vc.tolist()] or [0.0],
            unit="건",
        )
        tbl = ResultTable(
            title=f"{first_col}별 빈도 요약",
            columns=[first_col, "건수", "비중(%)"],
            rows=[[str(k), f"{int(v):,}건", f"{int(v)/max(len(df),1)*100:.1f}%"] for k, v in vc.items()],
        )
        return AnalysisResult(
            status="ok",
            executed_plan=plan,
            selected_model="자동 핵심 분석 엔진",
            selected_model_reason="표의 주요 항목 분포와 구성을 자동으로 정리했습니다.",
            metrics={"rows_used": int(len(df)), "cols_total": int(len(df.columns)), "candidates_found": 0},
            chart=chart,
            tables=[tbl],
            insights=[InsightItem(badge="구성 요약", headline=f"전체 {len(df):,}행 · {len(df.columns)}열 데이터 구성", detail=f"'{first_col}' 기준 상위 항목은 '{top_label}'({top_cnt}건)입니다.")],
            suggested_followups=[f"{first_col}별로 주요 항목을 정리해줘"],
            report_summary=f"전체 {len(df):,}행 · {len(df.columns)}열 데이터를 점검한 결과, '{first_col}' 기준 '{top_label}'({top_cnt}건)이 가장 큰 비중을 차지합니다.",
            used_llm=False,
        )

    return _curate_and_build_result(
        candidates=candidates,
        meta=meta,
        plan=plan,
        rows_used=len(df),
        cols_total=len(df.columns),
        curate_fn=curate_fn,
    )


def run_multi_auto_discovery_analysis(
    tables: list[tuple[str, pd.DataFrame]],
    plan: AnalysisPlan,
    curate_fn: Callable[[list[dict[str, Any]], dict[str, Any]], tuple[AutoInsightCuration | None, bool]] | None = None,
) -> AnalysisResult | None:
    """Run auto-discovery across multiple separate (unmerged) tables and combine top findings."""
    combined_raw: list[dict[str, Any]] = []
    file_metas: list[dict[str, Any]] = []
    total_rows = 0
    total_cols = 0

    for fname, df in tables[:5]:
        short_fn = re.sub(r"\.(csv|xlsx|xls)$", "", str(fname), flags=re.I)
        fn_tag = (short_fn[:18] + "…") if len(short_fn) > 19 else short_fn
        total_rows += len(df)
        total_cols += len(df.columns)
        raw_c, meta = _collect_candidates_for_df(df)
        meta["filename"] = short_fn
        file_metas.append(meta)
        raw_c.sort(key=lambda x: -float(x.get("score", 0.0)))
        for c in raw_c[:4]:
            c["headline"] = f"{c['headline']} ({fn_tag})"
            c["chart"] = c["chart"].model_copy(update={"title": f"{c['chart'].title} · {fn_tag}"[:90]})
            c["table"] = c["table"].model_copy(update={"title": f"{c['table'].title} · {fn_tag}"[:90]})
            c["facts"] = {"source_file": short_fn, **c["facts"]}
            c["kind"] = f"{short_fn}:{c['kind']}"
            combined_raw.append(c)

    if not combined_raw:
        return None

    combined_raw.sort(key=lambda x: -float(x.get("score", 0.0)))
    candidates: list[dict[str, Any]] = []
    for c in combined_raw[:10]:
        c["id"] = f"C{len(candidates) + 1}"
        candidates.append(c)

    return _curate_and_build_result(
        candidates=candidates,
        meta={"mode": "multi_separate", "files": file_metas},
        plan=plan,
        rows_used=total_rows,
        cols_total=total_cols,
        curate_fn=curate_fn,
    )
