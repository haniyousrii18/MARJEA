# System analysis diagrams — Marjea | مرجع

The diagrams of Chapter 4 in the order of the Dr's guide (4.4 to 4.9) plus two supplementary figures, drawn from the current code and migrations 001 to 012. Every figure is one A4 portrait page (210 x 297 mm); the PDF is vector and the PNG is 600 dpi, so every figure can be zoomed without losing quality. The figures describe the whole project: they do not mark what is implemented and what is not.

| Figure | Diagram | File |
|---|---|---|
| 4.1 | Context diagram of the system | `1-context-diagram` |
| 4.2 | Primary use case diagram of the system | `2-use-case-diagram` |
| 4.3 | Sequence diagram for approving, sharing and revoking a visit summary | `3-sequence-diagram` |
| 4.4 | Class diagram of the system | `4-class-diagram` |
| 4.5 | Activity diagram: preparing and sharing a visit summary | `5-activity-diagram` |
| 4.6 | Entity-relationship diagram of the database | `6-erd` |
| 4.7 | Mapping of the entity-relationship diagram (relational schema) | `7-erd-mapping-schema` |
| 4.8 | State diagrams of the visit summary (VisitPrep) and of a share (RecordShare) | `8-state-diagram` |
| A.1 | Flowchart: AI task consent, result review and optional acceptance (supplementary) | `9-ai-consent-flowchart` |

The order and numbering follow the reference book F27_708 (figures are numbered in sequence, as Word numbers them). `exports/book/` holds each drawing alone, without caption, for pasting into Word.

Section 4.6.2 (use-case scenarios) is a set of tables, not a diagram; the text of 4.4 to 4.9, the entity-to-table table and the three scenario tables are in the book draft `F27_812_ref.docx`.

## Folders

| Folder | Contents |
|---|---|
| `html/` | One HTML file per diagram, plus `index.html` |
| `exports/pdf/` | One PDF per diagram |
| `exports/png/` | PNG images at 600 dpi (4961 x 7016 px) |
| `exports/all-diagrams.pdf` | All nine in the order above |
| `source/` | `build_html.py` (model and drawings), `dlib.py` (SVG toolkit), `export_all.py` |

## Regenerate

```powershell
python docs/diagrams/source/build_html.py     # writes html/ (standard library only)
python docs/diagrams/source/export_all.py     # writes exports/ (needs Google Chrome and PyMuPDF)
```

One function per diagram in `build_html.py`; the ERD and schema tables are in `TABLES`, the foreign keys in `SFK`. Diagrams outside this list (flowchart, DFDs, Chen ERD) are no longer built here; the earlier draw.io and Mermaid sources of the book figures are in [../academic/book/figures/](../academic/book/figures/).

## Notes


- Actors are only parties outside the system: the patient, the clinician (no account, share link only) and the AI services (used for suggestions and answers). Sending the confirmation e-mail and Google sign-in happen inside the system.
- The ERD and schema show the patient-owned record tables with their keys and main columns, checked against the migrations. Audit-only references (`documents.uploaded_by`, `documents.reviewed_by`, `document_facts.reviewed_by`, `document_facts.patient_id`) and the older care-centre tables are not drawn; the full schema is in [../reference/database-erd.md](../reference/database-erd.md).
- Class operations are analysis-level names for behaviour the API provides; attributes follow the database columns.

## Pages

Every figure is one A4 portrait page, scaled by `source/build_html.py` to fill it (see `html/index.html` for the resulting text size). The dense figures (the class diagram, the ERD and the mapping) have small text on A4; zoom the vector PDF to read them. Key: shaded = uses AI services. Stereotypes are written `<<extend>>` in plain ASCII so they survive every PDF viewer.
