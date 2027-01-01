<div align="center">

<img src="public/aura-icon.png" alt="Aura AI Logo" width="110" height="110" />

# Aura AI

### Your 100% Local, Offline & Privacy-First AI Desktop Companion

**Chat, Voice, Vision, Live Code Preview, Desktop Mascot Pet, 3D CAD & Automation — running privately on your own machine. No subscriptions. No API keys required.**

[![Release](https://img.shields.io/badge/Download-v1.0.0-111827?style=flat-square&logo=windows)](https://github.com/Rehann2412/aura-ai/releases/latest)
[![CI](https://github.com/Rehann2412/aura-ai/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Rehann2412/aura-ai/actions)
[![Platform](https://img.shields.io/badge/Platform-Windows%2010%2F11-2563eb?style=flat-square)](https://github.com/Rehann2412/aura-ai/releases/latest)
[![Wiki](https://img.shields.io/badge/Docs-Wiki-4f46e5?style=flat-square)](https://github.com/Rehann2412/aura-ai/wiki)
[![License: MIT](https://img.shields.io/badge/License-MIT-16a34a?style=flat-square)](LICENSE)

[![Ollama](https://img.shields.io/badge/Ollama-Local%20LLM%20%26%20Vision-000000?style=flat-square&logo=ollama)](https://ollama.com/)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?style=flat-square&logo=electron)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-Socket.IO-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)

<br />

**[⬇️ Download Windows Installer (`.exe`)](https://github.com/Rehann2412/aura-ai/releases/latest)** &nbsp;·&nbsp;
**[🌐 Website](https://labs.glyiq.com/aura-ai/)** &nbsp;·&nbsp;
**[📖 Wiki](https://github.com/Rehann2412/aura-ai/wiki)** &nbsp;·&nbsp;
**[🚀 Quick Start](#-quick-start)** &nbsp;·&nbsp;
**[🏗️ Architecture](#️-architecture)** &nbsp;·&nbsp;
**[🤝 Contribute](#-contributing)** &nbsp;·&nbsp;
**[🐛 Report Bug](https://github.com/Rehann2412/aura-ai/issues/new?template=bug_report.md)**

</div>

---

> [!TIP]
> **Works even with Wi-Fi turned off.** Aura AI runs completely over local loopback (`127.0.0.1`) using [Ollama](https://ollama.com/), [`faster-whisper`](https://github.com/SYSTRAN/faster-whisper), and local file storage. Your chats, screenshots, documents, and face data never leave your PC.

## 📸 Screenshots

| Light Mode | Dark Mode |
| :---: | :---: |
| <img src="docs/screenshots/aura-light-mode.png" alt="Aura AI Desktop App — Light Mode" width="100%" /> | <img src="docs/screenshots/aura-dark-mode.png" alt="Aura AI Desktop App — Dark Mode" width="100%" /> |

---

## ⚡ Why Aura AI?

| Feature | Aura AI (Local Open-Source) | Typical Cloud AI Apps |
| :--- | :---: | :---: |
| **Monthly API / Subscription Cost** | **$0 / free forever** | $20–$200 / month |
| **Works Offline (Wi-Fi Off)** | ✅ **Yes (`127.0.0.1`)** | ❌ No |
| **Data Privacy** | ✅ **100% on your disk** | ☁️ Sent to cloud servers |
| **Bring Your Own Model** | ✅ **Any Ollama model** | 🔒 Locked vendor models |
| **Floating Desktop Mascot Pet** | ✅ **Built-in, click-through** | ❌ Browser tab only |
| **Live HTML/CSS/JS Code Runner** | ✅ **Sandboxed inline preview** | ⚠️ Often gated / cloud |
| **Visual Screen & Window Picker** | ✅ **Full screen or single app** | ❌ Limited |
| **Document + 3D Mesh Reading** | ✅ **PDF, DOCX, CSV, STL, OBJ** | ⚠️ Limited formats |
| **Optional Cloud Fallback** | ✅ **Gemini Live (`aura_core.py`)** | — |

---

## ✨ Key Features

| Module | What It Does | Tech |
| :--- | :--- | :--- |
| **🧠 Local LLM & Vision** | Native Ollama `/api/chat` streaming, custom fine-tuned **`aura-3b:latest`**, dynamic model switcher (`Auto` + pulled models), vision auto-routing (`qwen2.5vl:3b`), image paste (`Ctrl+V`) & lightbox | Ollama (`127.0.0.1:11434`) |
| **🧩 9 Offline Markdown Skills** | Type `/` for an interactive autocomplete popup (`↑↓ · Enter · Esc`): `fullstack-coder`, `ui-ux-designer`, `app-designer`, `system-architect`, `code-review`, `debug-helper`, `hinglish-writer`, `study-tutor`, `daily-planner` | `skills/<name>/SKILL.md` |
| **💾 Local Persistent Memory** | Global offline memory across chats (`remember ...` / `yaad rakho ...` / `forget ...` / `bhool jao ...`), secret-pattern guard, and **Settings → Memory & Storage** UI | `backend/memory_store.json` |
| **🌐 Free Live Web Search Toggle** | Optional DuckDuckGo HTML search toggle (`Globe` icon) returning grounded Markdown citations — zero paid search APIs | `backend/web_search.py` |
| **🧪 Fine-Tuning Kit (`aura-3b`)** | QLoRA Colab notebooks (`3B`/`7B`) + balanced `40% Dev / 40% EN+Hinglish / 20% Tool-Calling` dataset builder & eval harness | `finetune/` |
| **🗣️ Offline Voice & Live Talk** | Low-latency speech-to-text (`faster-whisper` + optional **Telegram TinyASR** with safe fallback), **Settings STT Engine/Language picker**, and humanized voice (`edge-tts` + zero-dependency **Windows SAPI TTS** fallback) | `faster-whisper`, `tinyasr`, `edge-tts`, Windows SAPI |
| **🤖 Desktop Mascot Pet** | Transparent, always-on-top, click-through floating companion with quick actions (Analyze Screen, Voice Talk, Quick Commands) | Electron transparent window |
| **▶️ Inline Live Code Runner** | Run generated **HTML, CSS, SVG & JavaScript** right inside chat with a sandboxed preview, console output, and expand modal | `<iframe sandbox="allow-scripts">` |
| **🖥️ Visual Screen Share Picker** | Choose **entire display** or any **specific application window** via a thumbnail grid before analyzing | Electron `desktopCapturer` |
| **📄 Document & 3D Mesh Parser** | Attach and chat with **PDF, DOCX, CSV, code/text, and ASCII/Binary STL & OBJ** 3D models | `document_parser.py` |
| **📁 Workspaces & Chat History** | Separate **Pinned**, **Projects** (linked to local folders), and **Recents** sections with rename, pin, delete & `Show N More` | File-based JSON storage |
| **🧊 Parametric 3D CAD & Printing** | Generate & view 3D `.stl` models and discover/control local 3D printers | `build123d`, Three.js, Moonraker/OctoPrint |
| **🌐 Autonomous Web Agent** | Local browser control powered by Playwright + Ollama | Playwright + Chromium |
| **🖐️ Hand Gestures & Face Auth** | Optional webcam hand-gesture controls & local biometric unlock | MediaPipe (`hand_landmarker` + `face_landmarker`) |
| **🏠 Smart Home Control** | Local network control for TP-Link Kasa smart plugs & bulbs | `python-kasa` |
| **🎨 Modern SaaS UI** | Clean Light/Dark mode workspace, command palette (`Ctrl+K`), telemetry HUD, and animated splash screen | React + Tailwind + Framer Motion |

---

## 🚀 Quick Start

### Option 1 — Windows 1-Click Installer (Recommended)
1. Install **[Ollama](https://ollama.com/download)** and pull a local model:
   ```bash
   ollama pull llama3.2
   ```
   *(Optional for vision / screenshots: `ollama pull llava` or `ollama pull qwen2.5vl:3b`)*
2. Download **`Aura AI Setup 1.0.0.exe`** from **[GitHub Releases](https://github.com/Rehann2412/aura-ai/releases/latest)**.
3. Install, launch **Aura AI**, and start chatting 100% locally.

### Option 2 — Run From Source (Developers)
```bash
git clone https://github.com/Rehann2412/aura-ai.git
cd aura-ai
npm install && pip install -r requirements.txt
npm run dev
```
> **Optional Gemini Live mode:** Copy `.env.example` to `.env` and add `GEMINI_API_KEY` only if you want optional cloud fallback via `backend/aura_core.py`. Aura AI works out-of-the-box without any `.env` file or API key.

### Build Your Own Windows Installer (`.exe`)
```powershell
powershell -ExecutionPolicy Bypass -File scripts/build_windows_exe.ps1
```
Output is generated in `release/Aura AI Setup 1.0.0.exe` (PyInstaller backend bundle + electron-builder NSIS installer).

---

## 💻 Hardware & Recommended Ollama Models

| Tier | RAM / VRAM | Recommended Chat Model | Recommended Vision Model | Experience |
| :--- | :---: | :--- | :--- | :--- |
| **Minimum** | 8 GB RAM (CPU) | `llama3.2:1b` / `qwen2.5:1.5b` | `moondream` | Fast basic chat & code |
| **Recommended** | 16 GB RAM / 4–6 GB VRAM | `llama3.2:3b` / `qwen2.5-coder:7b` | `llava:7b` / `qwen2.5vl:3b` | Smooth daily companion + vision |
| **Power User** | 32 GB+ RAM / 8–16 GB VRAM | `qwen2.5:14b` / `deepseek-r1:8b` | `qwen2.5vl:7b` | High accuracy coding & reasoning |

---

## 🏗️ Architecture

All core AI inference stays strictly on local loopback (`127.0.0.1`) — zero telemetry, zero forced cloud calls.

```mermaid
flowchart LR
    subgraph UI["Electron + React Frontend"]
        CHAT["Chat + Live Code Runner"]
        PET["Floating Mascot Pet"]
        PICK["Screen / Window Picker"]
        VIEW["3D CAD & MediaPipe UI"]
    end

    subgraph PY["Local Python Backend (127.0.0.1:8000)"]
        SRV["server.py (FastAPI + Socket.IO)"]
        LLM["local_llm_agent.py"]
        DOC["document_parser.py"]
        VOICE["local_voice_agent.py"]
        AGENTS["CAD · Web · Printer · Kasa · Auth"]
        OPT["aura_core.py (Optional Gemini)"]
    end

    subgraph LOCAL["100% Local Engines"]
        OLLAMA["Ollama (127.0.0.1:11434)"]
        WHISPER["faster-whisper / TinyASR · edge-tts / SAPI"]
        DISK["Local Projects & Settings JSON"]
    end

    UI <-->|"Socket.IO"| SRV
    SRV --> LLM
    SRV --> VOICE
    SRV --> AGENTS
    SRV -.->|"optional"| OPT
    LLM --> DOC
    LLM <--> OLLAMA
    VOICE <--> WHISPER
    SRV <--> DISK
```

---

## 🎬 Demo

> Add a 15–20 second recording (`docs/screenshots/aura-demo.gif`) showing `/` Skills popup, Local Memory, Live HTML Preview, and Mascot Pet with Wi-Fi off — PRs welcome!

---

## 📂 Project Structure

```text
aura-ai/
├── backend/                     # Local Python FastAPI + Socket.IO backend
│   ├── server.py                # Main API & Socket.IO orchestrator
│   ├── local_llm_agent.py       # Native Ollama /api/chat + vision client
│   ├── skills_manager.py        # Offline Markdown Skill Pack loader (9 packs)
│   ├── memory_manager.py        # Global local persistent memory + secret guard
│   ├── web_search.py            # Optional DuckDuckGo HTML search + citations
│   ├── local_voice_agent.py     # Offline STT (faster-whisper / optional TinyASR) & VAD
│   ├── document_parser.py       # PDF, DOCX, CSV, text & STL/OBJ parser
│   ├── project_manager.py       # Workspaces, folders & chat persistence
│   ├── cad_agent.py             # Parametric CAD (build123d + STL fallback)
│   ├── printer_agent.py         # 3D printer discovery & Moonraker/OctoPrint
│   ├── web_agent.py             # Autonomous Playwright browser agent
│   ├── kasa_agent.py            # TP-Link Kasa smart home controller
│   ├── authenticator.py         # Local MediaPipe Face Auth
│   ├── capture_face.py          # CLI helper to enroll local face reference
│   ├── system_monitor.py        # Host & runtime telemetry widget
│   ├── tools.py                 # Shared tool definitions
│   ├── aura_core.py             # Optional Gemini Live fallback
│   └── face_landmarker.task     # Local MediaPipe face model
├── electron/
│   ├── main.js                  # Hardened frameless window, Pet & desktopCapturer IPC
│   └── preload.js               # Strict contextBridge allow-list (window.auraDesktop)
├── skills/                      # 9 built-in offline SKILL.md packs
├── finetune/                    # aura-3b QLoRA notebooks, dataset builder & eval harness
├── public/
│   ├── aura-icon.png            # App icon & splash logo
│   ├── aura-logo.svg            # Vector brand mark
│   └── hand_landmarker.task     # Local MediaPipe hand model
├── scripts/
│   └── build_windows_exe.ps1    # Automated PyInstaller + NSIS .exe build script
├── src/
│   ├── main.jsx                 # App + #pet window router
│   ├── App.jsx                  # Sidebar (Pinned/Projects/Recents), shell & sockets
│   └── components/              # ChatModule, SettingsWindow, AuraMascotPet,
│                                # ScreenShareModal, CadWindow, SplashScreen, etc.
├── tests/                       # Pytest suite (test_security_and_llm.py, test_core_modules.py)
├── aura-backend.spec            # PyInstaller spec for aura-backend.exe
├── CONTRIBUTING.md              # Contribution guide
├── SECURITY.md                  # Security & secret-safety policy
└── LICENSE                      # MIT License
```

---

## 🗺️ Roadmap

- [x] **v1.0.0** — 100% Local Ollama chat + vision, offline voice, Floating Mascot Pet, Live HTML/CSS/JS runner, Visual Screen Share Picker, PDF/DOCX/STL parser, Windows `.exe` installer
- [x] **v1.0.x (Dec 2026 – Jan 2027)** — Electron 45 & Vite 8 security hardening, **9 Offline Markdown Skills** (`/` autocomplete), **Local Persistent Memory**, **DuckDuckGo Web Search toggle**, **optional Telegram TinyASR STT + Settings engine/language picker**, **zero-dependency Windows SAPI TTS fallback**, **`aura-3b` QLoRA fine-tuning kit**, and expanded zero-dependency CI unit tests (`38/38` pytest)
- [ ] **v1.1.0** — One-click in-app Ollama model manager & pull progress bar
- [ ] **v1.2.0** — Local RAG over entire project folders (vector search)
- [ ] **v1.3.0** — macOS (`.dmg`) & Linux (`.AppImage`) pre-built installers
- [ ] **v1.4.0** — Plugin & MCP (Model Context Protocol) tool marketplace

---

## 🔒 Privacy & Security

- **Local-first by design:** Chats, settings, projects, and biometric face references stay strictly on your machine.
- **Git-safe defaults:** `.env`, `backend/settings.json`, `backend/reference.jpg`, `projects/`, and `printer_profiles/` are all excluded in `.gitignore`.
- **Sandboxed code previews:** Generated HTML/CSS/JS runs inside `<iframe sandbox="allow-scripts">`.
- Read [SECURITY.md](SECURITY.md) before reporting vulnerabilities.

---

## 🤝 Contributing

Contributions, issues, and feature requests are super welcome!

1. Fork the repo & create a branch: `git checkout -b feat/your-feature`
2. Check our [CONTRIBUTING.md](CONTRIBUTING.md) guidelines
3. Verify frontend & backend builds pass:
   ```bash
   npm run build && node --check electron/main.js
   ```
4. Open a Pull Request!

If Aura AI saved you an API bill or inspired your build, **give it a ⭐ Star** — it helps more developers discover local open-source AI!

---

## 🙏 Acknowledgments

- [Ollama](https://ollama.com/) — Local LLM & vision inference engine
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper), optional **Telegram TinyASR**, [edge-tts](https://github.com/rany2/edge-tts), and Windows SAPI — Offline speech stack
- [build123d](https://github.com/gumyr/build123d) — Parametric 3D CAD
- [MediaPipe](https://developers.google.com/mediapipe) — Hand & face tracking
- [Playwright](https://playwright.dev/) — Browser automation

---

## 📄 License

Licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

---

<div align="center">

**Built by [Rehan](https://rehan.hindimea.com/)** · Data Scientist & ML Engineer · Building **GlyIQ**

[![Portfolio](https://img.shields.io/badge/Portfolio-rehan.hindimea.com-111827?style=flat-square)](https://rehan.hindimea.com/)
[![GitHub](https://img.shields.io/badge/GitHub-@Rehann2412-181717?style=flat-square&logo=github)](https://github.com/rehann2412)
[![LinkedIn](https://img.shields.io/badge/LinkedIn-Connect-0A66C2?style=flat-square&logo=linkedin)](https://www.linkedin.com/in/2412-rehan/)
[![X](https://img.shields.io/badge/X-@rehan__2412-000000?style=flat-square&logo=x)](https://x.com/rehan_2412)
[![Email](https://img.shields.io/badge/Email-rehan%40glyiq.com-EA4335?style=flat-square&logo=gmail&logoColor=white)](mailto:rehan@glyiq.com)

*Bridging Local AI, Vision, CAD, and Desktop Automation — Open Source Forever.*

</div>
