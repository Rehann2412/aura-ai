"""Safe, 100% local, persistent global user memory manager for Aura AI.

Stores explicit user facts/preferences in backend/memory_store.json (gitignored),
with atomic writes, deduplication, length caps, and obvious secret filtering.
"""

from __future__ import annotations

import json
import os
import re
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DEFAULT_MEMORY_FILE = Path(__file__).resolve().parent / "memory_store.json"
MAX_MEMORIES = 100
MAX_MEMORY_CHARS = 300

_SECRET_RE = re.compile(
    r"(sk-[a-zA-Z0-9_-]{12,}|ghp_[a-zA-Z0-9]{16,}|AIza[0-9A-Za-z_-]{20,}|"
    r"api[_-]?key\s*[:=]\s*\S+|password\s*[:=]\s*\S+|secret\s*[:=]\s*\S+)",
    re.IGNORECASE,
)

_REMEMBER_RE = re.compile(
    r"^(?:please\s+)?(?:remember(?:\s+that)?|save\s+memory(?:\s*:)?|yaad\s+rakho(?:\s+ki)?|yaad\s+rakhna(?:\s+ki)?)\s+(.+)$",
    re.IGNORECASE | re.DOTALL,
)

_FORGET_RE = re.compile(
    r"^(?:please\s+)?(?:forget(?:\s+about)?|bhool\s+jao|bhul\s+jao|delete\s+memory)\s+(.+)$",
    re.IGNORECASE | re.DOTALL,
)


def _resolve_path(path: Path | None = None) -> Path:
    return (path or DEFAULT_MEMORY_FILE).resolve()


def _read_store(path: Path | None = None) -> list[dict[str, Any]]:
    target = _resolve_path(path)
    if not target.exists():
        return []
    try:
        data = json.loads(target.read_text(encoding="utf-8"))
        if isinstance(data, list):
            return [item for item in data if isinstance(item, dict) and item.get("text")]
    except Exception:
        return []
    return []


def _write_store(items: list[dict[str, Any]], path: Path | None = None) -> None:
    target = _resolve_path(path)
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(target.suffix + ".tmp")
    tmp.write_text(json.dumps(items, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, target)


def list_memories(path: Path | None = None) -> list[dict[str, Any]]:
    """Return all saved memories (newest first)."""
    items = _read_store(path)
    return list(reversed(items))


def add_memory(text: str, path: Path | None = None) -> dict[str, Any]:
    """Validate and save a single memory entry. Raises ValueError on invalid/secret input."""
    cleaned = " ".join((text or "").strip().split())
    if not cleaned:
        raise ValueError("Memory text cannot be empty.")
    if len(cleaned) > MAX_MEMORY_CHARS:
        cleaned = cleaned[:MAX_MEMORY_CHARS].rstrip()
    if _SECRET_RE.search(cleaned):
        raise ValueError("Refused to save memory containing what looks like a secret or API key.")

    items = _read_store(path)
    lower = cleaned.lower()
    for existing in items:
        if str(existing.get("text", "")).strip().lower() == lower:
            return existing

    entry = {
        "id": uuid.uuid4().hex[:10],
        "text": cleaned,
        "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
    items.append(entry)
    if len(items) > MAX_MEMORIES:
        items = items[-MAX_MEMORIES:]
    _write_store(items, path)
    return entry


def delete_memory(memory_id: str, path: Path | None = None) -> bool:
    """Delete a memory entry by id. Returns True if removed."""
    clean_id = (memory_id or "").strip()
    if not clean_id:
        return False
    items = _read_store(path)
    filtered = [item for item in items if item.get("id") != clean_id]
    if len(filtered) == len(items):
        return False
    _write_store(filtered, path)
    return True


def clear_memories(path: Path | None = None) -> int:
    """Clear all saved memories and return how many were removed."""
    items = _read_store(path)
    count = len(items)
    if count:
        _write_store([], path)
    return count


def format_memories_for_prompt(path: Path | None = None, max_chars: int = 1500) -> str:
    """Format saved memories as a compact system-prompt block for local LLMs."""
    items = _read_store(path)
    if not items:
        return ""
    lines: list[str] = [
        "[User Memory — facts & preferences explicitly saved by the user; use naturally when relevant:]"
    ]
    used = len(lines[0])
    # Include newest memories first up to budget
    for item in reversed(items):
        line = f"- {item.get('text', '').strip()}"
        if not line or line == "-":
            continue
        if used + len(line) + 1 > max_chars:
            break
        lines.append(line)
        used += len(line) + 1
    return "\n".join(lines) if len(lines) > 1 else ""


def handle_memory_command(prompt: str, path: Path | None = None) -> tuple[bool, str]:
    """Handle explicit 'remember ...' / 'yaad rakho ...' / 'forget ...' / 'bhool jao ...' commands."""
    raw = (prompt or "").strip()
    if not raw:
        return False, ""

    rem_match = _REMEMBER_RE.match(raw)
    if rem_match:
        fact = rem_match.group(1).strip().strip('"').strip("'")
        try:
            entry = add_memory(fact, path=path)
            return True, f"Saved to local memory: **{entry['text']}**"
        except ValueError as exc:
            return True, f"Could not save memory: {exc}"

    fgt_match = _FORGET_RE.match(raw)
    if fgt_match:
        query = fgt_match.group(1).strip().strip('"').strip("'").lower()
        if not query:
            return True, "Please tell me which memory to forget."
        items = _read_store(path)
        kept = [item for item in items if query not in str(item.get("text", "")).lower()]
        removed = len(items) - len(kept)
        if removed == 0:
            return True, f"No saved memory matched `{query}`."
        _write_store(kept, path)
        return True, f"Removed {removed} matching memory item(s)."

    return False, ""
