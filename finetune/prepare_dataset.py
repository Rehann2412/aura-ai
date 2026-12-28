"""Build a balanced 40/40/20 train/val JSONL dataset for Aura AI (3B or 7B).

Target mix for external Hugging Face pool (--include-hf):
    - 40% Dev / Coding & Debugging
    - 40% Day-to-day Life (English + Hinglish)
    - 20% Tool-Calling (plus upsampled curated Aura identity/style rows)

Usage:
    # Local curated-only split (instant, offline)
    python finetune/prepare_dataset.py

    # Full 40/40/20 mix (e.g. 1,500 external examples + curated Aura core)
    pip install datasets
    python finetune/prepare_dataset.py --include-hf --hf-limit 1500 --curated-repeat 3
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
from pathlib import Path

SYSTEM_PROMPT = (
    "You are Aura, a helpful, concise, and friendly local-first desktop AI companion. "
    "Always reply in the exact same language as the user: English for English, Hinglish for Hinglish, Hindi for Hindi. "
    "Be practical and direct — zero filler or fabricated claims."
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


def _take_alpaca_style(
    repo: str,
    split: str,
    take: int,
    rng: random.Random,
    inst_k: str = "instruction",
    inp_k: str = "input",
    out_k: str = "output",
) -> list[dict]:
    from datasets import load_dataset  # type: ignore

    rows: list[dict] = []
    if take <= 0:
        return rows
    try:
        ds = load_dataset(repo, split=split)
        indices = list(range(len(ds)))
        rng.shuffle(indices)
        for idx in indices:
            item = ds[idx]
            instruction = str(item.get(inst_k) or "").strip()
            extra = str(item.get(inp_k) or "").strip()
            output = str(item.get(out_k) or "").strip()
            if not instruction or not output or len(output) > 2400:
                continue
            user_text = f"{instruction}\n\n{extra}" if extra else instruction
            rows.append({
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user_text},
                    {"role": "assistant", "content": output},
                ]
            })
            if len(rows) >= take:
                break
        print(f"[HF] Added {len(rows)} rows from {repo}")
    except Exception as exc:
        print(f"[HF] Skipped {repo}: {exc}")
    return rows


def _take_glaive_tool_calls(take: int, rng: random.Random) -> list[dict]:
    """Pull clean tool-calling dialogues from glaiveai/glaive-function-calling-v2 (Apache-2.0)."""
    from datasets import load_dataset  # type: ignore

    rows: list[dict] = []
    if take <= 0:
        return rows
    try:
        ds = load_dataset("glaiveai/glaive-function-calling-v2", split="train")
        indices = list(range(len(ds)))
        rng.shuffle(indices)
        for idx in indices:
            item = ds[idx]
            chat = str(item.get("chat") or "").strip()
            if not chat or "USER:" not in chat or "ASSISTANT:" not in chat or len(chat) > 2800:
                continue
            # Convert simple USER:/ASSISTANT: turns into structured messages
            messages = [{"role": "system", "content": SYSTEM_PROMPT}]
            parts = chat.split("USER:")
            for part in parts[1:]:
                if "ASSISTANT:" not in part:
                    continue
                user_msg, rest = part.split("ASSISTANT:", 1)
                asst_msg = rest.split("<|endoftext|>")[0].strip()
                user_clean = user_msg.strip()
                if user_clean and asst_msg:
                    messages.append({"role": "user", "content": user_clean})
                    messages.append({"role": "assistant", "content": asst_msg})
            if len(messages) >= 3:
                rows.append({"messages": messages})
            if len(rows) >= take:
                break
        print(f"[HF] Added {len(rows)} tool-calling rows from glaiveai/glaive-function-calling-v2")
    except Exception as exc:
        print(f"[HF] Skipped glaive-function-calling-v2: {exc}")
    return rows


def _load_balanced_hf_pool(limit: int, seed: int) -> list[dict]:
    """Build exact 40% Dev/Coding + 40% Day-to-day Life (EN+Hinglish) + 20% Tool-Calling."""
    rng = random.Random(seed)
    dev_target = int(limit * 0.40)
    life_target = int(limit * 0.40)
    tool_target = max(0, limit - dev_target - life_target)

    pool: list[dict] = []
    # 40% Dev / Coding
    pool += _take_alpaca_style(
        "iamtarun/python_code_instructions_18k_alpaca", "train", dev_target // 2, rng
    )
    pool += _take_alpaca_style(
        "ise-uiuc/Magicoder-Evol-Instruct-110K",
        "train",
        dev_target - (dev_target // 2),
        rng,
        inst_k="instruction",
        inp_k="input",
        out_k="response",
    )

    # 40% Day-to-day Life (English + Hinglish)
    pool += _take_alpaca_style(
        "Sujalvc/hinglish-instruct-dataset", "train", life_target // 2, rng
    )
    pool += _take_alpaca_style(
        "tatsu-lab/alpaca", "train", life_target - (life_target // 2), rng
    )

    # 20% Tool-Calling
    pool += _take_glaive_tool_calls(tool_target, rng)

    print(f"[Mix Target] dev={dev_target} (40%) | life={life_target} (40%) | tools={tool_target} (20%) | fetched={len(pool)}")
    return pool


def _write_jsonl(path: Path, rows: list[dict]) -> None:
    content = "\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n"
    path.write_text(content, encoding="utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description="Prepare Aura AI balanced 40/40/20 train/val dataset")
    parser.add_argument("--input", type=Path, default=HERE / "aura_dataset.jsonl")
    parser.add_argument("--out-train", type=Path, default=HERE / "aura_train.jsonl")
    parser.add_argument("--out-val", type=Path, default=HERE / "aura_val.jsonl")
    parser.add_argument("--val-ratio", type=float, default=0.08)
    parser.add_argument("--curated-repeat", type=int, default=3, help="Upsample curated Aura rows to keep identity & style strong")
    parser.add_argument("--include-hf", action="store_true", help="Mix in 40/40/20 public Hugging Face datasets")
    parser.add_argument("--hf-limit", type=int, default=1500)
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
        for row in _load_balanced_hf_pool(args.hf_limit, args.seed):
            h = _row_hash(row)
            if h not in seen:
                seen.add(h)
                pool.append(row)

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
