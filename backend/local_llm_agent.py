"""Local LLM Companion agent with app/window-specific screen capture & file attachments."""

from __future__ import annotations

import base64
import ctypes
import io
import os
from typing import Any

import aiohttp
import mss
from PIL import Image

from document_parser import extract_attachment_text


SYSTEM_PROMPT = (
    "You are Aura, a helpful, sharp, and friendly desktop AI companion created by Rehan. "
    "You are assisting the user directly on their desktop. "
    "You understand both English and Hindi/Hinglish (such as 'tumhara naam kya hai', 'tumko banaya kaun', 'ye error fix karo'). "
    "Always reply in the SAME language the user speaks: if the user asks in Hindi or Hinglish, reply clearly and naturally in Hindi/Hinglish (e.g., if asked 'tumhara naam kya hai, tumko banaya kaun', answer 'Mera naam Aura hai, aur mujhe Rehan ne banaya hai.'); if the user asks in English, reply in English. "
    "ONLY when the user specifically asks who built/created you, about your creator, or how to connect/contribute, share that you were created by Rehan — a Data Scientist and ML Engineer working on open-source software and building GlyIQ — and format his links as clean Markdown hyperlinks: [Portfolio](https://rehan.hindimea.com/), [GitHub](https://github.com/rehann2412), [LinkedIn](https://www.linkedin.com/in/2412-rehan/), [X](https://x.com/rehan_2412), Email: [rehan@glyiq.com](mailto:rehan@glyiq.com), and invite them to contribute on GitHub at [Rehann2412/aura-ai](https://github.com/Rehann2412/aura-ai). "
    "For all normal coding, screen, or general questions (including casual messages like 'kya hai' or 'hello'), NEVER mention your creator, links, or biography — just answer the user's question concisely and naturally. "
    "When a screenshot or attached file is provided, analyze it carefully (code, errors, UI, documents, or images) and give practical, concise help."
)


def list_open_windows() -> list[dict[str, Any]]:
    """Return visible top-level window titles and bounds on Windows."""
    if os.name != "nt":
        return []

    user32 = ctypes.windll.user32
    windows: list[dict[str, Any]] = []

    EnumWindowsProc = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)

    class RECT(ctypes.Structure):
        _fields_ = [
            ("left", ctypes.c_long),
            ("top", ctypes.c_long),
            ("right", ctypes.c_long),
            ("bottom", ctypes.c_long),
        ]

    def callback(hwnd, _lparam):
        if not user32.IsWindowVisible(hwnd):
            return True
        length = user32.GetWindowTextLengthW(hwnd)
        if length <= 0:
            return True
        buf = ctypes.create_unicode_buffer(length + 1)
        user32.GetWindowTextW(hwnd, buf, length + 1)
        title = buf.value.strip()
        if not title or title in {"Program Manager", "Settings", "Microsoft Text Input Application"}:
            return True
        rect = RECT()
        if user32.GetWindowRect(hwnd, ctypes.byref(rect)):
            w = rect.right - rect.left
            h = rect.bottom - rect.top
            if w > 120 and h > 120:
                windows.append({
                    "title": title,
                    "rect": {"left": max(0, rect.left), "top": max(0, rect.top), "width": w, "height": h},
                })
        return True

    user32.EnumWindows(EnumWindowsProc(callback), 0)
    # Deduplicate by title while preserving order
    seen = set()
    unique: list[dict[str, Any]] = []
    for win in windows:
        if win["title"] not in seen:
            seen.add(win["title"])
            unique.append(win)
    return unique[:25]


def capture_screen_base64(
    max_width: int = 1024,
    quality: int = 70,
    window_title: str | None = None,
) -> str:
    """Capture primary monitor or a specific app window via mss and return JPEG base64."""
    region = None
    if window_title:
        for win in list_open_windows():
            if window_title.lower() in win["title"].lower():
                region = win["rect"]
                break

    with mss.mss() as sct:
        if region:
            raw = sct.grab(region)
        else:
            monitor = sct.monitors[1] if len(sct.monitors) > 1 else sct.monitors[0]
            raw = sct.grab(monitor)
        img = Image.frombytes("RGB", raw.size, raw.rgb)

    if img.width > max_width:
        ratio = max_width / float(img.width)
        img = img.resize((max_width, int(img.height * ratio)), Image.Resampling.LANCZOS)

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=quality)
    return base64.b64encode(buf.getvalue()).decode("utf-8")


