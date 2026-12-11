#!/usr/bin/env python3
"""
Standalone inference for the fine-tuned document classifier.

Usage:
  .venv/bin/python predict.py "Laboratory Report ..." 
  .venv/bin/python predict.py --file some-document.txt
Prints the predicted document type + confidence (softmax). Suggestions only — in Marjea a human
confirms or dismisses every suggestion before anything enters the record.
"""
import argparse
import json
from pathlib import Path

import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

ROOT = Path(__file__).parent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("text", nargs="?", help="document text")
    ap.add_argument("--file", help="read document text from a file")
    ap.add_argument("--model", default=str(ROOT / "model"))
    args = ap.parse_args()
    text = Path(args.file).read_text(encoding="utf-8") if args.file else (args.text or "")
    if not text.strip():
        ap.error("provide document text or --file")
    tok = AutoTokenizer.from_pretrained(args.model)
    model = AutoModelForSequenceClassification.from_pretrained(args.model)
    model.eval()
    enc = tok(text, truncation=True, max_length=192, return_tensors="pt")
    with torch.no_grad():
        logits = model(**enc).logits
    probs = torch.softmax(logits, dim=-1)[0]
    idx = int(torch.argmax(probs))
    ranked = sorted(
        ({"type": model.config.id2label[i], "confidence": round(float(p), 4)} for i, p in enumerate(probs)),
        key=lambda r: -r["confidence"],
    )
    print(json.dumps({"documentType": ranked[0]["type"], "confidence": ranked[0]["confidence"], "ranking": ranked[:3]}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
