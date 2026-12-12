from datetime import datetime, timezone
from typing import Any


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def chunks(items: list[Any], size: int = 500) -> list[list[Any]]:
    """split a list into batches, mostly to stay under postgres parameter limits"""
    return [items[start:start + size] for start in range(0, len(items), size)]