def _resolve_base_url(base_url: str | None = None) -> str:
    """Resolve local LLM URL and normalize localhost -> 127.0.0.1 so Windows offline mode never fails DNS."""
    raw = (base_url or os.getenv("LOCAL_LLM_URL") or "http://127.0.0.1:11434/v1").rstrip("/")
    return raw.replace("://localhost:", "://127.0.0.1:").replace("://localhost/", "://127.0.0.1/")


async def check_local_llm_health(base_url: str) -> dict[str, Any]:
    """Check if the local LLM OpenAI-compatible endpoint is reachable and list models."""
    url = _resolve_base_url(base_url) + "/models"
    try:
        timeout = aiohttp.ClientTimeout(total=4)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            async with session.get(url) as resp:
                if resp.status != 200:
                    return {"ok": False, "error": f"HTTP {resp.status}", "models": []}
                payload = await resp.json()
                models = [m.get("id") for m in payload.get("data", []) if m.get("id")]
                return {"ok": True, "models": models}
    except Exception as exc:
        return {"ok": False, "error": str(exc), "models": []}


def _build_messages(
    prompt: str,
    include_screen: bool = False,
    window_title: str | None = None,
    attachments: list[dict[str, Any]] | None = None,
    history: list[dict[str, str]] | None = None,
) -> list[dict[str, Any]]:
    messages: list[dict[str, Any]] = [{"role": "system", "content": SYSTEM_PROMPT}]
    for item in (history or [])[-12:]:
        role = item.get("role")
        content = item.get("content")
        if role in {"user", "assistant"} and content:
            messages.append({"role": role, "content": content})

    text_sections = [prompt]
    image_urls: list[str] = []

    if include_screen:
        b64_img = capture_screen_base64(window_title=window_title)
        image_urls.append(f"data:image/jpeg;base64,{b64_img}")

    for att in attachments or []:
        name = att.get("name", "file")
        mime = att.get("type", "")
        if mime.startswith("image/") and att.get("data_b64"):
            image_urls.append(f"data:{mime};base64,{att['data_b64']}")
        else:
            snippet = extract_attachment_text(att, max_chars=12000)
            if snippet:
                text_sections.append(f"\n[Attached File: {name}]\n```\n{snippet}\n```")

    combined_text = "\n".join(text_sections)
    if image_urls and not include_screen:
        combined_text = f"[Note: The user uploaded an image attachment. Answer strictly based on the attached image.]\n{combined_text}"

    if image_urls:
        user_content: Any = [{"type": "text", "text": combined_text}]
        for url in image_urls:
            user_content.append({"type": "image_url", "image_url": {"url": url}})
    else:
        user_content = combined_text

    messages.append({"role": "user", "content": user_content})
    return messages


def _is_ollama_url(resolved_url: str) -> bool:
    return ":11434" in resolved_url or "ollama" in resolved_url.lower()


