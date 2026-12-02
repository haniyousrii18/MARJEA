# Documentation — Marjea | مرجع

Start with the repository [README](../README.md) for setup and an overview. This folder holds everything else, grouped by purpose.

```text
docs/
├── guides/        how to use, build, test and install the project
├── reference/     architecture, API and data model
├── features/      design and rules of each feature
├── product/       product requirements (PRD) and the requirements specification
├── design/        screens, wireframes, mockups, project plan
├── diagrams/      system analysis diagrams (exports and editable sources)
├── academic/      graduation book, presentation, capstone deliverables
├── samples/       synthetic sample files for trying the app
└── archive/       superseded design notes kept for reference
```

Repository root: [README](../README.md), [PRODUCT.md](../PRODUCT.md) (product context), [DESIGN.md](../DESIGN.md) (design system), [SECURITY.md](../SECURITY.md).

## Guides
| Document | For |
|---|---|
| [user-guide.md](guides/user-guide.md) | Using the app and running the demo |
| [team-guide.md](guides/team-guide.md) | Installing from GitHub and working with Git (Arabic) |
| [test-plan.md](guides/test-plan.md) | Test strategy, scenarios and automated tests |
| [Marjea_Setup_Guide.pdf](guides/Marjea_Setup_Guide.pdf) | Step-by-step setup on a new Windows machine (Arabic) |

## Reference
| Document | For |
|---|---|
| [architecture.md](reference/architecture.md) | Components, data flow and known limits |
| [api-spec.md](reference/api-spec.md) | HTTP endpoints |
| [database-erd.md](reference/database-erd.md) | Schema, relationships and migrations |
| [accessibility-scan.md](reference/accessibility-scan.md) | Automated axe-core scan: scope, result, limits |

## Features
| Document | For |
|---|---|
| [patient-record.md](features/patient-record.md) | The patient layer: rules enforced, configuration, limits |
| [accounts.md](features/accounts.md) | Sign-up, email confirmation, password reset, name changes |
| [bilingual-search.md](features/bilingual-search.md) | Searching the record in Arabic and English |
| [notifications.md](features/notifications.md) | In-app notifications |
| [translation.md](features/translation.md) | Arabic / English translation of typed text |
| [pwa.md](features/pwa.md) | Installing Marjea as an app |

## Product
| Document | For |
|---|---|
| [Marjea-PRD.md](product/Marjea-PRD.md) | Product requirements (version 2.2) |
| [Marjea-Requirements.pdf](product/Marjea-Requirements.pdf) | Functional and non-functional requirements with acceptance criteria and traceability |

## Design
See [design/README.md](design/README.md): the 24 screens, the 10 book screens, wireframes and mockups, the clickable prototype, the project plan.

## Diagrams
See [diagrams/README.md](diagrams/README.md): context, DFD levels 0-2, activity, flowchart, use case, sequence, state, class, ERD and ERD mapping.

## Academic
See [academic/README.md](academic/README.md): graduation book, presentation (EN and AR), capstone deliverables.
