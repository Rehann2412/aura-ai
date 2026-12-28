# Aura AI — Open-Source Companion & Fine-Tuning Research

Curated exclusively from **public, authorized, open-source sources** (GitHub, Hugging Face, Reddit `r/LocalLLaMA`, and official docs). No closed cloud APIs or proprietary reverse engineering required.

---

## 1. Open-Source Local AI Companion Architectures (GitHub)

| Repository | Strengths to Learn From | What Aura AI Can Adopt |
|---|---|---|
| [`CherryHQ/cherry-studio`](https://github.com/CherryHQ/cherry-studio) | Multi-model desktop workspace, skills, MCP, computer use | Add **MCP (Model Context Protocol)** tool registry + cleaner multi-model profiles |
| [`Mintplex-Labs/anything-llm`](https://github.com/Mintplex-Labs/anything-llm) | Local document RAG, built-in vector DB, workspace isolation | Add lightweight local vector search (e.g. SQLite-vec / Chroma) inside `projects/` |
| [`open-webui/open-webui`](https://github.com/open-webui/open-webui) | Mature Ollama UI, web search, memory & vision pipelines | Add citation chips & persistent structured user memory editor |
| [`janhq/jan`](https://github.com/janhq/jan) | Strict offline, zero-telemetry desktop client (Apache 2.0) | Keep zero-telemetry default & strict loopback-only boundaries |
| [`danny-avila/LibreChat`](https://github.com/danny-avila/LibreChat) | Conversation branching, multi-agent & tool workflows | Add message branching/edit-and-rerun in `ChatModule.jsx` |
| [`RiccardoDominici/MemoryWebAssistant`](https://github.com/RiccardoDominici/MemoryWebAssistant) | Ollama + Whisper + `kokoro-onnx` TTS + dual RAG/CAG memory | Evaluate **`kokoro-onnx`** as a 100% offline alternative to `edge-tts` |
| [`open-jarvis/OpenJarvis`](https://github.com/open-jarvis/OpenJarvis) | Local personal agent framework with Ollama + RAG + tools | Adopt modular tool-execution hooks with explicit user confirmation |
| [`MAZHARMIK/python-ai-agent-ollama`](https://github.com/MAZHARMIK/python-ai-agent-ollama) | Clean Python agent loop with disk memory, tools & cited RAG | Good lightweight pattern for upgrading `local_llm_agent.py` |

---

## 2. Licensed Open Datasets for Fine-Tuning (Hugging Face)

> Always check each dataset card's license before commercial redistribution.

### Hinglish & Everyday Conversation
| Dataset | Size / Focus | License |
|---|---|---|
| `Sujalvc/hinglish-instruct-dataset` | ~10.4k Romanized Hinglish instruction pairs | Check HF card |
| `prakharb01/Synthetic-Hinglish-Finetuning-Dataset` | ~3.5k multi-turn Hinglish dialogues (3–5 turns) | **Apache-2.0** |
| `Abhishekcr448/Hinglish-Everyday-Conversations-1M` | Large-scale synthetic everyday Hinglish chat | **MIT** |

### Coding & Debugging
| Dataset | Size / Focus | Best For |
|---|---|---|
| `ise-uiuc/Magicoder-Evol-Instruct-110K` | Evolved multi-constraint coding prompts | Instruction-following & complex coding |
| `codefuse-ai/CodeExercise-Python-27k` | Python exercises + structured reasoning | Algorithmic logic & Python fluency |
| `bigcode/commitpackft` | Commit messages paired with code diffs | Bug fixing & real-world code edits |
| `iamtarun/python_code_instructions_18k_alpaca` | Clean Alpaca-format Python Q&A | Lightweight fast SFT runs |

### Tool Calling & Agentic Workflows
| Dataset | Size / Focus | Best For |
|---|---|---|
| `Salesforce/xLAM-Function-Calling-60k` | Diverse API tool calls & JSON schemas | Accurate multi-turn tool invocation |
| `glaiveai/glaive-function-calling-v2` | Synthetic dialogue + tool call + response | General-purpose assistant tool use |
| `gorilla-llm/gorilla-openfunctions-v1` | Nested JSON schema parameter typing | Strict structured tool arguments |
| `MaziyarPanahi/AgentToolDecisions-180K` | Tool selection across large tool menus | Routing among many Aura tools |

---

## 3. Fine-Tuning Best Practices (`r/LocalLLaMA` + Unsloth)

1. **Structured Q&A > Raw Text Dumps:** Never dump raw docs directly into SFT. Convert docs into 3–5 clean user/assistant Q&A pairs.
2. **Quality & Mixing Ratio:** Start with a curated core (your `aura_dataset.jsonl`, upsampled 2–3×) mixed with open coding/Hinglish/tool datasets — e.g. **50% Hinglish/chat + 30% coding + 20% tool-calling**.
3. **LoRA Hyperparameters:**
   - Keep **`lora_alpha = r`** or **`lora_alpha = 2 * r`** (never `r / 2`, which weakens adaptation).
   - `r = 16` for fast starter runs; `r = 32, alpha = 64` for deeper style & tool learning.
4. **Watch Overfitting:** If training/eval loss plunges below **`~0.07`**, reduce epochs immediately or real-world answers will degrade and loop.
5. **Exact Chat Template & EOS Tokens:** Always train with Qwen2.5's native `apply_chat_template` and match the exact `SYSTEM` prompt used at inference in Ollama (`Modelfile` + `local_llm_agent.py`).
6. **Hardware Fit:**
   - **`Qwen2.5-3B-Instruct` (`q4_k_m` ~1.9 GB):** Fast daily driver on **RTX 3050 6GB**, easy free Colab T4 fine-tuning.
   - **`Qwen2.5-7B-Instruct` / `Qwen2.5-Coder-7B-Instruct` (`q4_k_m` ~4.7 GB):** Noticeably stronger coding/reasoning; trains comfortably on free Colab T4 (4-bit QLoRA).

---

## 4. Recommended Roadmap for Aura AI

1. **Immediate (Already Done):** Live DuckDuckGo web search toggle (`backend/web_search.py`), Electron sandbox hardening, Socket.IO auth token, `aura-3b` working in Ollama.
2. **Next Milestone — True Local Companion:**
   - Add **local RAG** over workspace files (`projects/<name>/`) using lightweight embeddings + citations.
   - Add **persistent user memory** (user-editable facts stored in JSON, injected only when relevant).
   - Evaluate **`kokoro-onnx`** for 100% offline natural voice TTS.
3. **Next Fine-Tune (`aura-pro`):**
   - Run `finetune/train_aura_pro_colab.ipynb` mixing `aura_dataset.jsonl` + Hinglish + Python + `xLAM` tool-calling subset.
   - Benchmark every exported GGUF using `python finetune/eval_aura.py --model <name>` before replacing your default model.
