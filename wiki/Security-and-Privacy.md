# Security & Privacy Architecture

Aura AI is designed around local control on Windows, separating local processing from optional cloud features.

## Local Processing vs Optional Cloud

- **Local Processing (default):** Ollama runs language and vision inference locally at `127.0.0.1:11434`.
- **Local Data:** Chat history, workspaces, and project artifacts are stored on disk inside `projects/`.
- **Optional Cloud (opt-in):** External integrations such as Gemini Live send relevant requests to the configured external provider under that provider's policies.

## Desktop Hardening Implemented

1. **Electron Context Isolation (`electron/main.js`, `electron/preload.js`)**
   - `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, `webSecurity: true` on both main and pet windows.
   - Strict `contextBridge` allow-list (`window.auraDesktop`) for IPC channels and `https:`/`mailto:` URL validation for `openExternal`.
   - `will-navigate` guard redirects external navigations out of the Electron shell.

2. **Socket.IO Per-Launch Auth Token (`backend/server.py`)**
   - Backend binds strictly to `127.0.0.1:8000`.
   - Electron generates a random 256-bit `AURA_AUTH_TOKEN` per launch and verifies it in `connect()` using `hmac.compare_digest`.

3. **Workspace Path Confinement (`backend/server.py`, `backend/aura_core.py`)**
   - `_safe_project_path()` validates project names and enforces `.resolve().is_relative_to(projects_dir)` on create/switch/rename/delete.
   - File read, write, and directory listing tools are confined inside the active project workspace and block `.env*` files.

4. **Attachment Size Guard (`backend/document_parser.py`)**
   - Enforces a **20 MB** cap before base64 decoding to prevent excessive memory use.

5. **Sandboxed Live Code Previews (`src/components/ChatModule.jsx`)**
   - HTML/CSS/SVG/JS previews run inside `<iframe sandbox="allow-scripts">` (without `allow-same-origin`).

## Reporting Vulnerabilities

Please review [`SECURITY.md`](../SECURITY.md) before disclosing security issues.
