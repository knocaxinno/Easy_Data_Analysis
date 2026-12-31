from __future__ import annotations

import datetime as dt
import io
import re
import xml.etree.ElementTree as ET
import zipfile
from typing import Any

from backend.schemas import (
    DocMetadata,
    DocSection,
    KnowledgeDoc,
    NormalizedTable,
    QAPair,
    QualityGate,
)

try:
    import docx as python_docx
    HAS_DOCX = True
except Exception:
    HAS_DOCX = False

try:
    from pypdf import PdfReader
    HAS_PDF = True
except Exception:
    HAS_PDF = False


def _decode(raw: bytes) -> str:
    for enc in ("utf-8-sig", "utf-8", "cp949", "euc-kr"):
        try:
            return raw.decode(enc)
        except UnicodeDecodeError:
            continue
    return raw.decode("utf-8", errors="replace")


def _extract_hwpx(raw: bytes) -> tuple[list[str], list[list[list[str]]], int]:
    paragraphs: list[str] = []
    tables: list[list[list[str]]] = []
    merged = 0
    with zipfile.ZipFile(io.BytesIO(raw)) as zf:
        sections = sorted(
            [n for n in zf.namelist() if re.match(r"^Contents/section\d+\.xml$", n, re.I)],
            key=lambda s: int(re.search(r"\d+", s).group()),
        )
        for name in sections:
            xml_bytes = zf.read(name)
            root = ET.fromstring(xml_bytes)
            for elem in root.iter():
                tag = elem.tag.split("}")[-1].lower()
                if tag == "tbl":
                    t_rows: list[list[str]] = []
                    for tr in elem:
                        if tr.tag.split("}")[-1].lower() != "tr":
                            continue
                        row_cells: list[str] = []
                        for tc in tr:
                            if tc.tag.split("}")[-1].lower() != "tc":
                                continue
                            for sub in tc.iter():
                                if sub.tag.split("}")[-1].lower() == "cellspan":
                                    cs = int(sub.attrib.get("colSpan", "1"))
                                    rs = int(sub.attrib.get("rowSpan", "1"))
                                    if cs > 1 or rs > 1:
                                        merged += 1
                            txt = "".join(
                                (t.text or "")
                                for t in tc.iter()
                                if t.tag.split("}")[-1].lower() == "t"
                            )
                            row_cells.append(re.sub(r"\s+", " ", txt).strip())
                        if any(row_cells):
                            t_rows.append(row_cells)
                    if t_rows:
                        tables.append(t_rows)
                elif tag == "p":
                    txt = "".join(
                        (t.text or "")
                        for t in elem.iter()
                        if t.tag.split("}")[-1].lower() == "t"
                    )
                    line = re.sub(r"\s+", " ", txt).strip()
                    if line:
                        paragraphs.append(line)
    # Deduplicate exact table cell strings echoed in paragraphs
    table_cells = {c for t in tables for r in t for c in r if len(c) > 3}
    clean_p = [p for p in paragraphs if p not in table_cells]
    return clean_p, tables, merged


def _extract_docx(raw: bytes) -> tuple[list[str], list[list[list[str]]], int]:
    if not HAS_DOCX:
        raise ValueError("python-docx 패키지가 설치되어 있지 않습니다.")
    doc = python_docx.Document(io.BytesIO(raw))
    paragraphs = [p.text.strip() for p in doc.paragraphs if p.text.strip()]
    tables: list[list[list[str]]] = []
    merged = 0
    for tbl in doc.tables:
        t_rows = []
        for row in tbl.rows:
            cells = []
            prev_tc = None
            for cell in row.cells:
                if cell._tc is prev_tc:
                    merged += 1
                    continue
                prev_tc = cell._tc
                cells.append(re.sub(r"\s+", " ", cell.text).strip())
            if any(cells):
                t_rows.append(cells)
        if t_rows:
            tables.append(t_rows)
    return paragraphs, tables, merged


def _extract_pdf(raw: bytes) -> tuple[list[str], list[list[list[str]]], int]:
    if not HAS_PDF:
        raise ValueError("pypdf 패키지가 설치되어 있지 않습니다.")
    reader = PdfReader(io.BytesIO(raw))
    lines: list[str] = []
    for page in reader.pages[:60]:
        txt = page.extract_text() or ""
        for ln in txt.splitlines():
            s = re.sub(r"\s+", " ", ln).strip()
            if s:
                lines.append(s)
    return lines, [], 0


