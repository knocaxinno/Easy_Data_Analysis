from __future__ import annotations

import io
import re
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

from backend.ml_engine import _clean_public_table, _decode_bytes, load_dataframe
from backend.schemas import AnalysisPlan, AnalysisResult, ChartPayload, ResultTable

# Same-dimension explicit unit families: (regex_pattern, dimension, scale_to_base, canonical_label)
_UNIT_RULES: list[tuple[re.Pattern[str], str, float, str]] = [
    # Korean Won (krw)
    (re.compile(r"조\s*원", re.I), "krw", 1e12, "조원"),
    (re.compile(r"억\s*원|억원", re.I), "krw", 1e8, "억원"),
    (re.compile(r"천만\s*원", re.I), "krw", 1e7, "천만원"),
    (re.compile(r"백만\s*원", re.I), "krw", 1e6, "백만원"),
    (re.compile(r"십만\s*원", re.I), "krw", 1e5, "십만원"),
    (re.compile(r"만\s*원", re.I), "krw", 1e4, "만원"),
    (re.compile(r"천\s*원", re.I), "krw", 1e3, "천원"),
    (re.compile(r"(?<![가-힣])원(?![가-힣])|krw", re.I), "krw", 1.0, "원"),
    # Barrels (bbl)
    (re.compile(r"백만\s*배럴|mmbbl", re.I), "bbl", 1e6, "백만배럴"),
    (re.compile(r"만\s*배럴", re.I), "bbl", 1e4, "만배럴"),
    (re.compile(r"천\s*배럴|kbbl", re.I), "bbl", 1e3, "천배럴"),
    (re.compile(r"배럴|bbl", re.I), "bbl", 1.0, "배럴"),
    # Weight (ton)
    (re.compile(r"백만\s*톤", re.I), "ton", 1e6, "백만톤"),
    (re.compile(r"만\s*톤", re.I), "ton", 1e4, "만톤"),
    (re.compile(r"천\s*톤|kton|kt\b", re.I), "ton", 1e3, "천톤"),
    (re.compile(r"(?<![가-힣])톤(?![가-힣])|m/t|metric\s*ton", re.I), "ton", 1.0, "톤"),
    (re.compile(r"\bkg\b|킬로그램", re.I), "ton", 1e-3, "kg"),
    # Electricity (kwh)
    (re.compile(r"\bgwh\b", re.I), "kwh", 1e6, "GWh"),
    (re.compile(r"\bmwh\b", re.I), "kwh", 1e3, "MWh"),
    (re.compile(r"\bkwh\b", re.I), "kwh", 1.0, "kWh"),
    # Liters (liter)
    (re.compile(r"백만\s*리터", re.I), "liter", 1e6, "백만리터"),
    (re.compile(r"천\s*리터|킬로리터|\bkl\b", re.I), "liter", 1e3, "kL"),
    (re.compile(r"리터|\bl\b", re.I), "liter", 1.0, "L"),
    # People (person)
    (re.compile(r"만\s*명", re.I), "person", 1e4, "만명"),
    (re.compile(r"천\s*명", re.I), "person", 1e3, "천명"),
    (re.compile(r"(?<![가-힣])명(?![가-힣])", re.I), "person", 1.0, "명"),
    # Counts (count)
    (re.compile(r"만\s*건", re.I), "count", 1e4, "만건"),
    (re.compile(r"천\s*건", re.I), "count", 1e3, "천건"),
    (re.compile(r"(?<![가-힣])건(?![가-힣])", re.I), "count", 1.0, "건"),
]

_REGION_NORM: dict[str, str] = {
    "서울특별시": "서울", "서울시": "서울",
    "부산광역시": "부산", "부산시": "부산",
    "대구광역시": "대구", "대구시": "대구",
    "인천광역시": "인천", "인천시": "인천",
    "광주광역시": "광주", "광주시": "광주",
    "대전광역시": "대전", "대전시": "대전",
    "울산광역시": "울산", "울산시": "울산",
    "세종특별자치시": "세종", "세종시": "세종",
    "경기도": "경기",
    "강원특별자치도": "강원", "강원도": "강원",
    "충청북도": "충북",
    "충청남도": "충남",
    "전북특별자치도": "전북", "전라북도": "전북",
    "전라남도": "전남",
    "경상북도": "경북",
    "경상남도": "경남",
    "제주특별자치도": "제주", "제주도": "제주",
}

