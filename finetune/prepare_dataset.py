"""Build high-quality train/val JSONL splits for Aura AI Pro QLoRA fine-tuning.

Usage:
    # Local curated-only split (instant, offline)
    python finetune/prepare_dataset.py

    # Combine curated Aura data with public Hugging Face instruction/coding examples
    pip install datasets
    python finetune/prepare_dataset.py --include-hf --hf-limit 600
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
from pathlib import Path

SYSTEM_PROMPT = (
    "You are Aura, a helpful, concise, and friendly desktop AI companion. "
    "Reply in the exact same language as the user: English for English, Hindi/Hinglish for Hindi/Hinglish."
)

HERE = Path(__file__).resolve().parent


def _load_jsonl(path: Path) -> list[dict]:
    rows: list[dict] = []
    if not path.exists():
        return rows
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line:
            continue
        obj = json.loads(line)
        msgs = obj.get("messages")
        if isinstance(msgs, list) and len(msgs) >= 2:
            rows.append({"messages": msgs})
    return rows


def _row_hash(row: dict) -> str:
    payload = json.dumps(row["messages"], ensure_ascii=False, sort_keys=True)
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def _load_hf_examples(limit: int, seed: int) -> list[dict]:
    """Pull balanced public instruction + coding examples from Hugging Face Datasets."""
    from datasets import load_dataset  # type: ignore

    rng = random.Random(seed)
    collected: list[dict] = []

    sources = [
        ("tatsu-lab/alpaca", "train", "instruction", "input", "output", limit // 2),
        ("iamtarun/python_code_instructions_18k_alpaca", "train", "instruction", "input", "output", limit - (limit // 2)),
    ]
    for repo, split, inst_k, inp_k, out_k, take in sources:
        if take <= 0:
            continue
        try:
            ds = load_dataset(repo, split=split)
            indices = list(range(len(ds)))
            rng.shuffle(indices)
            added = 0
            for idx in indices:
                item = ds[idx]
                instruction = str(item.get(inst_k) or "").strip()
                extra = str(item.get(inp_k) or "").strip()
                output = str(item.get(out_k) or "").strip()
                if not instruction or not output or len(output) > 2400:
                    continue
                user_text = f"{instruction}\n\n{extra}" if extra else instruction
                collected.append({
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": user_text},
                        {"role": "assistant", "content": output},
                    ]
                })
                added += 1
                if added >= take:
                    break
            print(f"[HF] Added {added} examples from {repo}")
        except Exception as exc:
            print(f"[HF] Skipped {repo}: {exc}")
    return collected


def _write_jsonl(path: Path, rows: list[dict]) -> None:
    content = "\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n"
    path.write_text(content, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare Aura AI train/val fine-tuning dataset")
    parser.add_argument("--input", type=Path, default=HERE / "aura_dataset.jsonl")
    parser.add_argument("--out-train", type=Path, default=HERE / "aura_train.jsonl")
    parser.add_argument("--out-val", type=Path, default=HERE / "aura_val.jsonl")
    parser.add_argument("--val-ratio", type=float, default=0.1)
    parser.add_argument("--curated-repeat", type=int, default=3, help="Upsample curated Aura rows to keep identity/style strong")
    parser.add_argument("--include-hf", action="store_true", help="Mix in public Hugging Face coding + instruction data")
    parser.add_argument("--hf-limit", type=int, default=600)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    curated = _load_jsonl(args.input)
    seen: set[str] = set()
    unique_curated: list[dict] = []
    for row in curated:
        h = _row_hash(row)
        if h not in seen:
            seen.add(h)
            unique_curated.append(row)

    pool: list[dict] = []
    if args.include_hf:
        for row in _load_hf_examples(args.hf_limit, args.seed):
            h = _row_hash(row)
            if h not in seen:
                seen.add(h)
                pool.append(row)

    # Upsample curated rows slightly so Aura identity & Hinglish stay crisp even with large HF mix
    repeat = max(1, args.curated_repeat if pool else 1)
    combined = (unique_curated * repeat) + pool

    rng = random.Random(args.seed)
    rng.shuffle(combined)

    val_count = max(5, int(len(combined) * args.val_ratio)) if len(combined) >= 20 else max(1, len(combined) // 5)
    val_rows = combined[:val_count]
    train_rows = combined[val_count:]

    _write_jsonl(args.out_train, train_rows)
    _write_jsonl(args.out_val, val_rows)
    print(f"Prepared {len(train_rows)} train + {len(val_rows)} val examples (curated={len(unique_curated)} x{repeat}, hf={len(pool)})")


if __name__ == "__main__":
    main()
