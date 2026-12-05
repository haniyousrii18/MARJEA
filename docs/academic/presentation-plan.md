# Marjea: presentation plan for the professor and the team

Date: 4 December 2026. Working draft for team review.

> **Resolve this before presenting.** You asked for a planning-stage presentation. The project references say otherwise: `README.md` and the PRD mark the core product as implemented, the plan PDF (1 Dec 2026) reports test runs and captures of a running app, and the README refers to the repository as public. The slides below use "planned" and "proposed" and make no implementation or test claims. They also never say that nothing has been built. Confirm that your professor understands what this presentation covers. If asked, answer truthfully (question 1 in section 9).

> **Update, 5 December 2026.** The team now presents AI as two planned capabilities: (1) OCR and extraction for lab results, medical and radiology reports and prescriptions; (2) a RAG chatbot that answers from reviewed medical sources and the patient's record, and carries out selected site tasks by text or voice, with an attached photo or file, after the patient confirms. Sections 2, 4, 5, 6, 7 and 9 reflect this where it concerns AI. AI is a core part of the project and is not yet in operation: document reading and the record assistant are written but never run live; RAG answers and chat tasks are planned. The slide numbers below follow the earlier 27-slide outline; the current deck has 38 slides.

**Labels:** **[Doc]** documented in a project file · **[Proposal]** recommended here or by the team's design plan · **[Open]** needs a team decision · **[Placeholder]** fill in.

**Assumptions to replace:** 4 presenters, about 22 minutes of talk plus 8 minutes of questions, 16:9 slides. None of these is stated in the references.

---

## 1. Project facts found in the references

| Topic | Fact [Doc] | Source |
|---|---|---|
| Name | Marjea (Arabic name means "reference"); formerly Naseej | `PRODUCT.md` |
| Description | A patient-owned health history and visit-preparation app | `PRODUCT.md`, PRD 2.2 |
| Problem | Clinic systems keep information inside one provider; history, medicines, allergies and papers are scattered and hard to explain in a short consultation; handing over a paper file gives away everything with no end date | Plan PDF p.2; `ui-ux-plan.md` §1 |
| Users | The patient (only signed-in user); the clinician (no account, read-only link) | `PRODUCT.md`, PRD §2 |
| Core loop | Record → organize → prepare → approve → share by temporary QR → clinician reads | PRD §1 |
| Principles | The patient decides; suggestions are not facts; every item is traceable; honest states; not a doctor; Arabic and English equally | `PRODUCT.md` |
| Non-goals | Diagnosis, triage beyond a fixed emergency message, treatment or dose advice, clinic portals, clinician accounts, regulatory compliance claims | PRD §3 |
| Data | Synthetic data only; academic prototype | `PRODUCT.md` |
| Languages | Arabic (primary, right-to-left) and English | `PRODUCT.md` |
| Frontend | React 19, Vite 8, TypeScript, CSS design tokens, installable web app (PWA) | `PRODUCT.md`, `README.md` |
| Backend | Node.js, Express 5, TypeScript, PostgreSQL, email and password sign-in with JWT, account email service, protected local file storage | `README.md`, `architecture.md` |
| AI services | Behind a replaceable boundary; not yet in operation: code written, never run against a live provider | `PRODUCT.md` |
| Document reading | Per-file confirmation; results are unconfirmed suggestions with page and passage; only the patient's confirmation creates a record entry | PRD FR-05 |
| Upload types | PDF, PNG, JPEG up to 4 MB | PRD FR-04 |
| Reading categories | Condition, medication, allergy, lab value, procedure, follow-up, other; Arabic or English text | `backend/src/services/ai/types.ts`, `prompt.ts` |
| Assistant | Answers from the patient's own record with checked citations or "not recorded"; drafts symptoms; navigates; cannot write; fixed replies for emergency wording and advice requests | PRD FR-08, FR-10 |
| Not AI | Record search and translation of typed text use no AI | PRD FR-17, FR-19 |
| Sharing | Approved summary only; chosen documents; identity on/off; expiry; instant revoke; access history; QR shown once | PRD FR-11 to FR-14 |