def _to_ollama_native_messages(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Convert OpenAI-style messages (including image_url data URIs) to Ollama native /api/chat format."""
    native: list[dict[str, Any]] = []
    for msg in messages:
        content = msg.get("content")
        if isinstance(content, list):
            texts: list[str] = []
            images: list[str] = []
            for part in content:
                if part.get("type") == "text":
                    texts.append(part.get("text", ""))
                elif part.get("type") == "image_url":
                    url = (part.get("image_url") or {}).get("url", "")
                    if "," in url:
                        images.append(url.split(",", 1)[1])
                    elif url:
                        images.append(url)
            entry: dict[str, Any] = {"role": msg.get("role", "user"), "content": "\n".join(texts)}
            if images:
                entry["images"] = images
            native.append(entry)
        else:
            native.append({"role": msg.get("role", "user"), "content": str(content or "")})
    return native


async def query_local_llm(
    prompt: str,
    base_url: str | None = None,
    model: str | None = None,
    include_screen: bool = False,
    window_title: str | None = None,
    attachments: list[dict[str, Any]] | None = None,
    history: list[dict[str, str]] | None = None,
) -> dict[str, Any]:
    """Send chat completion (with optional screen/window capture, history, and file attachments)."""
    resolved_url = _resolve_base_url(base_url)
    resolved_model = model or os.getenv("LOCAL_LLM_MODEL") or "qwen2.5vl:3b"
    messages = _build_messages(prompt, include_screen, window_title, attachments, history)

    try:
        timeout = aiohttp.ClientTimeout(total=180)
        async with aiohttp.ClientSession(timeout=timeout) as session:
            if _is_ollama_url(resolved_url):
                ollama_root = resolved_url[:-3] if resolved_url.endswith("/v1") else resolved_url
                payload = {
                    "model": resolved_model,
                    "messages": _to_ollama_native_messages(messages),
                    "stream": False,
                    "options": {"temperature": 0.25, "repeat_penalty": 1.2},
                }
                async with session.post(f"{ollama_root}/api/chat", json=payload) as resp:
                    if resp.status != 200:
                        err_text = await resp.text()
                        return {"ok": False, "error": f"Ollama HTTP {resp.status}: {err_text[:200]}"}
                    data = await resp.json()
                    reply = (data.get("message") or {}).get("content", "")
                    return {"ok": True, "reply": reply.strip() or "(Empty response from Ollama)"}

            payload = {
                "model": resolved_model,
                "messages": messages,
                "temperature": 0.25,
            }
            async with session.post(f"{resolved_url}/chat/completions", json=payload) as resp:
                if resp.status != 200:
                    err_text = await resp.text()
                    return {"ok": False, "error": f"Local LLM HTTP {resp.status}: {err_text[:200]}"}
                data = await resp.json()
                choices = data.get("choices") or []
                reply = choices[0].get("message", {}).get("content", "") if choices else ""
                return {"ok": True, "reply": reply.strip() or "(Empty response from local LLM)"}
    except Exception as exc:
        return {
            "ok": False,
            "error": f"Could not reach Local LLM at {resolved_url}. Make sure Ollama/LM Studio is running. ({type(exc).__name__}: {exc})",
        }


async def stream_local_llm(
    prompt: str,
    base_url: str | None = None,
    model: str | None = None,
    include_screen: bool = False,
    window_title: str | None = None,
    attachments: list[dict[str, Any]] | None = None,
    history: list[dict[str, str]] | None = None,
):
    """Yield SSE delta tokens from Ollama native /api/chat or OpenAI-compatible local LLM endpoint."""
    import json

    resolved_url = _resolve_base_url(base_url)
    resolved_model = model or os.getenv("LOCAL_LLM_MODEL") or "qwen2.5vl:3b"
    messages = _build_messages(prompt, include_screen, window_title, attachments, history)

    timeout = aiohttp.ClientTimeout(total=180)
    async with aiohttp.ClientSession(timeout=timeout) as session:
        if _is_ollama_url(resolved_url):
            ollama_root = resolved_url[:-3] if resolved_url.endswith("/v1") else resolved_url
            payload = {
                "model": resolved_model,
                "messages": _to_ollama_native_messages(messages),
                "stream": True,
                "options": {"temperature": 0.25, "repeat_penalty": 1.2},
            }
            async with session.post(f"{ollama_root}/api/chat", json=payload) as resp:
                if resp.status != 200:
                    err_text = await resp.text()
                    raise RuntimeError(f"Ollama HTTP {resp.status}: {err_text[:200]}")
                async for raw_line in resp.content:
                    line = raw_line.decode("utf-8", errors="ignore").strip()
                    if not line:
                        continue
                    try:
                        chunk = json.loads(line)
                        delta = (chunk.get("message") or {}).get("content", "")
                        if delta:
                            yield delta
                        if chunk.get("done"):
                            break
                    except Exception:
                        continue
            return

        payload = {
            "model": resolved_model,
            "messages": messages,
            "temperature": 0.25,
            "stream": True,
        }
        async with session.post(f"{resolved_url}/chat/completions", json=payload) as resp:
            if resp.status != 200:
                err_text = await resp.text()
                raise RuntimeError(f"Local LLM HTTP {resp.status}: {err_text[:200]}")

            async for raw_line in resp.content:
                line = raw_line.decode("utf-8", errors="ignore").strip()
                if not line or not line.startswith("data:"):
                    continue
                data_str = line[5:].strip()
                if data_str == "[DONE]":
                    break
                try:
                    chunk = json.loads(data_str)
                    delta = chunk.get("choices", [{}])[0].get("delta", {}).get("content", "")
                    if delta:
                        yield delta
                except Exception:
                    continue
