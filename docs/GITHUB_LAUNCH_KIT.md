# GitHub Launch Kit — Aura AI

Copy-paste kit to boost discoverability and contributor onboarding right before your LinkedIn launch.

---

## 1. Repository Topics
Go to **GitHub Repo → About (gear icon) → Topics** and add:

```text
ollama local-ai electron fastapi offline-ai open-source hinglish whisper windows
```

---

## 2. Release Asset Checklist (`v1.0.0`)
1. Go to **GitHub Repo → Releases → `v1.0.0` → Edit release**.
2. Upload the freshly built **`release/Aura AI Setup 1.0.0.exe`**.
3. Save (**Update release**) so the README download button works for non-dev Windows users.

---

## 3. 6 Starter Issues (Copy-Paste Ready)

### Issue 1 — Pre-built macOS (`.dmg`) & Linux (`.AppImage`) Installers
- **Labels:** `help wanted`, `enhancement`
- **Body:**
  > Currently only the Windows NSIS installer (`release/Aura AI Setup 1.0.0.exe`) is built via `scripts/build_windows_exe.ps1`.
  >
  > **Goal:** Add macOS (`.dmg`) and Linux (`.AppImage`) packaging targets in `package.json` and document build steps in the Wiki.
  >
  > **Acceptance criteria:**
  > - [ ] Handle non-Windows window capture / path differences cleanly in `electron/main.js`
  > - [ ] Verify `npm run build` and packaging config on macOS or Linux

### Issue 2 — One-Click In-App Ollama Model Manager
- **Labels:** `enhancement`, `help wanted`
- **Body:**
  > Users currently pull models via CLI (`ollama pull aura-3b` / `qwen2.5vl:3b`).
  >
  > **Goal:** Add a clean Model Manager inside **Settings** that lists installed Ollama models, shows download size, and lets users pull or delete recommended models with a live progress bar.

### Issue 3 — Local Folder RAG (Chat With Entire Project/Docs Offline)
- **Labels:** `enhancement`, `help wanted`
- **Body:**
  > Add offline semantic search / chunk retrieval over a selected local project folder (`.md`, `.txt`, `.py`, `.js`, `.pdf`) using local embeddings (`nomic-embed-text` via Ollama) so Aura can answer questions grounded in your codebase with zero cloud calls.

### Issue 4 — Contribute New Offline `SKILL.md` Packs
- **Labels:** `good first issue`, `help wanted`
- **Body:**
  > Aura AI supports safe, offline Markdown Skill Packs under `skills/<name>/SKILL.md` (auto-loaded in the `/` slash-command popup).
  >
  > **Ideas:** `sql-expert`, `git-helper`, `resume-reviewer`, `regex-wizard`, `eli5-explainer`, `interview-coach`.
  >
  > **How to contribute:** Copy any folder in `skills/`, keep instructions concise (< 2000 chars for 3B models), and run `python -m pytest tests/test_security_and_llm.py -v`.

### Issue 5 — Expand English & Hinglish Fine-Tuning Dataset
- **Labels:** `good first issue`, `help wanted`
- **Body:**
  > Help improve our local fine-tuned model (`aura-3b`) by adding high-quality, concise English and Hinglish examples to `finetune/aura_dataset.jsonl` (balanced 40% Dev/Coding, 40% Day-to-day Life EN+Hinglish, 20% Tool-Calling).
  >
  > Please avoid adding any personal data, secrets, or proprietary text.

### Issue 6 — Record a 15–20s Demo GIF for `README.md`
- **Labels:** `good first issue`, `documentation`
- **Body:**
  > Record a crisp 15–20 second GIF/MP4 showing:
  > 1. Turning Wi-Fi off (100% offline proof)
  > 2. Typing `/` to pick a skill (e.g., `/app-designer` or `/system-architect`)
  > 3. Running inline live HTML preview
  > 4. Floating Desktop Mascot Pet
  >
  > Save as `docs/screenshots/aura-demo.gif` and embed it at the top of `README.md`.