**Reviewed:** `PRODUCT.md`, `DESIGN.md`, `README.md`, `docs/design/ui-ux-plan.md`, PRD, `patient-record.md`, `architecture.md`, `api-spec.md`, `user-guide.md`, `accessibility-scan.md`, `test-plan.md` (in part), documentation indexes, parts of the plan PDF (text only), diagrams 01, 02, 04, 05 and 12, one screen image (English Home), and selected backend files on the assistant and document reading.

**Not reviewed:** graduation book, requirements PDF, `database-erd.md`, Penpot file, Figma file (known only through `ui-ux-plan.md`), diagrams 03, 06–11 and the Chen/mapping drawings, other screen images.

Note: `DESIGN.md` is the project's design file and says it describes what the code does today.

---

## 2. Missing information and decisions to confirm

### Terms that differ from the documents

| Your term | What the files say | Recommendation |
|---|---|---|
| **OCR** | The documents say "AI document reading". The word OCR appears in the provider instruction in the code ("OCR, classification and extraction only"). No separate OCR engine is documented. | [Proposal, adopted for the talk] Present it as OCR and extraction. [Open] Provider reads the file directly, or a dedicated OCR engine first. |
| **RAG** | Not mentioned in the project files reviewed. The documented assistant sends a short, capped list built from the patient's record, then checks citations. There are no embeddings or vector database. | [Proposal, adopted for the talk] Present a planned RAG chatbot over a reviewed medical source library plus the patient's record. Do not describe it as existing. |
| **Chatbot actions** | The documented assistant cannot write. | [Proposal] Present site actions as a new planned capability, always confirmed by the patient. |

### Decisions

| ID | Question | Provisional recommendation |
|---|---|---|
| D1 | Retrieval method for the medical source library and the patient record: keyword search, embeddings with a vector store, or both | Compare on a prepared Arabic and English question set |
| D2 | AI provider and data-processing agreement | Choose before any non-synthetic use. Google's free tier may use content to improve its products |
| D3 | Who clinically reviews emergency and refusal wording? | Name a reviewer; until then say "not clinically reviewed" |
| D4 | Symptom severity: 1–10 (PRD FR-02, `api-spec.md`) or mild/moderate/severe (user guide) | Three labels on screen; confirm how they map to the stored number |
| D5 | Success targets for usability and assistant evaluation | Agree with the supervisor |
| D6 | Hosting, HTTPS, backups, encryption at rest, deleted-file retention | List as open |
| D7 | Privacy notice and account deletion | Required before real users |
| D8 | Email service | Choose one |
| D9 | "From my clinicians" tab although clinicians have no account | Omit until defined |
| D10 | Longest share duration shown (user guide: 7 days by default) | Offer 1 hour, 24 hours, 3 days, 7 days |
| D11 | Should the public site respect reduced motion? (documented decision: it does not) | Respect it |
| D12 | Presentation time, presenter names, professor's marking criteria | [Placeholder] |
| D13 | Which medical sources go in the library, and who reviews and approves them | [Open] Name a clinical reviewer; keep a source list with review dates |
| D14 | Which actions the chatbot may perform | Start with preparing an upload, a symptom draft and a visit summary. Saving, sharing and deleting always need confirmation |
| D15 | Voice input: which service, and Arabic dialect quality | [Open] Show the recognized text before acting |

### Gaps in the existing diagrams (fix or explain)

- **Use case (04) and context (01):** the repository diagrams now show AI services, including the document file sent for reading, and the planned chat task.
- **Privacy wording:** "no name, ID or contact" is documented for the assistant's text context. A document sent for reading may contain all of these.
- **Sequence:** none exists in the repository for the chatbot or document reading. A draft is in the Appendix.

---

## 3. Recommended structure and timing

27 slides including 3 short section dividers, plus 2 backup slides.

| Section | Slides | Presenter | Minutes |
|---|---|---|---|
| Introduction and actors | 1–7 | [Team Member 1] | 5.5 |
| Frontend and UI/UX | 8–14 | [Team Member 2] | 5.4 |
| AI features | 15–18 | [Team Member 3] | 4.2 |
| Backend and system design | 19–24 | [Team Member 4] | 5.2 |
| Open decisions | 25 | [Team Member 3] | 0.7 |
| Conclusion | 26 | [Team Member 1] | 0.5 |
| Questions | 27 | All | 8 |

