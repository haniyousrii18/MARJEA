# System analysis diagrams — Marjea | مرجع

The eight diagrams the book asks for, drawn from the current code and migrations 001 to 012 as portrait A4 (210 x 297 mm) with a 150 mm text block (30 mm side margins, 25 mm top and bottom). Site colours appear only lightly.

| Figure | Diagram | File |
|---|---|---|
| 4.1 | Context diagram of the system | `1-context-diagram` |
| 4.2 | Use case diagram of the system | `2-use-case-diagram` |
| 4.3 | Sequence diagram for approving, sharing and revoking a visit summary | `3-sequence-diagram` |
| 4.4 | Class diagram of the system | `4-class-diagram` |
| 4.5 | Activity diagram: preparing and sharing a visit summary | `5-activity-diagram` |
| 4.6 | State diagram of the visit summary and its share | `6-state-diagram` |
| 4.7 | Entity-relationship diagram of the database | `7-erd` |
| 4.8 | Mapping of the entity-relationship diagram (relational schema) | `8-erd-mapping-schema` |

The order is the one requested for the book. The figure numbers 4.1 to 4.8 follow that order; renumber them in `cap(...)` and `add(...)` in `build_html.py` if the book numbers them differently. The use-case scenarios are text.

## Folders

| Folder | Contents |
|---|---|
| `html/` | One HTML file per diagram, plus `index.html` |
| `exports/pdf/` | One PDF per diagram |
| `exports/png/` | PNG images at 200 dpi |
| `exports/all-diagrams.pdf` | All eight in the order above |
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