_MEAN_COL_RE = re.compile(r"평균|비율|비중|율$|률$|%|가격|단가|온도|압력|점수|지수|rate|avg|mean|ratio|price", re.I)
_ID_COL_RE = re.compile(r"^(id|no|번호|순번|연번|일련번호|index)$", re.I)


def _match_unit(text: str) -> tuple[str, float, str] | None:
    s = str(text or "").strip()
    if not s:
        return None
    for pat, dim, scale, label in _UNIT_RULES:
        if pat.search(s):
            return (dim, scale, label)
    return None


def _extract_unit_from_col(col_name: str, table_unit: tuple[str, float, str] | None = None) -> tuple[str, float, str] | None:
    s = str(col_name or "")
    # Prefer explicit parenthesized/bracketed unit in column name
    for m in re.finditer(r"[\(\[]([^)\]]+)[\)\]]", s):
        u = _match_unit(m.group(1))
        if u:
            return u
    # Also check suffix unit (e.g. "매출액_천원")
    u = _match_unit(s)
    if u:
        return u
    return table_unit


def _strip_unit_parens(col_name: str) -> str:
    s = re.sub(r"\s*[\(\[][^)\]]*[\)\]]", "", str(col_name or "")).strip()
    return s or str(col_name or "").strip()


def _norm_col_base(col_name: str) -> str:
    base = _strip_unit_parens(col_name)
    return re.sub(r"[\s_\-./·,:;]+", "", base).lower()


def _replace_col_unit(col_name: str, new_unit_label: str) -> str:
    base = _strip_unit_parens(col_name)
    return f"{base}({new_unit_label})"


def _peek_table_unit_hint(filename: str, raw: bytes) -> tuple[str, float, str] | None:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    try:
        snippet = ""
        if ext in ("csv", "tsv", "txt"):
            snippet = "\n".join(_decode_bytes(raw[:4096]).splitlines()[:4])
        elif ext in ("xlsx", "xls"):
            raw_df = pd.read_excel(io.BytesIO(raw), nrows=4, header=None)
            vals = [str(v) for v in raw_df.values.ravel() if pd.notna(v)]
            snippet = " ".join(vals[:40])
        m = re.search(r"단위\s*[:：]\s*([^\)\],;\n]{1,18})", snippet)
        if m:
            return _match_unit(m.group(1))
    except Exception:
        return None
    return None


def norm_key_value(val: Any) -> str:
    if val is None:
        return ""
    try:
        if pd.isna(val):
            return ""
    except Exception:
        pass
    s = re.sub(r"\s+", "", str(val).strip())
    if not s or s.lower() in ("nan", "none", "null", "-"):
        return ""
    # Strip float '.0' suffix on integer years/codes (e.g. '2025.0' -> '2025')
    if re.fullmatch(r"\d+\.0+", s):
        s = s.split(".", 1)[0]
    # Strip trailing '년' on 4-digit years ('2025년' -> '2025')
    m_yr = re.fullmatch(r"((?:19|20)\d{2})년", s)
    if m_yr:
        s = m_yr.group(1)
    # Standardize Korean administrative region names
    if s in _REGION_NORM:
        return _REGION_NORM[s]
    return s.lower()


def _is_candidate_key_col(df: pd.DataFrame, col: str) -> bool:
    if _ID_COL_RE.match(str(col).strip()):
        return False
    s = df[col].dropna()
    if len(s) < 2:
        return False
    # Exclude pure continuous decimal float columns
    if pd.api.types.is_float_dtype(df[col]):
        frac = (s % 1 != 0).mean()
        if frac > 0.05:
            return False
    # If integer column, only allow if it looks like years (1900~2100) or small discrete codes
    if pd.api.types.is_numeric_dtype(df[col]):
        num = pd.to_numeric(s, errors="coerce").dropna()
        if len(num) == 0:
            return False
        is_year = ((num >= 1900) & (num <= 2100)).mean() >= 0.85
        is_small_code = num.nunique() <= 50 and num.max() <= 999999
        if not (is_year or is_small_code):
            return False
    normed = [norm_key_value(v) for v in s.head(300)]
    uniq = {x for x in normed if x}
    if len(uniq) < 2:
        return False
    # Avoid free-form long text columns as join keys
    avg_len = sum(len(x) for x in uniq) / len(uniq)
    if avg_len > 24:
        return False
    return True


