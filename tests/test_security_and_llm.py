"""Security and regression tests for Aura AI desktop hardening and LLM prompt gating.

Designed to run cleanly with standard pytest (no GPU, Ollama, or heavy native deps required).
"""

from __future__ import annotations

import ast
import importlib.util
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT / "backend"
ELECTRON_DIR = ROOT / "electron"
SRC_DIR = ROOT / "src"


def _load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _extract_safe_project_path_func():
    """Load _safe_project_path from backend/server.py without importing full server runtime."""
    source = (BACKEND_DIR / "server.py").read_text(encoding="utf-8")
    tree = ast.parse(source)
    func_node = next(
        node for node in tree.body
        if isinstance(node, ast.FunctionDef) and node.name == "_safe_project_path"
    )
    mod = ast.Module(body=[func_node], type_ignores=[])
    namespace = {"Path": Path}
    exec(compile(mod, str(BACKEND_DIR / "server.py"), "exec"), namespace)
    return namespace["_safe_project_path"]


def test_safe_project_path_blocks_traversal_and_invalid_names(tmp_path: Path):
    safe_project_path = _extract_safe_project_path_func()
    for bad in ("../etc", r"..\Windows", "a/b", "..", "", "foo\x00bar", "valid/../evil", ".hidden"):
        name, resolved = safe_project_path(tmp_path, bad)
        assert name is None and resolved is None, f"Should have rejected: {bad!r}"


def test_safe_project_path_allows_valid_names(tmp_path: Path):
    safe_project_path = _extract_safe_project_path_func()
    for good in ("default", "my-project_1", "Client Work 2026"):
        name, resolved = safe_project_path(tmp_path, good)
        assert name == good
        assert resolved is not None
        assert resolved.is_relative_to(tmp_path.resolve())


