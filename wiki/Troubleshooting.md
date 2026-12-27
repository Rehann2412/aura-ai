# Troubleshooting & FAQ

## Ollama not reachable
- Make sure Ollama is running and check `http://127.0.0.1:11434/api/tags`.
- Pull at least one model: `ollama pull qwen2.5vl:3b`.

## Model repeats the same answer across different questions
- Click **New chat** to clear old conversation context.
- Ensure you are on the latest code (which uses a clean `SYSTEM_PROMPT`, dynamic creator context, and `temperature: 0.65` with `repeat_penalty: 1.15`).
- Try pulling a larger model if hardware allows.

## Backend port 8000 already in use
- Check if an older `python` or `aura-backend.exe` process is still running and close it before restarting `npm run dev`.

## Live code preview does not run
- Only supported web languages (`html`, `htm`, `css`, `svg`, `js`, `javascript`) show the **Run** button inside the sandboxed preview iframe.

## Screen picker shows empty list
- Ensure you are running Aura AI inside the **Electron desktop app** (not only in a standard web browser tab).