Totals: TM1 6.0, TM2 5.4, TM3 4.9, TM4 5.2 (about 21.5 minutes of talk). For a 15-minute slot, hide the dividers and slides 12, 14 and 23 (saves about 2.7 minutes), then trim about 4 more minutes from the remaining notes.

---

## 4. Slide-by-slide plan

| # | Title | Purpose | Main takeaway | Visual | Who | Min |
|---|---|---|---|---|---|---|
| 1 | Marjea | Open | A patient-owned health history | Logo on dark slate | TM1 | 0.5 |
| 2 | Roadmap | Orient | Four parts, then questions | 4-step line | TM1 | 0.5 |
| 3 | The Problem | Motivate | Health information is scattered | 3 icons: scattered, rushed, over-shared | TM1 | 1.0 |
| 4 | Who It Is For | Users | Patient controls; clinician reads | Two user cards | TM1 | 0.75 |
| 5 | Our Proposed Solution | Value | One record, shared by choice | Core-loop diagram | TM1 | 1.0 |
| 6 | Stage and Scope | Set expectations | Plan and design; clear limits | In / out columns | TM1 | 0.75 |
| 7 | Actors and Use Cases | Interactions | Three actors, one in control | Use case diagram 04, redrawn wide | TM1 | 1.0 |
| 8 | Section: Experience | Transition | — | Divider | TM2 | 0.15 |
| 9 | Planned Screens | Coverage | Each screen has one job | Grouped screen map | TM2 | 1.0 |
| 10 | Main Journey and Navigation | Flow | Record to share in clear steps | Navigation overview (Appendix A3) | TM2 | 1.0 |
| 11 | Key Screen Concepts | Make it concrete | Control is visible on screen | 4 Figma frames: Home, Summary editor, Share, Clinician view | TM2 | 1.0 |
| 12 | Responsive Design | Devices | One product, three layouts | Phone, tablet, desktop frames | TM2 | 0.75 |
| 13 | Visual Direction | Identity | Calm clinical teal | Swatches and type sample | TM2 | 0.75 |
| 14 | Usability, Accessibility, Tools | Quality | Designed for varied literacy | Checklist and tool logos | TM2 | 0.75 |
| 15 | Section: AI Features | Transition | OCR and a RAG chatbot | Divider | TM3 | 0.15 |
| 16 | Medical Documents: OCR | OCR flow | Reading is not confirming | 5-step flow and suggestions screen | TM3 | 1.5 |
| 17 | Chatbot: Trusted Answers | RAG | Retrieve, answer, cite | Flow and illustrative chat | TM3 | 1.5 |
| 18 | Chatbot Actions on the Site | Actions | The patient confirms | Request-to-saved flow | TM3 | 1.0 |
| 19 | Section: System Design | Transition | — | Divider | TM4 | 0.15 |
| 20 | Backend and Stack | Responsibilities | A strict server in the middle | Stack table | TM4 | 1.0 |
| 21 | System Overview | Architecture | Everything passes through the API | Architecture draft (Appendix A4) or diagram 01 | TM4 | 1.0 |
| 22 | Data Model | ERD | The patient owns every record | Simplified ERD (Appendix A5) | TM4 | 1.0 |
| 23 | The Role of the API | Interfaces | Grouped by patient task | 6 API blocks | TM4 | 0.75 |
| 24 | Sharing, Step by Step | Sequence | Share is temporary and revocable | Sequence 05, split in two builds | TM4 | 1.25 |
| 25 | Open Decisions and Risks | Maturity | We know what is unsettled | 7-row table | TM3 | 0.7 |
| 26 | Conclusion and Next Steps | Close | Patient control first | Core loop and 4 steps | TM1 | 0.5 |
| 27 | Questions | Discussion | — | Logo | All | 8 |
| B1 | Backup: Full ERD | Detail | — | `12-erd.png` | TM4 | — |
| B2 | Backup: Document Flowchart | Detail | — | `02-flowchart.png`, in two halves | TM3 | — |

---

