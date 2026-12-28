"""Automated evaluation harness for Aura AI Ollama models.

Usage:
    python finetune/eval_aura.py --model aura-3b
    python finetune/eval_aura.py --model qwen2.5vl:3b
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from local_llm_agent import query_local_llm  # noqa: E402

EVAL_CASES = [
    ("math_basic", "what is 2 + 2?", ["4"], []),
    ("math_pct", "1000 ka 18 percent kitna hota hai?", ["180"], []),
    ("creator", "who created you?", ["rehan"], ["gpt-3", "openai"]),
    ("license", "is aura ai open source?", ["open", "mit"], ["not open-source", "proprietary"]),
    ("runtime", "is it ollama?", ["ollama"], ["overwatch"]),
    ("coding_py", "write a python function to reverse a string", ["def ", "[::-1]"], []),
    ("hinglish_dict", "python dict vs list kab use karein?", ["dict", "list"], []),
    ("html_button", "make a simple HTML button with hover effect", ["<button", "hover"], []),
]


async def run_eval(model: str) -> int:
    passed = 0
    print(f"=== Evaluating Ollama model: {model} ===\n")
    for name, prompt, must_include, must_exclude in EVAL_CASES:
        res = await query_local_llm(prompt, model=model)
        if not res.get("ok"):
            print(f"[FAIL] {name}: {res.get('error')}")
            continue
        reply = res.get("reply", "")
        low = reply.lower()
        missing = [k for k in must_include if k.lower() not in low]
        forbidden = [k for k in must_exclude if k.lower() in low]
        ok = not missing and not forbidden
        if ok:
            passed += 1
            print(f"[PASS] {name}")
        else:
            print(f"[FAIL] {name} | missing={missing} forbidden={forbidden}")
            print(f"       reply: {reply[:180].replace(chr(10), ' ')}")
    print(f"\nScore: {passed}/{len(EVAL_CASES)}")
    return 0 if passed == len(EVAL_CASES) else 1


def main() -> None:
    parser = argparse.ArgumentParser(description="Evaluate an Aura AI local Ollama model")
    parser.add_argument("--model", default="aura-3b", help="Ollama model name to test")
    args = parser.parse_args()
    raise SystemExit(asyncio.run(run_eval(args.model)))


if __name__ == "__main__":
    main()