def refine_document(
    filename: str,
    raw: bytes,
    department: str = "미지정",
    extra_qa: list[dict[str, Any]] | None = None,
) -> KnowledgeDoc:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "txt"
    if ext == "hwpx":
        paragraphs, raw_tables, merged_cells = _extract_hwpx(raw)
    elif ext == "docx":
        paragraphs, raw_tables, merged_cells = _extract_docx(raw)
    elif ext == "pdf":
        paragraphs, raw_tables, merged_cells = _extract_pdf(raw)
    else:
        text = _decode(raw)
        paragraphs = [ln.strip() for ln in text.splitlines() if ln.strip()]
        raw_tables, merged_cells = [], 0

    full_text = "\n".join(paragraphs)
    rrn = len(re.findall(r"\b\d{6}-[1-4]\d{6}\b", full_text))
    phone = len(re.findall(r"\b01[016789]-\d{3,4}-\d{4}\b", full_text))
    email = len(re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", full_text))
    pii_count = rrn + phone + email

    obsolete_hits = len(re.findall(r"폐지|구버전|개정전", full_text))
    draft_hits = len(re.findall(r"초안|검토중|\(안\)", full_text))
    sensitive_hits = len(re.findall(r"대외비|비밀문서|내부한정", full_text))

    status = "obsolete" if obsolete_hits > 0 else ("draft" if draft_hits > 0 else "active")
    sec_grade = "restricted" if sensitive_hits > 0 else "internal_public"

    today = dt.date.today().isoformat()
    date_match = re.search(r"(20\d{2})[.\-/년\s]+(\d{1,2})[.\-/월\s]+(\d{1,2})", full_text)
    eff_date = f"{date_match.group(1)}-{int(date_match.group(2)):02d}-{int(date_match.group(3)):02d}" if date_match else today

    clean_title = re.sub(r"\.[^.]+$", "", filename)
    doc_id = f"DOC-{today.replace('-', '')}-{abs(hash(filename)) % 9000 + 1000}"

    # Group paragraphs into context-preserved sections
    sections: list[DocSection] = []
    cur_path = clean_title
    buf: list[str] = []
    heading_re = re.compile(r"^(?:#{1,4}\s+|제\d+장|제\d+조|\d+\.\s+|[ⅠⅡⅢⅣⅤ]\.\s+|\[.+\])")

    def _flush() -> None:
        if not buf:
            return
        body = "\n".join(buf).strip()
        words = re.findall(r"[가-힣A-Za-z0-9]{2,}", body)
        freq: dict[str, int] = {}
        for w in words:
            if w.isdigit():
                continue
            freq[w] = freq.get(w, 0) + 1
        kws = [k for k, _ in sorted(freq.items(), key=lambda x: x[1], reverse=True)[:5]]
        sections.append(DocSection(
            section_id=f"S-{len(sections)+1:02d}",
            section_path=cur_path,
            content=body[:1500],
            keywords=kws,
        ))
        buf.clear()

    for p in paragraphs[:150]:
        if heading_re.match(p) and len(p) <= 80:
            _flush()
            cur_path = f"{clean_title} > {p.lstrip('# ').strip()}"
        else:
            buf.append(p)
            if sum(len(x) for x in buf) >= 700:
                _flush()
    _flush()
    if not sections:
        sections.append(DocSection(section_id="S-01", section_path=clean_title, content=full_text[:1000] or "(추출된 본문 없음)"))

    norm_tables: list[NormalizedTable] = []
    for idx, t in enumerate(raw_tables[:8]):
        width = max(len(r) for r in t)
        headers = [(t[0][i] if i < len(t[0]) and t[0][i] else f"항목{i+1}") for i in range(width)]
        rows = [(r + [""] * width)[:width] for r in t[1:30]]
        norm_tables.append(NormalizedTable(
            table_id=f"T-{idx+1:02d}",
            summary=f"{clean_title} 표 {idx+1} ({len(rows)}행 · {len(headers)}열)",
            headers=headers,
            rows=rows,
        ))

    qa_pairs: list[QAPair] = []
    if extra_qa:
        for item in extra_qa[:5]:
            if item.get("question") and item.get("answer"):
                qa_pairs.append(QAPair(
                    question=str(item["question"]),
                    answer=str(item["answer"]),
                    evidence_section_id=str(item.get("evidence_section_id") or "S-01"),
                ))

    ready = (status == "active") and (pii_count == 0) and (merged_cells == 0) and (sensitive_hits == 0)
    gate = QualityGate(
        is_active_version=(status == "active"),
        pii_detected=(pii_count > 0),
        pii_count=pii_count,
        merged_cells_remaining=merged_cells,
        sensitive_keyword_hits=sensitive_hits,
        ready_for_ai=ready,
    )
    meta = DocMetadata(
        doc_id=doc_id,
        title=clean_title,
        department=department,
        effective_date=eff_date,
        status=status,
        security_grade=sec_grade,
        source_file=filename,
    )

    # Render standard Markdown mirror
    md = [
        "---",
        f"문서번호: {meta.doc_id}",
        f"문서명: {meta.title}",
        f"소관부서: {meta.department}",
        f"시행일: {meta.effective_date}",
        f"현행여부: {meta.status}",
        f"보안등급: {meta.security_grade}",
        f"AI적재승인: {'Y' if gate.ready_for_ai else 'N'}",
        "---",
        "",
    ]
    for s in sections[:25]:
        md.append(f"## [{s.section_id}] {s.section_path}")
        md.append(s.content)
        if s.keywords:
            md.append(f"- 키워드: {', '.join(s.keywords)}")
        md.append("")
    for t in norm_tables:
        md.append(f"### [{t.table_id}] {t.summary}")
        md.append("| " + " | ".join(t.headers) + " |")
        md.append("| " + " | ".join(["---"] * len(t.headers)) + " |")
        for r in t.rows[:20]:
            md.append("| " + " | ".join(r) + " |")
        md.append("")

    return KnowledgeDoc(
        metadata=meta,
        quality_gate=gate,
        sections=sections[:40],
        tables=norm_tables,
        qa_pairs=qa_pairs,
        standard_md="\n".join(md),
        used_llm=bool(extra_qa),
    )


def refine_documents_bundle(
    items: list[tuple[str, bytes]],
    department: str = "미지정",
) -> KnowledgeDoc:
    if not items:
        raise ValueError("분석할 문서 파일이 없습니다.")
    if len(items) == 1:
        return refine_document(items[0][0], items[0][1], department=department)

    docs: list[KnowledgeDoc] = []
    for fname, raw in items[:10]:
        try:
            docs.append(refine_document(fname, raw, department=department))
        except Exception as exc:
            # Keep partial bundle resilient if one file fails to extract
            docs.append(
                KnowledgeDoc(
                    metadata=DocMetadata(
                        doc_id=f"DOC-ERR-{len(docs)+1:02d}",
                        title=fname,
                        department=department,
                        effective_date=dt.date.today().isoformat(),
                        status="active",
                        security_grade="public",
                        source_file=fname,
                    ),
                    quality_gate=QualityGate(
                        is_active_version=True,
                        pii_detected=False,
                        pii_count=0,
                        merged_cells_remaining=0,
                        sensitive_keyword_hits=0,
                        ready_for_ai=False,
                    ),
                    sections=[
                        DocSection(
                            section_id="S-01",
                            section_path=fname,
                            content=f"(파일 추출 오류: {exc})",
                        )
                    ],
                    tables=[],
                    qa_pairs=[],
                    standard_md="",
                    used_llm=False,
                )
            )

    sections: list[DocSection] = []
    tables: list[NormalizedTable] = []
    pii_total = 0
    merged_total = 0
    sens_total = 0
    all_active = True

    for d_idx, doc in enumerate(docs, 1):
        g = doc.quality_gate
        pii_total += g.pii_count
        merged_total += g.merged_cells_remaining
        sens_total += g.sensitive_keyword_hits
        if not g.is_active_version:
            all_active = False
        for s in doc.sections:
            if len(sections) >= 40:
                break
            sections.append(
                DocSection(
                    section_id=f"S-{len(sections)+1:02d}",
                    section_path=f"[문서 {d_idx}] {doc.metadata.source_file} > {s.section_path}",
                    content=s.content,
                    keywords=s.keywords,
                )
            )
        for t in doc.tables:
            if len(tables) >= 12:
                break
            tables.append(
                NormalizedTable(
                    table_id=f"T-{len(tables)+1:02d}",
                    summary=f"[문서 {d_idx}] {doc.metadata.source_file} · {t.summary}",
                    headers=t.headers,
                    rows=t.rows,
                )
            )

    first_title = docs[0].metadata.title
    bundle_title = f"{first_title} 외 {len(docs) - 1}건 통합 문서"
    ready = all_active and pii_total == 0 and merged_total == 0 and sens_total == 0
    gate = QualityGate(
        is_active_version=all_active,
        pii_detected=(pii_total > 0),
        pii_count=pii_total,
        merged_cells_remaining=merged_total,
        sensitive_keyword_hits=sens_total,
        ready_for_ai=ready,
    )
    meta = DocMetadata(
        doc_id=f"DOC-BUNDLE-{dt.date.today().strftime('%Y%m%d')}-{len(docs):02d}",
        title=bundle_title,
        department=department,
        effective_date=dt.date.today().isoformat(),
        status="active" if all_active else "draft",
        security_grade="restricted" if sens_total > 0 else "public",
        source_file=", ".join(d.metadata.source_file for d in docs),
    )

    md = [
        "---",
        f"문서번호: {meta.doc_id}",
        f"문서명: {meta.title}",
        f"포함문서수: {len(docs)}건",
        f"포함파일: {meta.source_file}",
        f"소관부서: {meta.department}",
        f"AI적재승인: {'Y' if gate.ready_for_ai else 'N'}",
        "---",
        "",
    ]
    for s in sections[:30]:
        md.append(f"## [{s.section_id}] {s.section_path}")
        md.append(s.content)
        if s.keywords:
            md.append(f"- 키워드: {', '.join(s.keywords)}")
        md.append("")
    for t in tables:
        md.append(f"### [{t.table_id}] {t.summary}")
        md.append("| " + " | ".join(t.headers) + " |")
        md.append("| " + " | ".join(["---"] * len(t.headers)) + " |")
        for r in t.rows[:15]:
            md.append("| " + " | ".join(r) + " |")
        md.append("")

    return KnowledgeDoc(
        metadata=meta,
        quality_gate=gate,
        sections=sections,
        tables=tables,
        qa_pairs=[],
        standard_md="\n".join(md),
        used_llm=False,
    )