def _short_stem(filename: str) -> str:
    stem = Path(filename).stem
    stem = re.sub(r"\s+", "_", stem).strip("_")
    return stem[:14] or "파일"


def _preaggregate_by_key(df: pd.DataFrame, key_col: str) -> tuple[pd.DataFrame, bool]:
    """Ensure unique normalized key per row before horizontal join to prevent 1:N inflation."""
    tmp = df.copy()
    tmp["__nk__"] = tmp[key_col].map(norm_key_value)
    tmp = tmp[tmp["__nk__"] != ""].reset_index(drop=True)
    if tmp["__nk__"].nunique() == len(tmp):
        return tmp, False
    agg_dict: dict[str, Any] = {}
    for c in df.columns:
        if c == key_col:
            agg_dict[c] = "first"
        elif pd.api.types.is_numeric_dtype(tmp[c]):
            agg_dict[c] = "mean" if _MEAN_COL_RE.search(str(c)) else "sum"
        else:
            agg_dict[c] = lambda x: next((v for v in x if pd.notna(v) and str(v).strip()), "")
    grouped = tmp.groupby("__nk__", sort=False, as_index=False).agg(agg_dict)
    return grouped, True


def _unify_units_across_dfs(
    entries: list[dict[str, Any]],
) -> list[str]:
    """Automatically convert explicit same-dimension metric units across tables to a common scale."""
    notes: list[str] = []
    # Group numeric columns by detected unit dimension
    by_dim: dict[str, list[tuple[int, str, float, str]]] = {}
    for idx, ent in enumerate(entries):
        df = ent["df"]
        t_unit = ent["unit_hint"]
        for c in df.columns:
            if not pd.api.types.is_numeric_dtype(df[c]):
                continue
            if re.match(r"^(연도|년도|년|year|id|번호|순번)$", str(c).strip(), re.I):
                continue
            u = _extract_unit_from_col(str(c), t_unit)
            if u:
                dim, scale, label = u
                by_dim.setdefault(dim, []).append((idx, str(c), scale, label))

    for dim, col_refs in by_dim.items():
        scales = {ref[2] for ref in col_refs}
        if len(scales) <= 1:
            continue
        # Pick the largest scale (most readable for reports, e.g. 천원 -> 백만원)
        target_scale, target_label = max(((r[2], r[3]) for r in col_refs), key=lambda x: x[0])
        converted_labels: set[str] = set()
        for idx, col_name, scale, label in col_refs:
            if abs(scale - target_scale) < 1e-12:
                continue
            df = entries[idx]["df"]
            factor = scale / target_scale
            df[col_name] = (pd.to_numeric(df[col_name], errors="coerce") * factor).round(4)
            new_name = _replace_col_unit(col_name, target_label)
            if new_name != col_name and new_name not in df.columns:
                df.rename(columns={col_name: new_name}, inplace=True)
            converted_labels.add(label)
        if converted_labels:
            src_str = "·".join(sorted(converted_labels))
            notes.append(f"단위 통일({src_str}→{target_label})")
    return notes


def _df_to_csv_text(df: pd.DataFrame, max_rows: int = 15000) -> str:
    return df.head(max_rows).to_csv(index=False)


def _df_sample_rows(df: pd.DataFrame, limit: int = 3) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    cols = list(df.columns[:25])
    for _, row in df.head(limit).iterrows():
        out.append({str(c): ("" if pd.isna(row[c]) else str(row[c])[:60]) for c in cols})
    return out