def test_document_parser_rejects_oversized_base64_attachment():
    parser = _load_module("document_parser_test", BACKEND_DIR / "document_parser.py")
    oversized = "A" * ((parser.MAX_ATTACHMENT_BYTES * 4 // 3) + 100)
    result = parser.extract_attachment_text({"name": "huge.txt", "data_b64": oversized})
    assert "exceeds 20 MB" in result


def test_document_parser_allows_small_text_attachment():
    import base64

    parser = _load_module("document_parser_test", BACKEND_DIR / "document_parser.py")
    payload = base64.b64encode(b"hello aura").decode("ascii")
    result = parser.extract_attachment_text({"name": "note.txt", "data_b64": payload})
    assert result == "hello aura"


def test_creator_prompt_gating_regex():
    source = (BACKEND_DIR / "local_llm_agent.py").read_text(encoding="utf-8")
    tree = ast.parse(source)
    assign = next(
        node for node in tree.body
        if isinstance(node, ast.Assign)
        and any(isinstance(t, ast.Name) and t.id == "_CREATOR_QUERY_RE" for t in node.targets)
    )
    namespace = {"re": re}
    exec(compile(ast.Module(body=[assign], type_ignores=[]), "local_llm_agent.py", "exec"), namespace)
    creator_re = namespace["_CREATOR_QUERY_RE"]

    # Normal prompts must NOT trigger creator context injection
    for normal in ("hii", "what is 2 + 2?", "python list kya hai?", "hindi me essay likho"):
        assert creator_re.search(normal) is None, f"False positive on: {normal!r}"

    # Creator / identity / model / open-source questions MUST trigger grounded facts
    for creator_q in (
        "who built you?",
        "who is crated you",
        "tumko banaya kaun?",
        "is open source",
        "whats your model?",
        "is it ollama?",
        "you know rehan?",
        "why your name is aura?",
        "how can I contribute?",
        "github link",
    ):
        assert creator_re.search(creator_q) is not None, f"Missed creator query: {creator_q!r}"


def test_electron_security_hardening_settings():
    main_js = (ELECTRON_DIR / "main.js").read_text(encoding="utf-8")
    preload_js = (ELECTRON_DIR / "preload.js").read_text(encoding="utf-8")

    assert "nodeIntegration: false" in main_js
    assert "contextIsolation: true" in main_js
    assert "sandbox: true" in main_js
    assert "webSecurity: true" in main_js
    assert "nodeIntegration: true" not in main_js
    assert "contextIsolation: false" not in main_js
    assert "will-navigate" in main_js
    assert "AURA_AUTH_TOKEN" in main_js

    assert "contextBridge.exposeInMainWorld('auraDesktop'" in preload_js
    assert "SEND_CHANNELS" in preload_js
    assert "INVOKE_CHANNELS" in preload_js


def test_no_direct_electron_require_in_renderer_src():
    offenders = []
    for path in SRC_DIR.rglob("*"):
        if path.suffix in {".js", ".jsx", ".ts", ".tsx"}:
            text = path.read_text(encoding="utf-8")
            if "require('electron')" in text or 'require("electron")' in text:
                offenders.append(str(path.relative_to(ROOT)))
    assert offenders == [], f"Direct Electron require found in renderer: {offenders}"


def test_aura_core_enforces_workspace_confinement_and_blocks_env():
    aura_core = (BACKEND_DIR / "aura_core.py").read_text(encoding="utf-8")
    assert "is_relative_to(current_project_path)" in aura_core
    assert "is_relative_to(project_root)" in aura_core
    assert '.startswith(".env")' in aura_core


def test_server_uses_constant_time_auth_token_check():
    server_py = (BACKEND_DIR / "server.py").read_text(encoding="utf-8")
    assert "hmac.compare_digest" in server_py
    assert "AURA_AUTH_TOKEN" in server_py
    assert 'host="127.0.0.1"' in server_py


def test_web_search_parses_ddg_results_and_unwraps_redirects(monkeypatch):
    import sys
    import types

    if "aiohttp" not in sys.modules:
        monkeypatch.setitem(sys.modules, "aiohttp", types.ModuleType("aiohttp"))

    ws = _load_module("web_search_test", BACKEND_DIR / "web_search.py")
    sample_html = '''
    <a class="result__a" href="//duckduckgo.com/l/?uddg=https%3A%2F%2Fexample.com%2Faura">Aura <b>AI</b> Docs</a>
    <a class="result__snippet">Local-first desktop AI companion for Windows.</a>
    <a class="result__a" href="javascript:alert(1)">Bad Link</a>
    '''
    results = ws.parse_ddg_results(sample_html, max_results=5)
    assert len(results) == 1
    assert results[0]["url"] == "https://example.com/aura"
    assert results[0]["title"] == "Aura AI Docs"
    assert "Windows" in results[0]["snippet"]
    ctx = ws.format_search_context("aura ai", results)
    assert "[Aura AI Docs](https://example.com/aura)" in ctx


def test_skills_manager_lists_starter_skills():
    sm = _load_module("skills_manager_test", BACKEND_DIR / "skills_manager.py")
    skills = sm.list_skills()
    ids = {s["id"] for s in skills}
    expected = {
        "code-review",
        "debug-helper",
        "hinglish-writer",
        "study-tutor",
        "daily-planner",
        "fullstack-coder",
        "ui-ux-designer",
        "app-designer",
        "system-architect",
    }
    assert expected.issubset(ids), f"Missing starter skills: {expected - ids}"
    for skill in skills:
        assert skill["name"]
        assert skill["description"]


def test_skills_manager_resolves_slash_command_and_blocks_traversal():
    sm = _load_module("skills_manager_test", BACKEND_DIR / "skills_manager.py")

    cleaned, skill = sm.resolve_skill_for_prompt("/debug-helper fix this error")
    assert cleaned == "fix this error"
    assert skill is not None
    assert skill["id"] == "debug-helper"
    assert len(skill["instructions"]) > 20

    cleaned_explicit, skill_explicit = sm.resolve_skill_for_prompt(
        "plan my day", explicit_skill="daily-planner"
    )
    assert cleaned_explicit == "plan my day"
    assert skill_explicit is not None
    assert skill_explicit["id"] == "daily-planner"

    for bad in ("../etc/passwd", r"..\Windows", "a/b", "..", "", ".hidden", "foo\x00bar"):
        assert sm.load_skill(bad) is None, f"Should have rejected skill id: {bad!r}"


def test_local_llm_merges_active_skill_into_single_system_message(monkeypatch):
    import sys
    import types

    for mod_name in ("aiohttp", "mss", "PIL", "PIL.Image"):
        if mod_name not in sys.modules:
            monkeypatch.setitem(sys.modules, mod_name, types.ModuleType(mod_name))
    if not hasattr(sys.modules["PIL"], "Image"):
        monkeypatch.setattr(sys.modules["PIL"], "Image", sys.modules["PIL.Image"], raising=False)

    if str(BACKEND_DIR) not in sys.path:
        sys.path.insert(0, str(BACKEND_DIR))
    agent = _load_module("local_llm_agent_test", BACKEND_DIR / "local_llm_agent.py")
    msgs = agent._build_messages("/system-architect design a todo app")
    assert len(msgs) == 2, f"Expected 1 system + 1 user message, got {len(msgs)}"
    assert msgs[0]["role"] == "system"
    assert "[Active Skill: system-architect]" in msgs[0]["content"]
    assert "Architecture Overview" in msgs[0]["content"]
    assert msgs[1] == {"role": "user", "content": "design a todo app"}


def test_memory_manager_crud_dedup_and_secret_rejection(tmp_path: Path):
    mm = _load_module("memory_manager_test", BACKEND_DIR / "memory_manager.py")
    store = tmp_path / "memory_store.json"

    entry = mm.add_memory("Mera naam Rehan hai", path=store)
    dup = mm.add_memory("mera naam rehan hai", path=store)
    assert dup["id"] == entry["id"]
    assert len(mm.list_memories(path=store)) == 1

    mm.add_memory("I prefer FastAPI and React", path=store)
    block = mm.format_memories_for_prompt(path=store)
    assert "[User Memory" in block
    assert "Rehan" in block
    assert "FastAPI" in block

    # Secret patterns must be refused
    for bad in ("api_key=sk-1234567890abcdef", "sk-abcdefghijklmnop", "ghp_1234567890abcdef1234", "password=hunter2"):
        try:
            mm.add_memory(bad, path=store)
            assert False, f"Should have rejected secret: {bad!r}"
        except ValueError:
            pass

    assert mm.delete_memory(entry["id"], path=store) is True
    assert len(mm.list_memories(path=store)) == 1
    assert mm.clear_memories(path=store) == 1
    assert mm.list_memories(path=store) == []


def test_memory_manager_handles_english_and_hinglish_commands(tmp_path: Path):
    mm = _load_module("memory_manager_test", BACKEND_DIR / "memory_manager.py")
    store = tmp_path / "memory_store.json"

    handled, reply = mm.handle_memory_command("yaad rakho mera favorite editor VS Code hai", path=store)
    assert handled is True
    assert "VS Code" in reply

    handled2, reply2 = mm.handle_memory_command("Remember I use Windows 11", path=store)
    assert handled2 is True
    assert "Windows 11" in reply2
    assert len(mm.list_memories(path=store)) == 2

    handled3, reply3 = mm.handle_memory_command("bhool jao VS Code", path=store)
    assert handled3 is True
    assert "Removed 1" in reply3
    assert len(mm.list_memories(path=store)) == 1

    handled4, _ = mm.handle_memory_command("what is FastAPI?", path=store)
    assert handled4 is False


def test_document_parser_docx_zip_bomb_guard():
    parser = _load_module("document_parser_test", BACKEND_DIR / "document_parser.py")
    assert hasattr(parser, "MAX_DOCX_UNCOMPRESSED_BYTES")
    assert parser.MAX_DOCX_UNCOMPRESSED_BYTES <= 50 * 1024 * 1024
    source = (BACKEND_DIR / "document_parser.py").read_text(encoding="utf-8")
    assert "total_uncompressed > MAX_DOCX_UNCOMPRESSED_BYTES" in source


def test_web_agent_blocks_unconfirmed_and_unsafe_schemes():
    source = (BACKEND_DIR / "web_agent.py").read_text(encoding="utf-8")
    assert "Auto-acknowledging to proceed" not in source
    assert "Confirmation required:" in source
    assert 'startswith(("http://", "https://"))' in source


def test_server_control_kasa_validates_action_and_private_ip():
    source = (BACKEND_DIR / "server.py").read_text(encoding="utf-8")
    assert 'if action not in {"on", "off", "brightness", "color"}:' in source
    assert "if not ip_obj.is_private:" in source


def test_authenticator_centered_strict_threshold_and_consecutive_liveness():
    source = (BACKEND_DIR / "authenticator.py").read_text(encoding="utf-8")
    assert "threshold=0.04" in source
    assert "np.mean(pts1, axis=0)" in source
    assert "required_matches = 5" in source
    assert "np.allclose(current_landmarks, prev_landmarks" in source


def test_electron_verifies_aura_backend_identity_before_reuse():
    main_js = (ELECTRON_DIR / "main.js").read_text(encoding="utf-8")
    assert "parsed.service === 'Aura AI Backend'" in main_js
    assert "isAuraBackend && !app.isPackaged" in main_js


def test_local_voice_agent_tinyasr_optional_and_safe_fallback(monkeypatch):
    import sys
    import types

    for mod_name in ("numpy", "pyaudio"):
        if mod_name not in sys.modules:
            monkeypatch.setitem(sys.modules, mod_name, types.ModuleType(mod_name))

    lva = _load_module("local_voice_agent_test", BACKEND_DIR / "local_voice_agent.py")
    agent = lva.LocalVoiceAgent(engine="faster-whisper", language="en")
    assert agent.get_status()["effective_engine"] == "faster-whisper"

    status = agent.configure(engine="tinyasr", language="hi")
    assert status["engine"] == "tinyasr"
    assert status["language"] == "hi"
    if not status["tinyasr_available"]:
        assert status["fallback_active"] is True
        assert status["effective_engine"] == "faster-whisper"
    else:
        assert status["effective_engine"] == "tinyasr"


def test_server_offline_tts_fallback_uses_safe_env_vars():
    source = (BACKEND_DIR / "server.py").read_text(encoding="utf-8")
    assert "def _synthesize_offline_wav(" in source
    assert 'env["AURA_TTS_TEXT"] = clean' in source
    assert 'env["AURA_TTS_OUT"] = tmp_path' in source
    assert '"engine": "offline-sapi"' in source
    assert '"mime": "audio/wav"' in source
