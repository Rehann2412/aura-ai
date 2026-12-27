# Testing & Contributing

Thanks for helping improve **Aura AI**!

## Pre-Push Checks

```powershell
# 1. Electron JS syntax
node --check electron/main.js
node --check electron/preload.js

# 2. Python backend syntax
python -m py_compile backend/server.py backend/aura_core.py backend/document_parser.py backend/local_llm_agent.py

# 3. Frontend production build
npm run build
```

## Smoke Test Checklist

- **IPC isolation:** `window.auraDesktop` is defined and `window.require` is `undefined`.
- **Socket.IO auth:** Unauthenticated client without `AURA_AUTH_TOKEN` is rejected.
- **Path confinement:** `../` project names are rejected in `switch_project`, `rename_project`, and `delete_project`.
- **Attachments:** Files over 20 MB are rejected safely before decoding.
- **Chat diversity:** Sequential unrelated prompts (`"hii"`, `"what is 2 + 2?"`, `"python list kya hai?"`) return distinct replies.
- **UI themes:** Verify Light & Dark modes remain readable across headings, composer, and chips.

## Submitting Changes

1. Fork the repository and create a feature branch.
2. Make focused commits following existing code style.
3. Verify the checks above pass and open a Pull Request.
4. Never commit `.env` files, API keys, or local user data.
