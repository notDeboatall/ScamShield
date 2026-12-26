"""Pydantic schemas for Gemini AI explanation output."""

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AIExplanationOutput(BaseModel):
    """Strict output schema expected from Gemini JSON responses."""

    model_config = ConfigDict(extra="ignore")

    summary: str = Field(min_length=1, max_length=1000)
    do_not_do: list[str] = Field(min_length=1, max_length=6)
    next_steps: list[str] = Field(min_length=1, max_length=6)

    @field_validator("summary")
    @classmethod
    def _clean_summary(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("summary must not be blank")
        return cleaned

    @field_validator("do_not_do", "next_steps")
    @classmethod
    def _clean_items(cls, items: list[str]) -> list[str]:
        cleaned = [item.strip() for item in items if isinstance(item, str) and item.strip()]
        if not cleaned:
            raise ValueError("list must contain at least one non-empty string")
        return cleaned
