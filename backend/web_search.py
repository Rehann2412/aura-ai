"""Lightweight, zero-API-key live web search using DuckDuckGo HTML endpoint."""

from __future__ import annotations

import html
import re
from typing import Any
from urllib.parse import parse_qs, unquote, urlparse

import aiohttp

_RESULT_BLOCK_RE = re.compile(
    r'<a[^>]*class="result__a"[^>]*href="(?P<href>[^"]+)"[^>]*>(?P<title>.*?)</a>'
    r'(?:.*?<a[^>]*class="result__snippet"[^>]*>(?P<snippet>.*?)</a>)?',
    re.IGNORECASE | re.DOTALL,
)
_TAG_RE = re.compile(r"<[^>]+>")


def _clean_text(raw: str) -> str:
    stripped = _TAG_RE.sub("", raw or "")
    unescaped = html.unescape(stripped)
    return re.sub(r"\s+", " ", unescaped).strip()


def _unwrap_ddg_url(href: str) -> str:
    raw = html.unescape(href or "").strip()
    if raw.startswith("//"):
        raw = f"https:{raw}"
    parsed = urlparse(raw)
    if "duckduckgo.com" in parsed.netloc and parsed.path.startswith("/l/"):
        qs = parse_qs(parsed.query)
        target = qs.get("uddg", [""])[0]
        if target:
            return unquote(target)
    return raw


def parse_ddg_results(page_html: str, max_results: int = 5) -> list[dict[str, str]]:
    """Extract clean title/url/snippet entries from DuckDuckGo HTML search response."""
    results: list[dict[str, str]] = []
    seen_urls: set[str] = set()
    for match in _RESULT_BLOCK_RE.finditer(page_html or ""):
        url = _unwrap_ddg_url(match.group("href"))
        if not url.startswith(("http://", "https://")) or url in seen_urls:
            continue
        title = _clean_text(match.group("title"))
        snippet = _clean_text(match.group("snippet") or "")
        if not title:
            continue
        seen_urls.add(url)
        results.append({"title": title, "url": url, "snippet": snippet})
        if len(results) >= max_results:
            break
    return results


def format_search_context(query: str, results: list[dict[str, str]]) -> str:
    """Format web search results into a concise grounding block for the LLM."""
    if not results:
        return f"[Web Search for '{query}': No live results found.]"
    lines = [
        f"[Live Web Search Results for '{query}']",
        "Use these results to answer accurately with up-to-date facts, and cite relevant URLs as Markdown links when helpful.",
    ]
    for idx, item in enumerate(results, start=1):
        snippet = f" — {item['snippet']}" if item["snippet"] else ""
        lines.append(f"{idx}. [{item['title']}]({item['url']}){snippet}")
    return "\n".join(lines)


async def search_web_ddg(query: str, max_results: int = 5, timeout_s: float = 8.0) -> list[dict[str, str]]:
    """Perform an async live search via DuckDuckGo HTML endpoint (no API key required)."""
    clean_query = (query or "").strip()
    if not clean_query:
        return []

    headers = {
        "User-Agent": (
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
            "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        ),
        "Accept-Language": "en-US,en;q=0.9,hi;q=0.8",
    }
    timeout = aiohttp.ClientTimeout(total=timeout_s)
    async with aiohttp.ClientSession(timeout=timeout, headers=headers) as session:
        async with session.get(
            "https://html.duckduckgo.com/html/",
            params={"q": clean_query},
        ) as resp:
            if resp.status != 200:
                return []
            page_html = await resp.text(errors="ignore")
            return parse_ddg_results(page_html, max_results=max_results)