## 5. Draft slide text (exact, English)

**1. Marjea**
An AI-Powered Personal Health Record and Visit Preparation Platform
Graduation Project · proposal: planning and design
**Submitted by:** Hani Yousri Mahmoud Mokhtar (235191) · Mahmoud Ahmed Ramadan (234243) · Rodina Ramadan Bakry Sayed (230875) · Mustafa Abd Elhakeem Mostafa (232140) · Mohannad Mohamed Mohamed Tawfiq (231001) · Marwan Hasan Abdelmoneim Lotfy (231810) · Abdelrahman Adel Abdo Hassan (230182)
**Supervised by:** Dr. Farag Mahmoud · **Assistant:** Eng. Mohamed Yasser

**2. Roadmap**
1. Introduction
2. Experience: screens and design
3. AI features
4. System design
Then: open decisions, next steps, questions

**3. The Problem**
- Health information stays inside each provider
- History and papers are hard to explain in a short visit
- Handing over a file shares everything, with no end date

**4. Who It Is For**
**Patient:** keeps the record, decides what is shared
**Clinician:** opens a temporary link, reads only, needs no account
Arabic first, English fully supported

**5. Our Proposed Solution**
Record → Organize → Prepare → Approve → Share by QR → Read
- The patient decides
- Every item shows its source
- Sharing expires and can be revoked

**6. Stage and Scope**
Presented today: our plan and design
**In scope:** health record, documents, visit summary, temporary sharing, AI support
**Out of scope:** diagnosis, treatment advice, clinic portals, clinician accounts
Synthetic data only

**7. Actors and Use Cases**
**Patient:** record, upload, prepare, approve, share, revoke
**Clinician:** read the approved summary and permitted documents
**AI services:** document OCR and the chatbot, used only with patient consent

**8. Experience**
What the patient and clinician will see

**9. Planned Screens**
- **Understand:** Home · Health profile · Timeline
- **Capture:** Symptoms · Documents
- **Prepare:** Visits · Summary editor · Preview
- **Share:** QR · Access history · Clinician view
- **Support:** Assistant · Notifications · Settings

**10. Main Journey**
Sign in → Home → Record a symptom → Timeline → Prepare a visit → Approve → Create QR → Clinician reads → Revoke or expire
Home is the hub

**11. Key Screen Concepts**
- Home: the next action first
- Summary: the patient edits and approves
- Share: see what leaves before confirming
- Clinician: read-only, allergies first
*Proposed design*

**12. Responsive Design**
**Phone:** one column, bottom tab bar
**Tablet:** navigation drawer
**Desktop:** icon rail or full sidebar
Right-to-left and left-to-right layouts

**13. Visual Direction: Calm Clinical Teal**
Teal `#137C72` · Mist `#F7F9F8` · Ink `#182B36` · Slate `#101B22`
Sora and Plus Jakarta Sans · Cairo and IBM Plex Sans Arabic
Light and dark themes
One main action per page

**14. Usability and Accessibility**
- Short, calm language and large touch targets
- Visible focus and keyboard use
- Color never carries meaning alone
- Errors explain how to recover
- Planned: usability test with 5 participants
Frontend: React · Vite · TypeScript · installable web app
Design tools: Figma · diagrams.net · Mermaid

**15. AI Features**
Document OCR and a RAG chatbot

**16. Medical Documents: OCR and Extraction**
Upload → Patient consents for this file → OCR reads text → Extracts possible health facts → Patient reviews or dismisses
- Lab results, medical and radiology reports, prescriptions
- Radiology: the report text is read; the scan image is not interpreted
- Extracted results and medicines stay suggestions until the patient confirms
*Proposed workflow; provider choice pending*

**17. Chatbot: Trusted Answers with RAG**
Ask by text or voice → Safety check → Retrieve trusted source passages → Model drafts a source-based answer → Check citations and safety → Answer with sources or flag a gap
- Planned sources: reviewed medical references and the patient record
- No diagnosis or treatment advice; urgent concerns get safe guidance
*Illustrative example on screen; sources still to be selected and reviewed*

