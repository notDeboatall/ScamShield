"""FastAPI v1 routes for ScamShield."""

import hashlib
import json
import logging
import threading
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.ai import gemini_client
from app.api.schemas import (
    AnalyzeFlagSchema,
    AnalyzeRequest,
    AnalyzeResponse,
    ExplanationSchema,
    FlagSchema,
    HealthResponse,
    HistoryItem,
    SampleItem,
)
from app.config import settings
from app.db.database import get_session
from app.db.models import ExplanationCache, Scan
from app.db.seed import SAMPLES
from app.engine import normalizer, scorer, templates

logger = logging.getLogger(__name__)

OVERALL_RATE_LIMIT = 30
AI_RATE_LIMIT = 10
RATE_WINDOW_SECONDS = 60.0

router = APIRouter(prefix="/api/v1")


class SlidingWindowLimiter:
    """Thread-safe in-memory sliding-window rate limiter keyed by client IP."""

    def __init__(self, limit: int, window_seconds: float) -> None:
        self.limit = limit
        self.window_seconds = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()
            if len(bucket) >= self.limit:
                return False
            bucket.append(now)
            return True

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


_overall_limiter = SlidingWindowLimiter(OVERALL_RATE_LIMIT, RATE_WINDOW_SECONDS)
_ai_limiter = SlidingWindowLimiter(AI_RATE_LIMIT, RATE_WINDOW_SECONDS)


def _client_ip(request: Request) -> str:
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _sha256_hex(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def _load_cached_explanation(db: Session, cache_key: str, language: str) -> dict | None:
    try:
        cached = db.get(ExplanationCache, cache_key)
        if cached is None or cached.source != "gemini":
            return None
        try:
            parsed = json.loads(cached.response_json)
        except (TypeError, json.JSONDecodeError):
            return None
        if not isinstance(parsed, dict):
            return None
        parsed["source"] = "gemini_cached"
        parsed["language"] = language
        return parsed
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def _persist_scan(
    db: Session,
    input_hash: str,
    input_type: str,
    risk_score: int,
    verdict: str,
    flags_json: str,
    cache_entry: tuple[str, str, dict] | None = None,
) -> int:
    try:
        if cache_entry is not None:
            cache_key, language, explanation = cache_entry
            entry = ExplanationCache(
                cache_key=cache_key,
                language=language,
                response_json=json.dumps(explanation, ensure_ascii=False),
                source="gemini",
            )
            db.add(entry)
            try:
                db.commit()
            except IntegrityError:
                db.rollback()

        scan = Scan(
            input_hash=input_hash,
            input_type=input_type,
            risk_score=risk_score,
            verdict=verdict,
            flags_json=flags_json,
        )
        db.add(scan)
        db.commit()
        return int(scan.id)
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok")


@router.get("/samples", response_model=list[SampleItem])
def samples() -> list[SampleItem]:
    return [SampleItem(**item) for item in SAMPLES]


@router.get("/history", response_model=list[HistoryItem])
def history(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_session),
) -> list[HistoryItem]:
    stmt = (
        select(Scan)
        .order_by(Scan.created_at.desc(), Scan.id.desc())
        .offset(offset)
        .limit(limit)
    )
    rows = db.scalars(stmt).all()
    items: list[HistoryItem] = []
    for row in rows:
        try:
            raw_flags = json.loads(row.flags_json)
        except (TypeError, json.JSONDecodeError):
            raw_flags = []
        items.append(
            HistoryItem(
                scan_id=row.id,
                input_type=row.input_type,
                risk_score=row.risk_score,
                verdict=row.verdict,
                flags=[FlagSchema(**flag) for flag in raw_flags if isinstance(flag, dict)],
                created_at=row.created_at,
            )
        )
    return items


@router.post("/analyze", response_model=AnalyzeResponse)
async def analyze(
    payload: AnalyzeRequest,
    request: Request,
    db: Session = Depends(get_session),
) -> AnalyzeResponse:
    start = time.perf_counter()
    client_ip = _client_ip(request)

    if not _overall_limiter.allow(client_ip):
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded. Please try again later.",
        )

    input_type = payload.input_type.value
    language = payload.language.value

    result = scorer.analyze_with_matches(payload.raw_input, input_type)
    risk_score = int(result["risk_score"])
    verdict = str(result["verdict"])
    response_flags = list(result["flags"])
    db_flags = [
        {
            "code": flag["code"],
            "severity": flag["severity"],
            "weight": flag["weight"],
            "title": flag["title"],
        }
        for flag in response_flags
    ]

    redacted_input = normalizer.redact(normalizer.normalize(payload.raw_input))
    input_hash = _sha256_hex(redacted_input)

    flags_json = json.dumps(db_flags, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    cache_key = _sha256_hex(f"{flags_json}{verdict}{language}")

    cache_entry: tuple[str, str, dict] | None = None
    api_key = (settings.GEMINI_API_KEY or "").strip()
    if not payload.use_ai or language == "en" or not api_key:
        explanation = templates.explain(db_flags, verdict, language)
    else:
        explanation = await run_in_threadpool(_load_cached_explanation, db, cache_key, language)
        if explanation is None:
            if _ai_limiter.allow(client_ip):
                explanation = await gemini_client.explain_ai(db_flags, risk_score, language)
                if explanation.get("source") == "gemini":
                    cache_entry = (cache_key, language, explanation)
            else:
                explanation = templates.explain(db_flags, verdict, language)
                explanation["source"] = "template_fallback"

    scan_id = await run_in_threadpool(
        _persist_scan,
        db,
        input_hash,
        input_type,
        risk_score,
        verdict,
        flags_json,
        cache_entry,
    )

    latency_ms = round((time.perf_counter() - start) * 1000.0, 2)
    logger.info("scan_id=%s score=%s latency_ms=%s", scan_id, risk_score, latency_ms)

    return AnalyzeResponse(
        scan_id=scan_id,
        risk_score=risk_score,
        verdict=verdict,
        flags=[AnalyzeFlagSchema(**flag) for flag in response_flags],
        explanation=ExplanationSchema(**explanation),
        latency_ms=latency_ms,
    )
