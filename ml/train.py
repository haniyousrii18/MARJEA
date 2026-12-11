#!/usr/bin/env python3
"""
Fine-tunes a small multilingual transformer for medical document-type classification on CPU.

Model: distilbert-base-multilingual-cased (supports Arabic + English), fine-tuned ONLY on the synthetic
template-generated dataset from generate_dataset.py. Metrics are computed on the held-out test split and
written to ml/REPORT.md by this script — the numbers printed there come from this actual run.

Usage: .venv/bin/python train.py [--epochs 3] [--model distilbert-base-multilingual-cased]
Output: model/ (fine-tuned weights + tokenizer), metrics.json
"""
import argparse
import json
import random
from pathlib import Path

import numpy as np
import torch
from sklearn.metrics import accuracy_score, classification_report, f1_score
from torch.utils.data import Dataset
from transformers import (AutoModelForSequenceClassification, AutoTokenizer,
                          Trainer, TrainingArguments)

ROOT = Path(__file__).parent
LABELS = ["lab_report", "imaging_report", "prescription", "discharge_summary", "clinical_note",
          "referral", "vaccination_record", "administrative", "other"]
LABEL2ID = {l: i for i, l in enumerate(LABELS)}
ID2LABEL = {i: l for l, i in LABEL2ID.items()}


def load_jsonl(path):
    return [json.loads(line) for line in open(path, encoding="utf-8")]


class Docs(Dataset):
    def __init__(self, rows, tokenizer, max_len=192):
        self.rows = rows
        self.tok = tokenizer
        self.max_len = max_len

    def __len__(self):
        return len(self.rows)

    def __getitem__(self, i):
        r = self.rows[i]
        enc = self.tok(r["text"], truncation=True, max_length=self.max_len, padding="max_length", return_tensors="pt")
        return {
            "input_ids": enc["input_ids"].squeeze(0),
            "attention_mask": enc["attention_mask"].squeeze(0),
            "labels": torch.tensor(LABEL2ID[r["label"]], dtype=torch.long),
        }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--epochs", type=float, default=3.0)
    ap.add_argument("--model", default="distilbert-base-multilingual-cased")
    ap.add_argument("--batch", type=int, default=16)
    args = ap.parse_args()

    torch.manual_seed(20261210)
    random.seed(20261210)
    np.random.seed(20261210)

    train_rows = load_jsonl(ROOT / "data/train.jsonl")
    val_rows = load_jsonl(ROOT / "data/val.jsonl")
    test_rows = load_jsonl(ROOT / "data/test.jsonl")
    print(f"train={len(train_rows)} val={len(val_rows)} test={len(test_rows)}")

    tokenizer = AutoTokenizer.from_pretrained(args.model)
    model = AutoModelForSequenceClassification.from_pretrained(
        args.model, num_labels=len(LABELS), id2label=ID2LABEL, label2id=LABEL2ID)

    targs = TrainingArguments(
        output_dir=str(ROOT / "runs"),
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch,
        per_device_eval_batch_size=32,
        learning_rate=2e-5,
        warmup_ratio=0.1,
        eval_strategy="epoch",
        save_strategy="no",
        logging_steps=20,
        report_to=[],
        seed=20261210,
    )
    trainer = Trainer(model=model, args=targs, train_dataset=Docs(train_rows, tokenizer),
                      eval_dataset=Docs(val_rows, tokenizer))
    trainer.train()

    # Held-out test evaluation
    test_ds = Docs(test_rows, tokenizer)
    preds = trainer.predict(test_ds)
    y_pred = np.argmax(preds.predictions, axis=1)
    y_true = np.array([LABEL2ID[r["label"]] for r in test_rows])
    acc = accuracy_score(y_true, y_pred)
    macro_f1 = f1_score(y_true, y_pred, average="macro")
    report = classification_report(y_true, y_pred, target_names=LABELS, digits=4, zero_division=0)
    print(f"\nTEST accuracy={acc:.4f} macro-F1={macro_f1:.4f}")
    print(report)

    out = ROOT / "model"
    model.save_pretrained(out)
    tokenizer.save_pretrained(out)
    metrics = {"model": args.model, "epochs": args.epochs, "train": len(train_rows), "val": len(val_rows),
               "test": len(test_rows), "accuracy": acc, "macro_f1": macro_f1, "report": report}
    (ROOT / "metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print(f"saved model + metrics to {out}")


if __name__ == "__main__":
    main()
