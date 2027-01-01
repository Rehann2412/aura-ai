"""Zero-dependency unit tests for core Aura AI backend modules.

Covers local_voice_agent.py (with numpy/pyaudio stubs), memory_manager.py,
skills_manager.py, and document_parser.py mesh/safety paths so CI runs cleanly
with only standard pytest installed.
"""

from __future__ import annotations

import base64
import importlib.util
import io
import os
import struct
import sys
import types
import wave
import zipfile
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
BACKEND_DIR = ROOT / "backend"
SKILLS_DIR = ROOT / "skills"


def _load_module(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _load_voice_agent(monkeypatch: pytest.MonkeyPatch):
    """Load backend/local_voice_agent.py without requiring real numpy or pyaudio."""
    fake_numpy = types.ModuleType("numpy")
    fake_numpy.int16 = int
    fake_numpy.float32 = float
    fake_numpy.frombuffer = lambda *args, **kwargs: []
    fake_numpy.sqrt = lambda x: x
    fake_numpy.mean = lambda x: 0.0

    fake_pyaudio = types.ModuleType("pyaudio")
    fake_pyaudio.paInt16 = 8
    fake_pyaudio.PyAudio = lambda: None

    monkeypatch.setitem(sys.modules, "numpy", fake_numpy)
    monkeypatch.setitem(sys.modules, "pyaudio", fake_pyaudio)
    return _load_module("local_voice_agent_test", BACKEND_DIR / "local_voice_agent.py")


# ---------------------------------------------------------------------------
# local_voice_agent.py
# ---------------------------------------------------------------------------


def test_voice_agent_configure_and_status_fallback(monkeypatch: pytest.MonkeyPatch):
    mod = _load_voice_agent(monkeypatch)
    monkeypatch.setattr(mod, "is_tinyasr_available", lambda: False)

    agent = mod.LocalVoiceAgent(engine="invalid-engine", language=" HI ")
    assert agent.engine == "faster-whisper"
    assert agent.language == "hi"

    agent._tinyasr_model = object()
    status = agent.configure(engine="tinyasr", language="EN")
    assert status == {
        "engine": "tinyasr",
        "effective_engine": "faster-whisper",
        "language": "en",
        "tinyasr_available": False,
        "fallback_active": True,
    }
    assert agent._tinyasr_model is None

    # Unsupported engine names must be ignored
    status_after_bad = agent.configure(engine="nonexistent")
    assert status_after_bad["engine"] == "tinyasr"


def test_voice_agent_status_when_tinyasr_available(monkeypatch: pytest.MonkeyPatch):
    mod = _load_voice_agent(monkeypatch)
    monkeypatch.setattr(mod, "is_tinyasr_available", lambda: True)

    agent = mod.LocalVoiceAgent(engine="tinyasr", language="en")
    status = agent.get_status()
    assert status["effective_engine"] == "tinyasr"
    assert status["tinyasr_available"] is True
    assert status["fallback_active"] is False


def test_voice_agent_ensure_model_falls_back_to_faster_whisper(monkeypatch: pytest.MonkeyPatch):
    mod = _load_voice_agent(monkeypatch)
    monkeypatch.setattr(mod, "is_tinyasr_available", lambda: False)

    fake_whisper_mod = types.ModuleType("faster_whisper")

    class FakeWhisperModel:
        def __init__(self, model_size: str, device: str, compute_type: str):
            self.args = (model_size, device, compute_type)

    fake_whisper_mod.WhisperModel = FakeWhisperModel
    monkeypatch.setitem(sys.modules, "faster_whisper", fake_whisper_mod)

    agent = mod.LocalVoiceAgent(model_size="tiny", engine="tinyasr")
    engine, model = agent._ensure_model()
    assert engine == "faster-whisper"
    assert model.args == ("tiny", "cpu", "int8")


def test_voice_agent_transcribe_with_tinyasr_cleans_temp_wav(monkeypatch: pytest.MonkeyPatch):
    mod = _load_voice_agent(monkeypatch)
    agent = mod.LocalVoiceAgent(engine="tinyasr", language="en")
    seen_paths: list[str] = []

    class FakeTinyModel:
        def transcribe(self, wav_path: str, language: str = "en"):
            seen_paths.append(wav_path)
            assert os.path.exists(wav_path)
            assert language == "en"
            with wave.open(wav_path, "rb") as wf:
                assert wf.getnchannels() == 1
                assert wf.getsampwidth() == 2
                assert wf.getframerate() == 16000
            return types.SimpleNamespace(text="  namaste aura  ")

    pcm_bytes = b"\x00\x00" * 1600
    result = agent._transcribe_with_tinyasr(FakeTinyModel(), pcm_bytes, rate=16000)
    assert result == "namaste aura"
    assert len(seen_paths) == 1
    assert not os.path.exists(seen_paths[0])


# ---------------------------------------------------------------------------
# memory_manager.py
# ---------------------------------------------------------------------------


def test_memory_crud_dedup_and_truncation(tmp_path: Path):
    mem = _load_module("memory_manager_test", BACKEND_DIR / "memory_manager.py")
    store = tmp_path / "memory_store.json"

    first = mem.add_memory("  I prefer   Hinglish explanations  ", path=store)
    dup = mem.add_memory("i prefer hinglish explanations", path=store)
    assert dup["id"] == first["id"]

    long_fact = "a" * (mem.MAX_MEMORY_CHARS + 50)
    second = mem.add_memory(long_fact, path=store)
    assert len(second["text"]) == mem.MAX_MEMORY_CHARS

    items = mem.list_memories(path=store)
    assert [m["id"] for m in items] == [second["id"], first["id"]]  # newest first

    assert mem.delete_memory("missing-id", path=store) is False
    assert mem.delete_memory(second["id"], path=store) is True
    assert mem.clear_memories(path=store) == 1
    assert mem.list_memories(path=store) == []


@pytest.mark.parametrize(
    "secret_text",
    [
        "my key is sk-1234567890abcdef",
        "token ghp_1234567890abcdef1234",
        "google AIzaSyDummyKeyValue1234567890",
        "api_key=my_super_secret",
        "password: hunter2value",
        "secret=dontsave",
    ],
)
def test_memory_rejects_secrets(tmp_path: Path, secret_text: str):
    mem = _load_module("memory_manager_test", BACKEND_DIR / "memory_manager.py")
    store = tmp_path / "memory_store.json"
    with pytest.raises(ValueError, match="secret|API key"):
        mem.add_memory(secret_text, path=store)
    assert mem.list_memories(path=store) == []


def test_memory_format_for_prompt_and_commands(tmp_path: Path):
    mem = _load_module("memory_manager_test", BACKEND_DIR / "memory_manager.py")
    store = tmp_path / "memory_store.json"

    assert mem.format_memories_for_prompt(path=store) == ""

    handled, reply = mem.handle_memory_command("yaad rakho ki mujhe dark mode pasand hai", path=store)
    assert handled is True
    assert "Saved to local memory" in reply

    handled, reply = mem.handle_memory_command("remember I build with Python", path=store)
    assert handled is True
    assert "Python" in reply

    handled, reply = mem.handle_memory_command("remember password=topsecret", path=store)
    assert handled is True
    assert "Could not save memory" in reply

    prompt_block = mem.format_memories_for_prompt(path=store, max_chars=200)
    assert "User Memory" in prompt_block
    assert "I build with Python" in prompt_block

    handled, reply = mem.handle_memory_command("bhool jao dark mode", path=store)
    assert handled is True
    assert "Removed 1" in reply

    handled, reply = mem.handle_memory_command("forget nonexistent thing", path=store)
    assert handled is True
    assert "No saved memory matched" in reply

    handled, reply = mem.handle_memory_command("what is the weather today?", path=store)
    assert handled is False
    assert reply == ""


# ---------------------------------------------------------------------------
# skills_manager.py
# ---------------------------------------------------------------------------


def test_skills_frontmatter_and_bundled_packs():
    skills = _load_module("skills_manager_test", BACKEND_DIR / "skills_manager.py")

    meta, body = skills._parse_frontmatter("---\nname: demo\ndescription: \"Test skill\"\n---\nDo X.")
    assert meta == {"name": "demo", "description": "Test skill"}
    assert body == "Do X."

    meta_none, body_none = skills._parse_frontmatter("Plain body without frontmatter")
    assert meta_none == {}
    assert body_none == "Plain body without frontmatter"

    meta_unclosed, body_unclosed = skills._parse_frontmatter("---\nname: broken\nNo closing fence")
    assert meta_unclosed == {}
    assert "name: broken" in body_unclosed

    bundled = skills.list_skills(skills_dir=SKILLS_DIR)
    assert len(bundled) >= 9
    assert all({"id", "name", "description"} <= set(item.keys()) for item in bundled)


def test_skills_loading_validation_and_resolution(tmp_path: Path):
    skills = _load_module("skills_manager_test", BACKEND_DIR / "skills_manager.py")

    valid_dir = tmp_path / "code-review"
    valid_dir.mkdir()
    (valid_dir / "SKILL.md").write_text(
        "---\nname: code-review\ndescription: Review diffs\n---\nCheck bugs carefully.",
        encoding="utf-8",
    )

    empty_dir = tmp_path / "empty-skill"
    empty_dir.mkdir()
    (empty_dir / "SKILL.md").write_text("---\nname: empty-skill\n---\n", encoding="utf-8")

    bad_dir = tmp_path / "Invalid Upper"
    bad_dir.mkdir()
    (bad_dir / "SKILL.md").write_text("---\nname: bad\n---\nShould be skipped.", encoding="utf-8")

    listed = skills.list_skills(skills_dir=tmp_path)
    assert [s["id"] for s in listed] == ["code-review", "empty-skill"]

    assert skills.load_skill("../etc", skills_dir=tmp_path) is None
    assert skills.load_skill("empty-skill", skills_dir=tmp_path) is None
    loaded = skills.load_skill("code-review", skills_dir=tmp_path)
    assert loaded and loaded["instructions"] == "Check bugs carefully."

    prompt, skill = skills.resolve_skill_for_prompt("/code-review check auth.py", skills_dir=tmp_path)
    assert prompt == "check auth.py"
    assert skill and skill["id"] == "code-review"

    prompt_only, skill_only = skills.resolve_skill_for_prompt("/code-review", skills_dir=tmp_path)
    assert prompt_only == "Run the code-review skill."
    assert skill_only and skill_only["id"] == "code-review"

    explicit_prompt, explicit_skill = skills.resolve_skill_for_prompt(
        "review this snippet", explicit_skill="code-review", skills_dir=tmp_path
    )
    assert explicit_prompt == "review this snippet"
    assert explicit_skill and explicit_skill["id"] == "code-review"

    plain_prompt, plain_skill = skills.resolve_skill_for_prompt("hello aura", skills_dir=tmp_path)
    assert plain_prompt == "hello aura"
    assert plain_skill is None


# ---------------------------------------------------------------------------
# document_parser.py
# ---------------------------------------------------------------------------


def test_document_parser_stl_ascii_binary_and_invalid():
    parser = _load_module("document_parser_core_test", BACKEND_DIR / "document_parser.py")

    ascii_stl = (
        "solid cube\n"
        "  facet normal 0 0 1\n"
        "    outer loop\n"
        "      vertex 0 0 0\n"
        "      vertex 10 0 0\n"
        "      vertex 0 5 2\n"
        "    endloop\n"
        "  endfacet\n"
        "endsolid cube\n"
    ).encode("utf-8")
    ascii_summary = parser._parse_stl(ascii_stl)
    assert "ASCII STL" in ascii_summary
    assert "Triangles: 1" in ascii_summary
    assert "10.00 x 5.00 x 2.00" in ascii_summary

    header = b"B" * 80
    tri_count = struct.pack("<I", 1)
    normal = (0.0, 0.0, 1.0)
    verts = (0.0, 0.0, 0.0, 4.0, 0.0, 0.0, 0.0, 3.0, 1.0)
    tri_bytes = struct.pack("<12fH", *(normal + verts), 0)
    bin_summary = parser._parse_stl(header + tri_count + tri_bytes)
    assert "Binary STL" in bin_summary
    assert "Triangles: 1" in bin_summary
    assert "4.00 x 3.00 x 1.00" in bin_summary

    assert "Invalid STL" in parser._parse_stl(b"short")


def test_document_parser_obj_inline_binary_and_docx_zip_bomb():
    parser = _load_module("document_parser_core_test", BACKEND_DIR / "document_parser.py")

    obj_bytes = b"v 0 0 0\nv 2 0 0\nv 0 4 6\nf 1 2 3\n"
    obj_summary = parser._parse_obj(obj_bytes)
    assert "Vertices: 3, Faces: 1" in obj_summary
    assert "2.00 x 4.00 x 6.00" in obj_summary

    face_only = parser._parse_obj(b"f 1 2 3\n")
    assert face_only == "[OBJ Mesh: 1 faces]"

    assert parser.extract_attachment_text({"text": "inline value"}) == "inline value"

    bin_b64 = base64.b64encode(b"\x01\x02\x03\x04").decode("ascii")
    bin_summary = parser.extract_attachment_text({"name": "blob.bin", "data_b64": bin_b64})
    assert "Binary file 'blob.bin' (4 bytes)" in bin_summary

    # Build a valid zip whose XML member expands past the 50 MB zip-bomb limit
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        zf.writestr("word/document.xml", b"A" * (parser.MAX_DOCX_UNCOMPRESSED_BYTES + 1024))
    assert "exceeds 50 MB" in parser._parse_docx(buf.getvalue())
