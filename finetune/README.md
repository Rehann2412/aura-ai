# Fine-Tuning Aura AI (`Qwen2.5-3B / 7B` -> Ollama)

Train a custom Aura AI model on **free Google Colab T4 (16 GB VRAM)** and run it locally via Ollama.

## Files
- `aura_dataset.jsonl` – Curated 65-example English + Hinglish starter dataset (chat, coding, debugging, HTML preview, dynamic identity).
- `prepare_dataset.py` – Builds the **40/40/20** balanced mix (**40% Dev/Coding + 40% Day-to-day Life EN/Hinglish + 20% Tool-Calling**) plus 3× upsampled curated Aura core rows, deduplicated into `aura_train.jsonl` + `aura_val.jsonl`.
- `train_aura_qlora_colab.ipynb` – Quick starter notebook (`Qwen2.5-3B-Instruct`, LoRA `r=16`).
- `train_aura_pro_colab.ipynb` – **Pro pipeline** (`3B` or `7B`, LoRA `r=32`, cosine LR schedule, validation loss tracking, 1,000+ examples).
- `eval_aura.py` – Automated 8-check benchmark script against any local Ollama model.
- `Modelfile` – Ollama config pointing to `./Qwen2.5-3B-Instruct.Q4_K_M.gguf` (note: local `*.gguf` files are gitignored).

## Quick Starter Flow (Already Working: `aura-3b`)

```powershell
cd finetune
ollama create aura-3b -f Modelfile
python eval_aura.py --model aura-3b
```

## Pro Fine-Tuning Flow (1,000+ Examples, 3B or 7B)

1. Open Google Colab (`colab.research.google.com`) and upload `train_aura_pro_colab.ipynb`.
2. Switch runtime to **T4 GPU**.
3. Upload `aura_dataset.jsonl` and `prepare_dataset.py` to the Colab Files panel.
4. Pick `BASE_MODEL` (`3B` for fast 6 GB VRAM inference, or `7B` for stronger reasoning).
5. Run all cells, download the exported `.gguf`, update `FROM ./<file>.gguf` in `Modelfile`, run `ollama create aura-pro -f Modelfile`, and benchmark with:

```powershell
python finetune/eval_aura.py --model aura-pro
```