**18. Chatbot Actions on the Site (Proposed)**
Patient attaches a lab-result photo and says "add it to my documents" → OCR reads the file with consent → Chatbot prepares the addition → Patient reviews and confirms → Saved in My documents
- **It can prepare:** a document upload, a symptom draft, a visit summary draft
- **Needs confirmation:** saving to the record, creating or revoking a share, deleting
- **Limits:** consent before AI use; OCR and answers can be wrong; no diagnosis or treatment advice

**19. System Design**
How the parts are planned to work together

**20. Backend and Planned Stack**
**Responsibilities:** accounts · ownership checks · records and files · summaries · sharing · safety rules
**Web:** React, Vite, TypeScript
**Server:** Node.js, Express, TypeScript
**Data:** PostgreSQL and protected file storage
**AI:** OCR service and RAG chatbot over a reviewed medical source library
**Email:** verification and password reset

**21. System Overview**
Patient and clinician browsers → API → database and files
Connections: OCR service, RAG chatbot and its reviewed medical source library, notifications
The browser never talks to the AI services directly

**22. Data Model**
- A user account has a patient profile
- The profile owns entries, symptoms, documents and visit summaries
- Documents produce suggestions that may become entries
- A share holds a frozen copy, allowed documents and access events

**23. The Role of the API**
Account · Health record · Documents · Visit summary · Sharing · Assistant
- Every private request is checked for ownership
- Public share requests need a valid token and are rate limited

**24. Sharing, Step by Step**
Draft → Approve → Create share → Clinician opens → Validity checked → Read-only view → Revoke
Only a hash of the share token is stored

**25. Open Decisions and Risks**
| Topic | To decide |
|---|---|
| AI provider | Choice and data agreement |
| Retrieval and evaluation | Method, and how to measure OCR and answer accuracy |
| Medical sources | Which sources, and who reviews them |
| Chatbot actions | Which actions are allowed |
| Safety wording | Clinical reviewer |
| Privacy | Notice and account deletion |
| Deployment | Hosting, encryption, backups |

**26. Conclusion**
Marjea puts the health record with the patient
**Next:** confirm open decisions · review designs with users · evaluate AI on synthetic data · agree success targets

**27. Questions?**
Thank you

---

## 6. Speaker notes and handoffs

**1 (TM1).** "Good morning. We are presenting Marjea, which means 'reference' in Arabic. It is a proposal for an app where patients keep their own health history and prepare for doctor visits."
*Next:* "Here is how we will take you through it."

**2.** "We start with the need, then the experience, the AI features and the system behind them. We finish with what is still undecided."
*Next:* "First, the problem."

**3.** "A patient's history is often split across providers and paper. In a short consultation it is hard to remember medicines, allergies and when a symptom began. Handing over a whole file also gives away more than needed."
*Next:* "So who are we designing for?"

**4.** "The patient is the only person with an account. The clinician receives a temporary link and sees only what the patient approved. We assume users have varied digital and health literacy."
*Next:* "This leads to our proposed solution."

**5.** "The patient records information, sees it in order, prepares a summary, approves it and shares it by QR code. Marjea organizes information. It is not a doctor."
*Next:* "We also set clear boundaries."

**6.** "Today we present the plan and design. We deliberately exclude diagnosis and treatment advice. All sample data is synthetic, and we claim no regulatory compliance."
*Next:* "This diagram shows who does what."

**7.** "The patient drives almost every use case. The clinician has two: read the summary and open a permitted document. The AI services support document OCR and both chatbot goals, only with patient consent."
*Handoff:* "[Team Member 2] will show what this looks like."

**8 (TM2).** "I will cover the planned user experience."

**9.** "We grouped screens by what the user is trying to do. Home shows the next action. The clinician has a single reading page, plus a clear page for links that no longer work."
*Next:* "Here is how a user moves between them."

**10.** "Home is the hub. Each step points to the natural next one: a saved symptom appears on the timeline, and an approved summary offers sharing. Delete actions are planned to be reversible."
*Next:* "Four screen concepts show the idea."

**11.** "These are design concepts. Notice the trust moments: the patient reviews the summary, sees what will be shared, confirms, and can revoke."
*Next:* "These must work on every screen size."

