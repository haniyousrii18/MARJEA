#!/usr/bin/env python3
"""
Exports the fine-tuned classifier to ONNX in the layout @huggingface/transformers expects for a local
model folder:  onnx/config.json, onnx/tokenizer.json (+ tokenizer_config.json), onnx/onnx/model.onnx.

Usage: .venv/bin/python export_onnx.py [--model model] [--out onnx]
Then copy the output folder to backend/models/classifier/ and set AI_PROVIDER=local.
"""
import argparse
import shutil
from pathlib import Path

import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

ROOT = Path(__file__).parent


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default=str(ROOT / "model"))
    ap.add_argument("--out", default=str(ROOT / "onnx"))
    args = ap.parse_args()

    out = Path(args.out)
    (out / "onnx").mkdir(parents=True, exist_ok=True)
    model = AutoModelForSequenceClassification.from_pretrained(args.model)
    model.eval()
    tok = AutoTokenizer.from_pretrained(args.model)

    dummy = tok("Laboratory report sample text", return_tensors="pt")
    torch.onnx.export(
        model,
        (dummy["input_ids"], dummy["attention_mask"]),
        str(out / "onnx" / "model.onnx"),
        input_names=["input_ids", "attention_mask"],
        output_names=["logits"],
        dynamic_axes={"input_ids": {0: "batch", 1: "seq"}, "attention_mask": {0: "batch", 1: "seq"}, "logits": {0: "batch"}},
        opset_version=14,
    )
    model.config.save_pretrained(out)
    tok.save_pretrained(out)
    # transformers.js looks for the weights under onnx/ and the config at the folder root — both are in place.
    print(f"exported ONNX model to {out}")


if __name__ == "__main__":
    main()
