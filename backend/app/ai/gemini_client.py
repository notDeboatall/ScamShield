"""Guarded async Gemini client with rate limiting, redaction, timeout, and template fallback."""

from __future__ import annotations

import asyncio
import json
import logging
import time
import weakref
from collections import deque

from google import genai
from google.genai import types

from app.ai.prompts import build_system_prompt, build_user_prompt
from app.ai.schemas import AIExplanationOutput
from app.config import settings
from app.engine import normalizer, templates

logger = logging.getLogger(__name__)

MAX_CALLS_PER_WINDOW = 15
WINDOW_SECONDS = 60.0
MAX_TOTAL_BUDGET_SEC = 4.0
MAX_ATTEMPTS = 2  # 1 initial call + 1 retry

_call_timestamps: deque[float] = deque()
_semaphores: weakref.WeakKeyDictionary[asyncio.AbstractEventLoop, asyncio.Semaphore] = (
    weakref.WeakKeyDictionary()
)


def _get_semaphore() -> asyncio.Semaphore:
    loop = asyncio.get_running_loop()
    sem = _semaphores.get(loop)
    if sem is None:
        sem = asyncio.Semaphore(1)
        _semaphores[loop] = sem
    return sem


def _verdict_from_score(risk_score: int) -> str:
    if risk_score >= 60:
        return "HIGH_RISK"
    if risk_score >= 30:
        return "SUSPICIOUS"
    return "LOW_RISK"


def _clamp_score(risk_score: object) -> int:
    try:
        score = int(risk_score)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        return 0
    return max(0, min(100, score))


def _template_result(flags: list[dict], risk_score: int, language: str, source: str) -> dict:
    verdict = _verdict_from_score(risk_score)
    result = templates.explain(flags, verdict, language)
    result["source"] = source
    return result


def _prune_window(now: float) -> None:
    cutoff = now - WINDOW_SECONDS
    while _call_timestamps and _call_timestamps[0] <= cutoff:
        _call_timestamps.popleft()


def _try_acquire_rate_slot() -> bool:
    now = time.monotonic()
    _prune_window(now)
    if len(_call_timestamps) >= MAX_CALLS_PER_WINDOW:
        return False
    _call_timestamps.append(now)
    return True


def _sanitize_flags(flags: object) -> list[dict]:
    if not isinstance(flags, list):
        return []
    sanitized: list[dict] = []
    for flag in flags:
        if not isinstance(flag, dict):
            continue
        code = normalizer.redact(str(flag.get("code", "")))[:64]
        if code.strip() == "URL_UNVERIFIED_DOMAIN":
            continue
        sanitized.append(
            {
                "code": code,
                "title": normalizer.redact(str(flag.get("title", "")))[:160],
                "severity": normalizer.redact(str(flag.get("severity", "")))[:16],
            }
        )
    return sanitized


def _validate_helpline_rule(parsed: AIExplanationOutput, risk_score: int) -> None:
    if risk_score >= 60:
        return
    combined = " ".join([parsed.summary, *parsed.do_not_do, *parsed.next_steps]).lower()
    if "1930" in combined or "cybercrime.gov.in" in combined:
        raise ValueError("AI mentioned helpline below risk threshold")


def _extract_response_text(response: object) -> str:
    text = getattr(response, "text", None)
    if not isinstance(text, str) or not text.strip():
        raise ValueError("Empty Gemini response")
    return text.strip()


def _get_budget_seconds() -> float:
    configured = float(getattr(settings, "MAX_AI_TIMEOUT_SEC", MAX_TOTAL_BUDGET_SEC))
    if configured <= 0:
        return MAX_TOTAL_BUDGET_SEC
    return min(configured, MAX_TOTAL_BUDGET_SEC)


async def _invoke_once(
    api_key: str,
    model: str,
    language: str,
    risk_score: int,
    sanitized_flags: list[dict],
) -> AIExplanationOutput:
    client = genai.Client(api_key=api_key)
    config = types.GenerateContentConfig(
        system_instruction=build_system_prompt(language),
        response_mime_type="application/json",
        response_schema=AIExplanationOutput,
        temperature=0.2,
    )
    user_prompt = build_user_prompt(sanitized_flags, risk_score)
    response = await client.aio.models.generate_content(
        model=model,
        contents=user_prompt,
        config=config,
    )
    raw_text = _extract_response_text(response)
    data = json.loads(raw_text)
    parsed = AIExplanationOutput.model_validate(data)
    _validate_helpline_rule(parsed, risk_score)
    return parsed


async def explain_ai(flags: list[dict], risk_score: int, language: str) -> dict:
    """Return Explanation dict from Gemini or offline template. Must never raise."""
    safe_score = _clamp_score(risk_score)
    safe_lang = templates.normalize_language(language)

    try:
        api_key = (getattr(settings, "GEMINI_API_KEY", "") or "").strip()
        if safe_lang == "en" or not api_key:
            return _template_result(flags, safe_score, safe_lang, source="template")

        model = (getattr(settings, "GEMINI_MODEL", "") or "gemini-2.5-flash").strip()
        sanitized_flags = _sanitize_flags(flags)
        deadline = time.monotonic() + _get_budget_seconds()
        semaphore = _get_semaphore()

        remaining = deadline - time.monotonic()
        if remaining <= 0:
            return _template_result(flags, safe_score, safe_lang, source="template_fallback")

        await asyncio.wait_for(semaphore.acquire(), timeout=remaining)
        try:
            for attempt in range(MAX_ATTEMPTS):
                remaining = deadline - time.monotonic()
                if remaining <= 0:
                    break
                if not _try_acquire_rate_slot():
                    logger.warning("Gemini rate limit reached; falling back to template")
                    return _template_result(
                        flags, safe_score, safe_lang, source="template_fallback"
                    )
                try:
                    parsed = await asyncio.wait_for(
                        _invoke_once(api_key, model, safe_lang, safe_score, sanitized_flags),
                        timeout=remaining,
                    )
                    return {
                        "source": "gemini",
                        "language": safe_lang,
                        "summary": parsed.summary,
                        "do_not_do": parsed.do_not_do,
                        "next_steps": parsed.next_steps,
                    }
                except asyncio.TimeoutError:
                    logger.warning("Gemini attempt %d timed out", attempt + 1)
                    break
                except Exception as exc:
                    logger.warning(
                        "Gemini attempt %d failed: %s", attempt + 1, type(exc).__name__
                    )
                    if attempt + 1 >= MAX_ATTEMPTS:
                        break
        finally:
            semaphore.release()
    except asyncio.TimeoutError:
        logger.warning("Gemini semaphore wait timed out")
    except Exception as exc:
        logger.warning("Gemini explain_ai fallback: %s", type(exc).__name__)

    return _template_result(flags, safe_score, safe_lang, source="template_fallback")