**12.** "Below 720 pixels, a proposed boundary, we use one column and a tab bar. Up to 1023 we use a drawer. From 1024 an icon rail, and from 1280 a full sidebar. Arabic mirrors the layout."
*Next:* "Consistency comes from a shared visual language."

**13.** "Teal marks actions and selection. Status colors always come with a word or symbol. Surfaces are light mist by day and deep slate by night."
*Next:* "Appearance is only part of usability."

**14.** "We plan keyboard support, visible focus, readable contrast and honest empty states: 'not recorded' must never look like 'absent'. Our proposed usability test has five participants, using synthetic data. Targets will be agreed with our supervisor."
*Handoff:* "[Team Member 3] will explain the AI features."

**15 (TM3).** "Marjea has two planned AI capabilities. OCR extracts text and possible facts from medical documents. A RAG chatbot answers from reviewed sources and can prepare selected tasks in the site by text or voice, with patient confirmation."

**16.** "OCR turns text in a scan or photo into machine-readable text, then extracts possible medicines or test results: lab results, medical and radiology reports, and prescriptions. For radiology it reads the report text and does not interpret the image. Every result remains a suggestion until the patient confirms it."
*Next:* "The second feature is the chatbot."

**17.** "Retrieval-augmented generation means we first fetch relevant passages from a curated, clinically reviewed library, and from the patient's record when needed, then ask the model to answer using them. The model is not trained on patient records. If there is no supporting evidence, the chatbot says so. The library still needs to be selected and reviewed."
*Next:* "The second goal is doing tasks in the site."

**18.** "The patient can attach a photo and say or type: add it to my documents. The chatbot prepares the addition, and nothing is saved until the patient reviews and confirms. Sharing and deleting never run without that confirmation. Which actions are allowed is still our decision to make."
*Handoff:* "[Team Member 4] will explain the system behind this."

**19 (TM4).** "Now the technical plan."

**20.** "The server is where the rules live. It checks that each record belongs to the signed-in patient and enforces consent. These technologies are the ones named in our project documents."
*Next:* "Here is how the parts connect."

**21.** "Both browsers talk to our API. The API reads the database and file store. The OCR service, the RAG chatbot and email sit behind the API, so it controls what leaves the system."
*Next:* "Next, the data."

**22.** "The center of the model is the patient profile. A suggestion from a document is stored apart from confirmed entries. A share keeps a copy of what was approved, so later edits do not change it."
*Next:* "The API exposes this by task."

**23.** "We group the API by task. We show responsibilities here; endpoint details will be finalized in review."
*Next:* "One interaction shows several of these rules together."

**24.** "The patient approves a summary and confirms a share. The API stores a copy and only a hash of the token. When the clinician opens it, the API checks expiry and revocation and records the access. After revocation, the next request is refused."
*Handoff:* "[Team Member 3] will cover what is still open."

**25 (TM3).** "These decisions affect safety and privacy, so we would value your advice, especially on evaluating the assistant."
*Handoff:* "[Team Member 1] will conclude."

**26 (TM1).** "Our proposal keeps control with the patient: record, review, approve and share for a limited time. Our next steps are listed here."
*Next:* "We welcome your questions."

**27 (All).** Agree who answers: TM1 scope, TM2 design, TM3 AI and safety, TM4 data and system.

---

## 7. Diagram inventory and source status

| Diagram | Status | File (`docs/diagrams/exports/`) | Slide | Preparation |
|---|---|---|---|---|
| ERD | Found | `12-erd.png` | 22, B1 | Too dense for projection: use A5, keep full version as backup |
| Flowchart (document upload and review) | Found | `02-flowchart.png` | 16, B2 | Very tall: use A1, split the original |
| Use case | Found | `04-use-case-diagram.png` | 7 | Portrait: redraw wide; add AI link to document reading |
| Sequence (approve, share, read, revoke) | Found | `05-sequence-diagram.png` | 24 | Portrait: split at "Patient shows the QR"; render from `source/sequence-diagram.mmd` |
| Context | Found | `01-context-diagram.png` | 21 (alternative) | Add the document-file flow |
| Activity, state, class, DFD 0–2, Chen ERD, mapping | Listed, not opened | `03`, `06`–`11`, `13` | Question backup | Review before relying on them |
| Chatbot sequence or flow | Not found | — | 17 | Team to approve draft A2 |

