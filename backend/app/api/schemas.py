"""FastAPI request and response schemas for ScamShield."""

from datetime import datetime, timezone
from enum import Enum

from pydantic import BaseModel, Field, field_serializer, field_validator


class InputType(str, Enum):
    UPI_QR = "upi_qr"
    URL = "url"
    TEXT = "text"


class Language(str, Enum):
    EN = "en"
    HI = "hi"
    OR = "or"


class Severity(str, Enum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class ExplanationSource(str, Enum):
    TEMPLATE = "template"
    TEMPLATE_FALLBACK = "template_fallback"
    GEMINI = "gemini"
    GEMINI_CACHED = "gemini_cached"


class AnalyzeRequest(BaseModel):
    raw_input: str = Field(..., min_length=1, max_length=2000)
    input_type: InputType
    language: Language = Language.EN
    use_ai: bool = False

    @field_validator("raw_input")
    @classmethod
    def reject_whitespace_only(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("raw_input must not be empty or whitespace-only")
        return value


class MatchSpanSchema(BaseModel):
    start: int = Field(..., ge=0)
    end: int = Field(..., ge=0)
    text: str


class FlagSchema(BaseModel):
    code: str
    severity: Severity
    weight: int
    title: str


class AnalyzeFlagSchema(FlagSchema):
    matches: list[MatchSpanSchema] = Field(default_factory=list)


class ExplanationSchema(BaseModel):
    source: ExplanationSource
    language: Language
    summary: str
    do_not_do: list[str]
    next_steps: list[str]


class AnalyzeResponse(BaseModel):
    scan_id: int
    risk_score: int = Field(..., ge=0, le=100)
    verdict: str
    flags: list[AnalyzeFlagSchema]
    explanation: ExplanationSchema
    latency_ms: float = Field(..., ge=0)


class HealthResponse(BaseModel):
    status: str = "ok"


class SampleItem(BaseModel):
    id: str
    title: str
    input_type: InputType
    raw_input: str


class HistoryItem(BaseModel):
    scan_id: int
    input_type: InputType
    risk_score: int = Field(..., ge=0, le=100)
    verdict: str
    flags: list[FlagSchema]
    created_at: datetime

    @field_validator("created_at", mode="after")
    @classmethod
    def ensure_utc(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)

    @field_serializer("created_at")
    def serialize_created_at(self, value: datetime) -> str:
        return value.astimezone(timezone.utc).isoformat().replace("+00:00", "Z")
