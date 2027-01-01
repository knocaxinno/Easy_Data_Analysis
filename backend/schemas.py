from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


FilterOp = Literal["==", "!=", ">", ">=", "<", "<=", "in", "contains"]
TaskType = Literal[
    "query", "comprehensive", "profile", "aggregate", "predict", "classify",
    "forecast", "anomaly", "cluster", "doc_structure",
]
ModelChoice = Literal[
    "auto", "lightgbm", "xgboost", "random_forest",
    "ridge", "auto_arima", "isolation_forest", "kmeans",
]


class FilterRule(BaseModel):
    column: str
    op: FilterOp
    value: str


class PreprocessingPlan(BaseModel):
    filters: list[FilterRule] = Field(default_factory=list)
    missing_strategy: Literal["median_mode", "drop", "zero"] = "median_mode"
    date_column: Optional[str] = None


class AnalysisParams(BaseModel):
    horizon: Optional[int] = Field(default=None, ge=1, le=24)
    n_clusters: Optional[int] = Field(default=None, ge=2, le=8)
    contamination: Optional[float] = Field(default=None, ge=0.01, le=0.3)
    top_k: int = Field(default=8, ge=3, le=30)
    agg_func: Literal["mean", "sum", "count"] = "mean"


class AnalysisSpec(BaseModel):
    task: TaskType = "comprehensive"
    target_column: Optional[str] = None
    feature_columns: list[str] = Field(default_factory=list)
    group_by: list[str] = Field(default_factory=list)
    model: ModelChoice = "auto"
    model_version: str = "recommended"
    params: AnalysisParams = Field(default_factory=AnalysisParams)


class OutputSpec(BaseModel):
    chart_type: Literal["bar", "line"] = "bar"
    include_feature_importance: bool = True
    include_report_summary: bool = True


class AnalysisPlan(BaseModel):
    schema_version: str = "1.0"
    data_type: Literal["tabular", "document"] = "tabular"
    status: Literal["ready", "clarify", "unsupported"] = "ready"
    clarification: Optional[str] = None
    inference_note: Optional[str] = None
    preprocessing: PreprocessingPlan = Field(default_factory=PreprocessingPlan)
    analysis: AnalysisSpec = Field(default_factory=AnalysisSpec)
    output: OutputSpec = Field(default_factory=OutputSpec)


class ModelScore(BaseModel):
    model: str
    metric_name: str
    score: float
    secondary_name: Optional[str] = None
    secondary_value: Optional[float] = None
    selected: bool = False


class ResultTable(BaseModel):
    title: str
    columns: list[str]
    rows: list[list[Any]]


class ChartPayload(BaseModel):
    type: Literal["bar", "line"] = "bar"
    title: str
    labels: list[str]
    values: list[float]
    unit: str = ""
    forecast_from_idx: Optional[int] = None


class InsightItem(BaseModel):
    badge: str
    headline: str
    detail: str


class AutoInsightCuration(BaseModel):
    title: str
    primary_candidate_id: str = "C1"
    insights: list[InsightItem] = Field(default_factory=list)
    executive_summary: str
    suggested_followups: list[str] = Field(default_factory=list)


class AnalysisResult(BaseModel):
    schema_version: str = "1.0"
    status: Literal["ok", "clarify", "unsupported"] = "ok"
    clarification: Optional[str] = None
    executed_plan: AnalysisPlan
    selected_model: str
    selected_model_reason: str
    metrics: dict[str, Any]
    model_comparison: list[ModelScore] = Field(default_factory=list)
    chart: ChartPayload
    extra_charts: list[ChartPayload] = Field(default_factory=list)
    tables: list[ResultTable] = Field(default_factory=list)
    insights: list[InsightItem] = Field(default_factory=list)
    suggested_followups: list[str] = Field(default_factory=list)
    report_summary: str
    used_llm: bool = False


class DocMetadata(BaseModel):
    doc_id: str
    title: str
    department: str = "미지정"
    effective_date: str = ""
    status: Literal["active", "obsolete", "draft"] = "active"
    security_grade: Literal["public", "internal_public", "restricted"] = "internal_public"
    source_file: str


class QualityGate(BaseModel):
    is_active_version: bool
    pii_detected: bool
    pii_count: int
    merged_cells_remaining: int
    sensitive_keyword_hits: int
    ready_for_ai: bool


class DocSection(BaseModel):
    section_id: str
    section_path: str
    content: str
    keywords: list[str] = Field(default_factory=list)


class NormalizedTable(BaseModel):
    table_id: str
    summary: str
    headers: list[str]
    rows: list[list[str]]


class QAPair(BaseModel):
    question: str
    answer: str
    evidence_section_id: str


class KnowledgeDoc(BaseModel):
    schema_version: str = "1.0"
    metadata: DocMetadata
    quality_gate: QualityGate
    sections: list[DocSection]
    tables: list[NormalizedTable] = Field(default_factory=list)
    qa_pairs: list[QAPair] = Field(default_factory=list)
    standard_md: str
    used_llm: bool = False


class PromptReplacement(BaseModel):
    before: str
    after: str


class PromptRefineResponse(BaseModel):
    assistant_reply: str
    refined_prompt: str
    technical_spec: str = ""
    replacements: list[PromptReplacement] = Field(default_factory=list)
    execution_mode: str = "조건 질의 · Pandas 직접 계산"
    used_llm: bool = True