### Appendix: proposed drafts for team review

**A1. Document reading** (condensed from flowchart 02 and FR-05)

```mermaid
flowchart LR
  U[Upload PDF or photo] --> C{Allow reading this file?}
  C -->|No| V[Keep in vault only]
  C -->|Yes| R[Read text and extract] --> S[Unconfirmed suggestions] --> P{Patient decides}
  R -->|fails| V
  P -->|Confirm| E[Record entry]
  P -->|Dismiss| D[Mark rejected]
```

**A2. Chatbot retrieval flow** [Proposal]. Assumes the patient has consented. The retrieval method is open (D1).

```mermaid
sequenceDiagram
  actor P as Patient
  participant F as Web app
  participant B as API
  participant L as Reviewed medical library
  participant D as Database
  participant M as AI provider
  P->>F: Ask a question
  F->>B: Send question
  alt Emergency wording or advice request
    B-->>F: Fixed reply, no model call
  else Allowed question
    B->>L: Retrieve relevant passages
    L-->>B: Passages with sources
    B->>D: Retrieve this patient's relevant items
    D-->>B: Items with sources
    B->>M: Question, passages and minimized items
    M-->>B: Draft answer with citations
    B->>B: Check citations and unsafe content
    B-->>F: Cited answer, not recorded, or refusal
  end
```

**A3. Navigation overview** (from `ui-ux-plan.md` §4)

```mermaid
flowchart LR
  L[Public site] --> S[Sign in] --> H[Home]
  H --> HP[Health profile]
  H --> T[Timeline and symptoms]
  H --> Doc[Documents]
  H --> A[Assistant]
  H --> Vi[Visit summary] --> Sh[Share by QR] -.-> Cl[Clinician view]
```

**A4. Architecture** (simplified from `architecture.md`)

```mermaid
flowchart LR
  PB[Patient browser] --> API[Backend API]
  CB[Clinician browser] --> API
  API --> DB[(PostgreSQL)]
  API --> FS[(Protected files)]
  API -.->|with consent| O[OCR service]
  API -.->|with consent| R[RAG chatbot]
  R -.-> L[(Reviewed medical sources)]
  API -.-> M[Email service]
```

**A5. Simplified ERD** (entities only, from diagram 12; account tokens, AI metadata, translations, document links and the direct source-document link to entries omitted)

```mermaid
erDiagram
  USERS ||--o| PATIENT_PROFILES : has
  PATIENT_PROFILES ||--o{ HEALTH_ENTRIES : owns
  PATIENT_PROFILES ||--o{ SYMPTOM_REPORTS : records
  PATIENT_PROFILES ||--o{ DOCUMENTS : owns
  PATIENT_PROFILES ||--o{ VISIT_PREPS : prepares
  PATIENT_PROFILES ||--o{ RECORD_SHARES : creates
  DOCUMENTS ||--o{ DOCUMENT_FACTS : suggests
  DOCUMENT_FACTS |o--o{ HEALTH_ENTRIES : "confirmed into"
  VISIT_PREPS |o--o{ RECORD_SHARES : "source of"
  RECORD_SHARES ||--o{ SHARE_DOCUMENTS : grants
  DOCUMENTS ||--o{ SHARE_DOCUMENTS : "included in"
  RECORD_SHARES ||--o{ SHARE_ACCESS_EVENTS : logs
```

---

## 8. Visual design direction

Use the documented identity [Doc]; slide layout choices are [Proposal].

| Element | Direction |
|---|---|
| Content slides | Background `#F7F9F8`, text `#182B36`, accent `#137C72`, white cards |
| Title, dividers, Q&A | Background `#101B22`, text `#F0F5F3`, accent `#59C3B2` |
| Status | Amber `#FBF0D9` with text `#7A4B00` for [Open] or "needs review", always with a word |
| Type | Sora headings 36–44 pt; Plus Jakarta Sans body, at least 20 pt; diagram labels at least 16 pt |
| Logo | `frontend/public/logo-mark.svg` |
| Layout | One idea per slide, wide margins, left-aligned titles, same grid throughout |
| Imagery | Frames from the Figma file "Marjea – UX proposal" (linked in `ui-ux-plan.md`), each tagged "Proposed design" |
| Motion | Fade between slides; step-by-step builds only on slides 5, 16, 17 and 24 |

