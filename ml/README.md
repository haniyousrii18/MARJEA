# Marjea — local deep-learning document classifier

A small multilingual transformer fine-tuned to classify an uploaded medical document into one of the
document types already defined in `backend/src/services/ai/types.ts` (`DOCUMENT_TYPES`, minus
`unreadable`, which is a fallback state rather than a learnable class):

`lab_report · imaging_report · prescription · discharge_summary · clinical_note · referral ·
vaccination_record · administrative · other`

Its output is a **suggestion only** (type + confidence). In Marjea nothing a model produces enters the
patient's record until the patient confirms it — this classifier honours the same rule through the
existing `DocumentAnalysisProvider` boundary.

## Dataset (fully synthetic)

`generate_dataset.py` builds every document from original sentence templates written for this project,
with randomised slots (synthetic names, dates, facilities, laboratory values, medicines). No real
patient data and no copied real documents are used anywhere.

- 648 documents: 9 classes × 2 languages (Arabic + English) × 36 per class/language
- Stratified split (fixed seed 20261210): train 468 · validation 90 · test 90
- Files: `data/train.jsonl`, `data/val.jsonl`, `data/test.jsonl` — `{"text", "label", "lang"}` per line

Regenerate with: `python3 generate_dataset.py`

## Training (CPU)

```bash
python3 -m venv .venv
.venv/bin/pip install torch --index-url https://download.pytorch.org/whl/cpu
.venv/bin/pip install transformers scikit-learn
.venv/bin/python train.py            # fine-tunes distilbert-base-multilingual-cased, 3 epochs
.venv/bin/python predict.py "Laboratory Report ..."   # standalone inference
.venv/bin/python export_onnx.py      # exports model/ to onnx/ for the TypeScript provider
```

Held-out test metrics from the actual training run are in **REPORT.md** (written after training;
the numbers there are the run's real output, mirrored in `metrics.json`).

## Integration

`export_onnx.py` produces `onnx/` (config.json, tokenizer files, `onnx/model.onnx`). Copy that folder to
`backend/models/classifier/` (not committed — same pattern as the translation models) and set
`AI_PROVIDER=local` to let the backend's `LocalClassifierProvider`
(`backend/src/services/ai/localClassifierProvider.ts`) serve document-type suggestions fully offline.
Fact extraction stays with the existing providers; the local provider returns the type suggestion and
an empty fact list, honestly labelled in its model name.
