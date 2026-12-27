# Installation Guide (Windows)

## 1. Install Ollama & Pull a Model

Download and install Ollama from [ollama.com/download](https://ollama.com/download), then run:

```powershell
ollama pull qwen2.5vl:3b
```

For lightweight text-only setups, you can also pull:

```powershell
ollama pull llama3.2:1b
```

Verify Ollama is running locally:

```powershell
curl http://127.0.0.1:11434/api/tags
```

## 2. Option A – Windows Installer

1. Download the latest `Aura AI Setup *.exe` from [GitHub Releases](https://github.com/Rehann2412/aura-ai/releases).
2. Run the installer on Windows 10/11 (64-bit).
3. Launch **Aura AI** from Start Menu or Desktop.

## 3. Option B – Run From Source

```powershell
git clone https://github.com/Rehann2412/aura-ai.git
cd aura-ai
npm install
pip install -r requirements.txt
npm run dev
```

This starts:
- Vite frontend at `http://127.0.0.1:5173`
- FastAPI + Socket.IO backend at `http://127.0.0.1:8000`
- Electron desktop shell with isolated preload bridge (`electron/preload.js`)

## 4. Build Windows Release Locally

```powershell
npm run build:backend
npm run dist:win
```

Output installer is written to `release/Aura AI Setup <version>.exe`.