**Screens:** prefer the Figma proposal frames. The images in `docs/design/book-screens/` are captures of a running app, so do not caption them "planned concept". The Figma QR codes are decorative. I did not open the Figma file; its own plan says layouts need visual checking.

---

## 9. Likely professor questions and suggested answers

| # | Question | Suggested answer | Confirm? |
|---|---|---|---|
| 1 | Have you started building? | "[Say the true status.] Our repository documents an implemented prototype with AI features not yet run against a live provider. This talk focuses on the design." | **Yes, essential** |
| 2 | How is this different from a clinic record system? | The patient owns the record and shares chosen content for a limited time, with any provider. | No |
| 3 | Does it diagnose? | No. Diagnosis, treatment advice and dose changes are non-goals. | No |
| 4 | What if document reading is wrong? | It remains an unconfirmed suggestion with page and passage until the patient confirms it. A patient could still confirm a mistake. | No |
| 5 | Is your chatbot really RAG? | That is the plan: retrieve passages from a reviewed medical library and the patient's record, then answer from them with citations. The retrieval method is still to be decided. | Yes (D1) |
| 6 | Can it invent information? | A model can. Unknown citations are removed and uncited answers become "not recorded", but a cited sentence can still be wrong. | No |
| 7 | What data goes to the AI provider? | Only after consent. The assistant gets a minimized text list without name, ID or contact details, though free text could contain identifiers. Document reading sends the confirmed file itself. | No |
| 8 | Is it secure? | The design uses ownership checks, hashed temporary share tokens, expiry, revocation and rate limits. Encryption at rest and a production review remain open. | Yes (D6) |
| 9 | Does it comply with health regulations? | We make no compliance claim. Only synthetic data is allowed. | No |
| 10 | What if someone gets the QR code? | Anyone holding a valid link can read that share. Expiry, revocation, limited content and access history reduce the exposure. | No |
| 11 | Why web rather than native apps? | One responsive, installable web app serves phone and desktop, and the clinician needs no installation. | Yes, as your reasoning |
| 12 | Why PostgreSQL? | The data is strongly related: owners, sources, shares and events. | Yes, as your reasoning |
| 13 | How will you evaluate it? | Proposed measures: task success and time in five journeys, share of answers with a valid source, and zero unsafe replies on a prepared safety set. | Yes (D5) |
| 14 | How will you handle Arabic? | Arabic right-to-left is the primary design and English an equal. AI quality in Arabic still has to be evaluated. | No |
| 15 | What if the AI is unavailable? | The record, documents, summary and sharing are designed to work without it. | No |
| 16 | Which medical sources, and who approves them? | Still to be chosen. Our rule: only sources a named clinical reviewer has approved. | Yes (D13) |
| 17 | How will you measure OCR and answer accuracy? | Proposed: field-level accuracy on synthetic Arabic and English documents, and the share of answers fully supported by their cited passages. | Yes (D5) |
| 18 | Can the chatbot delete or share by mistake? | It only prepares the action. Saving, sharing and deleting need the patient's confirmation. | Yes (D14) |

---

## 10. Final review checklist

- [ ] Team agrees on the honest answer to question 1, and the professor knows the scope of this talk
- [ ] Names, course, date and time limit filled in
- [ ] Decisions D1–D5 settled or shown as open
- [ ] Diagram gaps in section 2 fixed or explained
- [ ] Drafts A1–A5 approved by the team
- [ ] Figma frames checked, tagged "Proposed design", with no real personal data
- [ ] No demo passwords, API keys or local addresses on any slide
- [ ] No "implemented", "tested" or compliance claims on slides
- [ ] "OCR" and "RAG" explained in plain words
- [ ] Diagrams readable from the back of the room
- [ ] Contrast checked, including text on teal
- [ ] Full rehearsal timed; each member can answer questions on their section
- [ ] PDF copy exported in case of projector problems