def prepare_multi_tables(items: list[tuple[str, bytes]]) -> dict[str, Any]:
    """Zero-click auto-preprocessing: header clean, unit unification, value-overlap join or safe split."""
    if not items:
        raise ValueError("분석할 표 파일이 없습니다.")

    entries: list[dict[str, Any]] = []
    skipped: list[dict[str, Any]] = []

    for fname, raw in items[:10]:
        unit_hint = _peek_table_unit_hint(fname, raw)
        try:
            df = load_dataframe(fname, raw)
            if df.empty or len(df.columns) == 0:
                skipped.append({"name": fname, "included": False, "note": "빈 표"})
                continue
            entries.append({"filename": fname, "df": df, "unit_hint": unit_hint, "size": len(raw)})
        except Exception as exc:
            skipped.append({"name": fname, "included": False, "note": f"읽기 실패({type(exc).__name__})"})

    if not entries:
        raise ValueError("유효한 표 데이터를 읽지 못했습니다.")

    # Single table fast path
    if len(entries) == 1:
        ent = entries[0]
        df = ent["df"]
        summary_parts = [f"자동 정리 완료 ({len(df):,}행 · {len(df.columns)}열)"]
        if ent["unit_hint"]:
            summary_parts.append(f"단위 감지({ent['unit_hint'][2]})")
        return {
            "mode": "single",
            "filename": ent["filename"],
            "summary_line": " · ".join(summary_parts),
            "actions": summary_parts,
            "merged_csv": _df_to_csv_text(df),
            "rows": int(len(df)),
            "cols": int(len(df.columns)),
            "columns": [str(c) for c in df.columns],
            "tables": [],
            "source_files": [
                {"name": ent["filename"], "rows": int(len(df)), "cols": int(len(df.columns)), "included": True, "note": "정리 완료"}
            ] + skipped,
        }

    actions: list[str] = []
    # Step 1: Unify explicit metric units across all tables first
    unit_notes = _unify_units_across_dfs(entries)
    actions.extend(unit_notes)

    # Step 2: Check semantic vertical stack (normalized column names >= 60% overlap)
    base_df = entries[0]["df"]
    base_norms = {_norm_col_base(c): str(c) for c in base_df.columns}
    can_vertical = True
    for ent in entries[1:]:
        norms = [_norm_col_base(c) for c in ent["df"].columns]
        hit = sum(1 for n in norms if n in base_norms)
        min_need = max(2, int(np.ceil(max(len(base_df.columns), len(norms)) * 0.6)))
        if not (hit >= min_need or (len(base_df.columns) == 1 and hit == 1)):
            can_vertical = False
            break

    if can_vertical:
        # Align column names semantically before concat
        aligned_dfs: list[pd.DataFrame] = []
        for ent in entries:
            d = ent["df"].copy()
            rename_map: dict[str, str] = {}
            for c in d.columns:
                nb = _norm_col_base(c)
                if nb in base_norms and base_norms[nb] != c and base_norms[nb] not in d.columns:
                    rename_map[c] = base_norms[nb]
            if rename_map:
                d.rename(columns=rename_map, inplace=True)
            aligned_dfs.append(d)
        merged = pd.concat(aligned_dfs, ignore_index=True, sort=False).head(15000)
        summary_parts = [f"{len(entries)}개 파일 세로 자동 통합 ({len(merged):,}행 · {len(merged.columns)}열)"]
        summary_parts.extend(unit_notes)
        return {
            "mode": "vertical",
            "filename": f"{_short_stem(entries[0]['filename'])} 외 {len(entries)-1}건 통합.csv",
            "summary_line": " · ".join(summary_parts),
            "actions": summary_parts,
            "merged_csv": _df_to_csv_text(merged),
            "rows": int(len(merged)),
            "cols": int(len(merged.columns)),
            "columns": [str(c) for c in merged.columns],
            "tables": [],
            "source_files": [
                {"name": e["filename"], "rows": int(len(e["df"])), "cols": int(len(e["df"].columns)), "included": True, "note": "세로 통합"}
                for e in entries
            ] + skipped,
        }

    # Step 3: Value-overlap auto key matching (works even when column names differ, e.g. 시도명 <-> 지역)
    base_keys = [c for c in base_df.columns if _is_candidate_key_col(base_df, str(c))]
    base_val_sets = {
        str(c): {norm_key_value(v) for v in base_df[c].dropna().head(500)} - {""}
        for c in base_keys
    }

    matches: list[tuple[str, str, int, float]] = []  # (base_col, other_col, overlap_cnt, ratio)
    for ent in entries[1:]:
        odf = ent["df"]
        o_keys = [c for c in odf.columns if _is_candidate_key_col(odf, str(c))]
        best: tuple[float, str, str, int, float] | None = None
        for bc, bset in base_val_sets.items():
            if len(bset) < 2:
                continue
            bnorm = _norm_col_base(bc)
            for oc in o_keys:
                oset = {norm_key_value(v) for v in odf[oc].dropna().head(500)} - {""}
                if len(oset) < 2:
                    continue
                inter = len(bset & oset)
                if inter < 2:
                    continue
                ratio = inter / max(1, min(len(bset), len(oset)))
                if ratio < 0.25:
                    continue
                name_bonus = 0.12 if _norm_col_base(oc) == bnorm else 0.0
                score = ratio + min(0.2, inter / 100.0) + name_bonus
                if best is None or score > best[0]:
                    best = (score, bc, str(oc), inter, ratio)
        if best is not None:
            matches.append((best[1], best[2], best[3], best[4]))
        else:
            matches = []
            break

    if matches:
        # All tables share a valid value-matched key with base table
        base_key_col = matches[0][0]
        # Verify consistent base key; if different tables matched different base cols, still join sequentially
        cur_df, preagg0 = _preaggregate_by_key(base_df, base_key_col)
        join_notes: list[str] = []
        if preagg0:
            actions.append(f"'{entries[0]['filename']}' 중복 기준값 자동 선집계")

        total_matched = 0
        for idx, ent in enumerate(entries[1:]):
            bc, oc, overlap_cnt, ratio = matches[idx]
            if bc != base_key_col and bc in cur_df.columns:
                cur_df["__nk__"] = cur_df[bc].map(norm_key_value)
            right_df, preagg_r = _preaggregate_by_key(ent["df"], oc)
            if preagg_r:
                actions.append(f"'{ent['filename']}' 중복 기준값 자동 선집계")

            # Rename colliding columns with short file stem
            stem = _short_stem(ent["filename"])
            right_cols_drop = [oc] if oc != "__nk__" else []
            right_clean = right_df.drop(columns=right_cols_drop, errors="ignore")
            existing = set(cur_df.columns)
            ren: dict[str, str] = {}
            for rc in right_clean.columns:
                if rc == "__nk__":
                    continue
                if rc in existing:
                    ren[rc] = f"{rc}({stem})"
            if ren:
                right_clean = right_clean.rename(columns=ren)

            how_mode = "inner" if ratio >= 0.5 else "outer"
            cur_df = pd.merge(cur_df, right_clean, on="__nk__", how=how_mode)
            total_matched = overlap_cnt
            if bc == oc:
                join_notes.append(f"'{bc}' 기준 {overlap_cnt}건 자동 연결")
            else:
                join_notes.append(f"'{bc}'↔'{oc}' {overlap_cnt}건 자동 연결")

        cur_df = cur_df.drop(columns=["__nk__"], errors="ignore").head(15000)
        summary_parts = [f"{len(entries)}개 파일 자동 통합"] + join_notes + unit_notes
        return {
            "mode": "joined",
            "filename": f"{_short_stem(entries[0]['filename'])} 외 {len(entries)-1}건 통합.csv",
            "summary_line": " · ".join(summary_parts),
            "actions": summary_parts + actions,
            "merged_csv": _df_to_csv_text(cur_df),
            "rows": int(len(cur_df)),
            "cols": int(len(cur_df.columns)),
            "columns": [str(c) for c in cur_df.columns],
            "tables": [],
            "source_files": [
                {"name": e["filename"], "rows": int(len(e["df"])), "cols": int(len(e["df"].columns)), "included": True, "note": "기준 열 자동 연결"}
                for e in entries
            ] + skipped,
        }

    # Step 4: Genuinely unrelated tables (0 common value overlap) — keep ALL files separately!
    sep_tables: list[dict[str, Any]] = []
    for ent in entries[:5]:
        df = ent["df"]
        sep_tables.append({
            "filename": ent["filename"],
            "rows": int(len(df)),
            "cols": int(len(df.columns)),
            "columns": [str(c) for c in df.columns[:250]],
            "sample_rows": _df_sample_rows(df, limit=2),
            "csv_text": _df_to_csv_text(df, max_rows=10000),
        })
    summary_parts = [f"공통 연결 기준이 없어 {len(sep_tables)}개 파일을 각각 나누어 분석합니다"]
    summary_parts.extend(unit_notes)
    return {
        "mode": "separate",
        "filename": f"{_short_stem(entries[0]['filename'])} 외 {len(sep_tables)-1}건 (개별 분석)",
        "summary_line": " · ".join(summary_parts),
        "actions": summary_parts,
        "merged_csv": "",
        "rows": sum(t["rows"] for t in sep_tables),
        "cols": sum(t["cols"] for t in sep_tables),
        "columns": [f"[{_short_stem(t['filename'])}] {c}" for t in sep_tables for c in t["columns"][:20]],
        "tables": sep_tables,
        "source_files": [
            {"name": t["filename"], "rows": t["rows"], "cols": t["cols"], "included": True, "note": "개별 분석 포함"}
            for t in sep_tables
        ] + skipped,
    }


