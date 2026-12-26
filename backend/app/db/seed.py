"""Synthetic demo samples and idempotent threat_rules loader."""

import json
from pathlib import Path
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db.database import SessionLocal, init_db
from app.db.models import ThreatRule

RULES_PATH = Path(__file__).resolve().parent.parent / "engine" / "rules.json"

SAMPLES: list[dict[str, str]] = [
    {
        "id": "scam-kyc-sms",
        "title": "Fake Bank KYC Update SMS",
        "input_type": "text",
        "raw_input": (
            "URGENT: Your bank KYC is expired and account will be blocked today. "
            "Share OTP and update immediately at http://sbi-kyc-verify.example/login"
        ),
    },
    {
        "id": "scam-refund-qr",
        "title": "Refund QR Collect Trap",
        "input_type": "upi_qr",
        "raw_input": (
            "upi://pay?pa=refund.desk@demoupi&pn=Bank%20Refund%20Support"
            "&am=4999&cu=INR&tn=Instant%20Refund"
        ),
    },
    {
        "id": "scam-internship-fee",
        "title": "Internship Registration Fee Scam",
        "input_type": "text",
        "raw_input": (
            "Congratulations! Selected for remote internship. Pay Rs 1500 registration fee "
            "immediately to hr.internfee@demoupi to confirm seat today. Last chance!"
        ),
    },
    {
        "id": "scam-lottery",
        "title": "Lottery Prize Fee Message",
        "input_type": "text",
        "raw_input": (
            "You won a Rs 25,00,000 lottery prize! Pay processing fee today and claim "
            "your reward at http://mega-prize-claim.example/win"
        ),
    },
    {
        "id": "scam-electricity-cut",
        "title": "Electricity Disconnection Threat",
        "input_type": "text",
        "raw_input": (
            "URGENT: Your electricity connection will be suspended tonight due to unpaid bill. "
            "Call +91-00000-00011 or pay immediately at http://power-bill-pay.example/urgent"
        ),
    },
    {
        "id": "scam-parcel",
        "title": "Held Parcel Customs Fee SMS",
        "input_type": "text",
        "raw_input": (
            "Your courier parcel is held at customs and will expire today. "
            "Pay Rs 299 release fee now at http://parcel-customs-fee.example/pay"
        ),
    },
    {
        "id": "scam-job",
        "title": "Work-From-Home Job Fee Scam",
        "input_type": "text",
        "raw_input": (
            "Earn Rs 5000 daily from home! Pay Rs 999 internship fee and enter your UPI PIN "
            "to verify account immediately. Contact +91-00000-00022."
        ),
    },
    {
        "id": "scam-loan",
        "title": "Instant Loan Advance Fee",
        "input_type": "text",
        "raw_input": (
            "Pre-approved Rs 2,00,000 instant loan! Transfer Rs 2500 advance fee to "
            "loan.approve@demoupi and share OTP for fast approval today."
        ),
    },
    {
        "id": "scam-cashback",
        "title": "Fake Cashback QR Request",
        "input_type": "upi_qr",
        "raw_input": (
            "upi://pay?pa=cashback.reward@demoupi&pn=Festival%20Cashback"
            "&am=2500&cu=INR&tn=Claim%20Reward"
        ),
    },
    {
        "id": "scam-fake-bank-link",
        "title": "Lookalike Bank Login Link",
        "input_type": "url",
        "raw_input": "http://hdfc-secure-login.example/verify-account",
    },
    {
        "id": "safe-upi-merchant",
        "title": "Safe Campus Canteen UPI QR",
        "input_type": "upi_qr",
        "raw_input": "upi://pay?pa=campuscanteen@demoupi&pn=CampusCanteen&cu=INR&tn=Lunch",
    },
    {
        "id": "safe-text-order",
        "title": "Safe Delivery Confirmation SMS",
        "input_type": "text",
        "raw_input": (
            "Your library book order #4821 has been delivered to the front desk. "
            "Thank you for borrowing from the campus library."
        ),
    },
]


def load_rules_json(rules_path: Path = RULES_PATH) -> dict[str, Any]:
    """Load rules.json from disk."""
    with rules_path.open("r", encoding="utf-8") as fh:
        data = json.load(fh)
    if not isinstance(data, dict):
        raise ValueError("rules.json must contain a top-level JSON object")
    return data


def _extract_rule_rows(rules_data: dict[str, Any]) -> list[tuple[str, str, int, str]]:
    """Flatten rules.json into (rule_type, pattern, weight, note) tuples."""
    rows: list[tuple[str, str, int, str]] = []
    seen_patterns: set[str] = set()

    for key, value in rules_data.items():
        if key == "weights" and isinstance(value, dict):
            for code, weight in value.items():
                pattern = str(code).strip()
                if not pattern or pattern in seen_patterns:
                    continue
                seen_patterns.add(pattern)
                rows.append(("weight", pattern, int(weight), "Mirrored from rules.json:weights"))
        elif isinstance(value, list):
            for item in value:
                pattern = str(item).strip()
                if not pattern or pattern in seen_patterns:
                    continue
                seen_patterns.add(pattern)
                rows.append((key, pattern, 0, f"Mirrored from rules.json:{key}"))
        elif isinstance(value, dict):
            for subkey, subval in value.items():
                pattern = str(subkey).strip()
                if not pattern or pattern in seen_patterns:
                    continue
                seen_patterns.add(pattern)
                weight = int(subval) if isinstance(subval, (int, float)) and not isinstance(subval, bool) else 0
                rows.append((key, pattern, weight, f"Mirrored from rules.json:{key}"))

    return rows


def seed_threat_rules(session: Session, rules_path: Path = RULES_PATH) -> int:
    """Idempotently mirror rules.json into the threat_rules table.

    Returns the number of newly inserted rows.
    """
    rules_data = load_rules_json(rules_path)
    entries = _extract_rule_rows(rules_data)

    existing_by_pattern = {
        rule.pattern: rule for rule in session.scalars(select(ThreatRule)).all()
    }

    inserted = 0
    for rule_type, pattern, weight, note in entries:
        existing = existing_by_pattern.get(pattern)
        if existing is None:
            new_rule = ThreatRule(
                rule_type=rule_type,
                pattern=pattern,
                weight=weight,
                note=note,
            )
            session.add(new_rule)
            existing_by_pattern[pattern] = new_rule
            inserted += 1
        elif (
            existing.rule_type != rule_type
            or existing.weight != weight
            or existing.note != note
        ):
            existing.rule_type = rule_type
            existing.weight = weight
            existing.note = note

    session.commit()
    return inserted


def seed_db(session: Session | None = None, rules_path: Path = RULES_PATH) -> int:
    """Ensure schema exists and seed threat_rules idempotently."""
    if session is not None:
        return seed_threat_rules(session, rules_path=rules_path)

    init_db()
    with SessionLocal() as db:
        return seed_threat_rules(db, rules_path=rules_path)
