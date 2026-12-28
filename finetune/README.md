# Fine-Tuning Aura AI (`Qwen2.5-3B-Instruct` -> Ollama)

Train a custom Aura AI model on **free Google Colab T4 (16 GB VRAM)** and run it locally on your **RTX 3050 6GB**.

## Files
- `aura_dataset.jsonl` – Starter dataset (English + Hinglish chat, coding/debugging, HTML preview, dynamic Aura identity, multi-turn examples).
- `train_aura_qlora_colab.ipynb` – Ready-to-run Unsloth QLoRA (4-bit) Colab notebook.
- `Modelfile` – Ollama config pointing to the exported `q4_k_m` GGUF.

## 4-Step Guide

1. **Open Google Colab** (`colab.research.google.com`) and upload `train_aura_qlora_colab.ipynb`.
2. Switch runtime to **T4 GPU** (`Runtime -> Change runtime type -> T4 GPU`), then upload `aura_dataset.jsonl` into the Colab Files panel.
3. Click **Runtime -> Run all**. It trains for 3 epochs, tests 3 prompts, and exports `aura-qwen2.5-3b-gguf/`.
4. Download the `.gguf` file into this `finetune/` folder, rename it to `aura-qwen2.5-3b-q4_k_m.gguf`, and run:

```powershell
cd finetune
ollama create aura-3b -f Modelfile
ollama run aura-3b "python list kya hai?"
```

Then select **`aura-3b`** from the model dropdown inside **Aura AI**.

## Tip for Stronger Results
Expand `aura_dataset.jsonl` to **200–500 high-quality examples** (your own real Hinglish/English conversations, coding snippets, and preferred reply style) before running a full training pass.