def run_separate_tables_summary(
    tables: list[tuple[str, pd.DataFrame]],
    plan: AnalysisPlan,
) -> AnalysisResult:
    """Analyze unrelated multi-table uploads individually without fake joins."""
    overview_rows: list[list[Any]] = []
    detail_tables: list[ResultTable] = []
    chart_labels: list[str] = []
    chart_values: list[float] = []
    summary_bits: list[str] = []

    for idx, (fname, df) in enumerate(tables[:5], 1):
        stem = _short_stem(fname)
        num_cols = [
            str(c) for c in df.columns
            if pd.api.types.is_numeric_dtype(df[c])
            and not re.match(r"^(연도|년도|년|year|id|번호|순번)$", str(c).strip(), re.I)
        ]
        main_num = num_cols[-1] if num_cols else None
        if main_num:
            s = pd.to_numeric(df[main_num], errors="coerce").dropna()
            mean_v = round(float(s.mean()), 2) if len(s) else 0.0
            max_v = round(float(s.max()), 2) if len(s) else 0.0
            overview_rows.append([fname, f"{len(df):,}행", f"{len(df.columns)}열", main_num, f"{mean_v:,.2f}", f"{max_v:,.2f}"])
            summary_bits.append(f"[{fname}] {len(df):,}행 · 주요 항목 '{main_num}' 평균 {mean_v:,.2f}(최대 {max_v:,.2f})")
        else:
            overview_rows.append([fname, f"{len(df):,}행", f"{len(df.columns)}열", "문자·목록형", "-", "-"])
            summary_bits.append(f"[{fname}] {len(df):,}행 · {len(df.columns)}열(목록·범주형)")

        chart_labels.append(stem)
        chart_values.append(float(len(df)))

        # Per-file top preview table (up to 6 cols, 8 rows)
        show_cols = [str(c) for c in df.columns[:6]]
        sub_df = df.sort_values(by=main_num, ascending=False).head(8) if main_num else df.head(8)
        sub_rows = [
            [("-" if pd.isna(row[c]) else str(row[c])[:40]) for c in show_cols]
            for _, row in sub_df.iterrows()
        ]
        detail_tables.append(
            ResultTable(
                title=f"파일 {idx} 핵심 내역 — {fname}" + (f" ({main_num} 상위)" if main_num else ""),
                columns=show_cols,
                rows=sub_rows,
            )
        )

    overview_table = ResultTable(
        title="파일별 핵심 지표 비교 요약",
        columns=["파일명", "행 수", "열 수", "대표 수치 항목", "평균", "최대값"],
        rows=overview_rows,
    )
    report_summary = (
        f"공통 연결 기준이 없어 {len(tables)}개 파일을 각각 나누어 분석했습니다. "
        + " / ".join(summary_bits)
    )
    return AnalysisResult(
        status="ok",
        executed_plan=plan,
        selected_model="다중 파일 개별 분석",
        selected_model_reason="공통 연결 기준이 없는 표들을 억지로 합치지 않고 파일별로 나누어 분석했습니다.",
        metrics={
            "files_analyzed": len(tables),
            "rows_used": sum(len(df) for _, df in tables),
            "notice": f"공통 연결 기준이 없어 {len(tables)}개 파일을 각각 나누어 분석했습니다.",
        },
        chart=ChartPayload(
            type="bar",
            title="파일별 데이터 규모 비교",
            labels=chart_labels,
            values=chart_values,
            unit="행",
        ),
        tables=[overview_table, *detail_tables[:3]],
        report_summary=report_summary,
        used_llm=False,
    )
