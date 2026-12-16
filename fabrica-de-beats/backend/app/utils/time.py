from __future__ import annotations

from datetime import datetime, timezone


def utcnow() -> datetime:
    """Data/hora atual com fuso UTC (nunca use datetime ingênuo)."""
    return datetime.now(timezone.utc)
