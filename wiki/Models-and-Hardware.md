# Models & Hardware Guide

Aura AI runs compatible local models through Ollama over loopback (`127.0.0.1:11434`).

## Hardware Tiers

| Tier | Hardware | Recommended Chat Model | Vision Model | Experience |
|---|---|---|---|---|
| **Minimum** | 8 GB RAM (CPU) | `llama3.2:1b` / `qwen2.5:1.5b` | `moondream` | Basic local chat and lightweight coding |
| **Recommended** | 16 GB RAM · 4–6 GB VRAM | `llama3.2:3b` / `qwen2.5-coder:7b` | `qwen2.5vl:3b` / `llava:7b` | Smooth daily companion with vision |
| **Power User** | 32 GB+ RAM · 8–16 GB VRAM | `qwen2.5:14b` / `deepseek-r1:8b` | `qwen2.5vl:7b` | Higher reasoning accuracy and larger context |

## Tips

- Start a **New chat** when switching tasks or models so stale history does not influence replies.
- Use a vision-capable model (`qwen2.5vl:3b`, `llava:7b`) for screen analysis and pasted images (`Ctrl+V`).
- Local inference speed depends on CPU/GPU memory bandwidth and quantization (`Q4_K_M` is a balanced default).
