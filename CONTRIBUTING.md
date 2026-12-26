# Contributing to Aura AI

Thank you for your interest in contributing to **Aura AI**!

## Development Setup (Local-First)

1. **Install Ollama** (recommended for 100% local offline chat & vision):
   ```bash
   ollama pull qwen2.5vl:3b
   ```
   *(Any OpenAI-compatible server like LM Studio also works — configure it in `Settings → General & Local LLM`.)*

2. **Install Python dependencies** (Python 3.11+):
   ```bash
   pip install -r requirements.txt
   playwright install chromium
   ```

3. **Install frontend dependencies:**
   ```bash
   npm install
   ```

4. **Optional environment config:**
   Copy `.env.example` to `.env` if you want to override defaults (`LOCAL_LLM_URL`, `LOCAL_LLM_MODEL`, or optional `GEMINI_API_KEY`).

5. **Run in development mode:**
   ```bash
   npm run dev
   ```

## Project Structure

- `src/` — React + Tailwind + Three.js frontend (`App.jsx`, `ChatModule.jsx`, `SettingsWindow.jsx`, `CadWindow.jsx`, etc.)
- `electron/main.js` — Electron desktop shell & native IPC dialogs
- `backend/` — FastAPI + Socket.IO server (`server.py`), local LLM & vision (`local_llm_agent.py`), local STT (`local_voice_agent.py`), document/mesh parser (`document_parser.py`), 3D CAD/Printer/Web/Kasa agents
- `tests/` — Pytest test suite

## Pull Request Guidelines

- Keep commits focused and descriptive using Conventional Commits (e.g., `feat(ui): ...`, `fix(backend): ...`).
- Before opening a PR, verify all checks pass:
  ```bash
  npm run build
  python -m py_compile backend/aura_core.py backend/server.py backend/local_llm_agent.py backend/document_parser.py
  pytest
  ```
- Never commit `.env`, `*.log`, `settings.json`, `backend/settings.json`, `backend/reference.jpg`, or personal biometric/printer data.
