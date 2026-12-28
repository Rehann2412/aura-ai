"""Safe, offline Markdown Skill Pack loader for Aura AI (skills/<name>/SKILL.md)."""

from __future__ import annotations

import re
import sys
from pathlib import Path
from typing import Any


def _resolve_default_skills_dir() -> Path:
    if getattr(sys, "frozen", False):
        exe_parent = Path(sys.executable).resolve().parent
        # electron-builder extraResources puts skills next to resources/backend/aura-backend.exe
        for candidate in (
            exe_parent.parent / "skills",
            Path(getattr(sys, "_MEIPASS", exe_parent)) / "skills",
        ):
            if candidate.is_dir():
                return candidate
    return Path(__file__).resolve().parent.parent / "skills"


_DEFAULT_SKILLS_DIR = _resolve_default_skills_dir()
_SKILL_NAME_RE = re.compile(r"^[a-z0-9][a-z0-9_-]{0,48}$")
_SLASH_RE = re.compile(r"^/([a-z0-9][a-z0-9_-]{0,48})(?:\s+(.*))?$", re.IGNORECASE | re.DOTALL)


def _parse_frontmatter(raw_text: str) -> tuple[dict[str, str], str]:
    """Parse minimal YAML frontmatter (key: value) and return (meta, markdown_body)."""
    text = (raw_text or "").replace("\r\n", "\n")
    if not text.startswith("---\n"):
        return {}, text.strip()
    end_idx = text.find("\n---\n", 4)
    if end_idx == -1:
        return {}, text.strip()
    header = text[4:end_idx]
    body = text[end_idx + 5 :].strip()
    meta: dict[str, str] = {}
    for line in header.splitlines():
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        key = k.strip().lower()
        val = v.strip().strip('"').strip("'")
        if key and val:
            meta[key] = val
    return meta, body


def list_skills(skills_dir: Path | None = None) -> list[dict[str, str]]:
    """Return metadata for all valid installed skills under skills/<name>/SKILL.md."""
    base = (skills_dir or _DEFAULT_SKILLS_DIR).resolve()
    if not base.exists() or not base.is_dir():
        return []
    items: list[dict[str, str]] = []
    for entry in sorted(base.iterdir()):
        if not entry.is_dir() or not _SKILL_NAME_RE.match(entry.name):
            continue
        skill_file = (entry / "SKILL.md").resolve()
        if not skill_file.is_relative_to(base) or not skill_file.is_file():
            continue
        try:
            meta, _body = _parse_frontmatter(skill_file.read_text(encoding="utf-8"))
        except Exception:
            continue
        name = meta.get("name", entry.name).strip().lower()
        if not _SKILL_NAME_RE.match(name):
            name = entry.name
        items.append({
            "id": entry.name,
            "name": name,
            "description": meta.get("description", "Custom Aura AI skill"),
        })
    return items


def load_skill(skill_id: str, skills_dir: Path | None = None) -> dict[str, Any] | None:
    """Safely load a skill's metadata and Markdown instructions by directory id."""
    clean_id = (skill_id or "").strip().lower()
    if not _SKILL_NAME_RE.match(clean_id):
        return None
    base = (skills_dir or _DEFAULT_SKILLS_DIR).resolve()
    skill_file = (base / clean_id / "SKILL.md").resolve()
    if not skill_file.is_relative_to(base) or not skill_file.is_file():
        return None
    try:
        meta, body = _parse_frontmatter(skill_file.read_text(encoding="utf-8"))
    except Exception:
        return None
    if not body:
        return None
    return {
        "id": clean_id,
        "name": meta.get("name", clean_id),
        "description": meta.get("description", ""),
        "instructions": body[:6000],
    }


def resolve_skill_for_prompt(
    prompt: str,
    explicit_skill: str | None = None,
    skills_dir: Path | None = None,
) -> tuple[str, dict[str, Any] | None]:
    """Resolve either an explicit skill id or a leading /skill-name slash command."""
    raw = prompt or ""
    if raw.startswith("/"):
        match = _SLASH_RE.match(raw.strip())
        if match:
            candidate_id = match.group(1).lower()
            remainder = (match.group(2) or "").strip()
            skill = load_skill(candidate_id, skills_dir=skills_dir)
            if skill:
                return (remainder or f"Run the {skill['name']} skill."), skill

    if explicit_skill:
        skill = load_skill(explicit_skill, skills_dir=skills_dir)
        if skill:
            return raw, skill

    return raw, None
