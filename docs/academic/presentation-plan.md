# Marjea: presentation plan for the professor and the team

Date: 4 December 2026, updated 6 December 2026. Working draft for team review.

> **Resolve this before presenting.** You asked for a planning-stage presentation. The project references say otherwise: `README.md` and the PRD mark the core product as implemented, the plan PDF (1 Dec 2026) reports test runs and captures of a running app, and the README refers to the repository as public. The slides use "planned" and "proposed" and make no implementation or test claims. They also never say that nothing has been built. Confirm that your professor understands what this presentation covers. If asked, answer truthfully (question 1 in section 9).

> **Update, 5 December 2026.** The team now presents AI as two planned capabilities: (1) OCR and extraction for lab results, medical and radiology reports and prescriptions; (2) a RAG chatbot that answers from reviewed medical sources and the patient's record, and carries out selected site tasks by text or voice, with an attached photo or file, after the patient confirms. AI is a core part of the project and is not yet in operation: document reading and the record assistant are written but never run live; RAG answers and chat tasks are planned.
>
> **Update, 6 December 2026.** Sections 3 to 10 follow the current 33-slide deck.

**Labels:** **[Doc]** documented in a project file · **[Proposal]** recommended here or by the team's design plan · **[Open]** needs a team decision · **[Placeholder]** fill in.

**To confirm:** the time limit and the professor's marking criteria. Neither is stated in the references.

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
| D12 | Presentation time and professor's marking criteria | [Placeholder] |
| D13 | Which medical sources go in the library, and who reviews and approves them | [Open] Name a clinical reviewer; keep a source list with review dates |
| D14 | Which actions the chatbot may perform | Start with preparing an upload, a symptom draft and a visit summary. Saving, sharing and deleting always need confirmation |
| D15 | Voice input: which service, and Arabic dialect quality | [Open] Show the recognized text before acting |

### Gaps in the existing diagrams (fix or explain)

- **Use case (04) and context (01):** the repository diagrams now show AI services, including the document file sent for reading, and the planned chat task.
- **Privacy wording:** "no name, ID or contact" is documented for the assistant's text context. A document sent for reading may contain all of these.
- **Sequence:** none exists in the repository for the chatbot or document reading. A draft for the chatbot is in section 7.

---

## 3. Structure and timing

33 slides, seven presenters. The slides are in English and the team explains them mainly in Arabic, keeping technical terms in English. Minutes are estimated from the planned Arabic wording; time them in rehearsal.

| Order | Part | Slides | Presenter | Minutes |
|---|---|---|---|---|
| 1 | Opening | 1–2 | Hani | 0.9 |
| 2 | Problem and solution | 3–5 | Mohannad | 1.4 |
| 3 | Scope and use cases | 6–7 | Hani | 1.4 |
| 4 | Experience | 8–11 | Marwan | 1.1 |
| 5 | Screens and responsive design | 12–17 | Abdelrahman | 1.3 |
| 6 | Visual direction, usability, AI documents | 18–22 | Mustafa | 3.3 |
| 7 | AI: chatbot | 23–24 | Rodina | 2.1 |
| 8 | System design | 25–30 | Mahmoud | 3.5 |
| 9 | Open decisions | 31 | Rodina | 0.8 |
| 10 | Conclusion and questions | 32–33 | Hani | 0.7 |

| Presenter | Slides | Minutes |
|---|---|---|
| Hani | 1–2, 6–7, 32–33 | 3.0 |
| Mohannad | 3–5 | 1.4 |
| Marwan | 8–11 | 1.1 |
| Abdelrahman | 12–17 | 1.3 |
| Mustafa | 18–22 | 3.3 |
| Rodina | 23–24, 31 | 2.9 |
| Mahmoud | 25–30 | 3.5 |

About 16 minutes of talk, plus questions. Hani also receives the questions and passes each to the owner in section 9. For a shorter slot, shorten slides 15, 16 and 29.

---

## 4. Slide-by-slide plan

| # | Title | Main takeaway | Visual | Presenter | Seconds |
|---|---|---|---|---|---|
| 1 | Marjea | A patient-owned health record | Logo, team and supervisors | Hani | 32 |
| 2 | Roadmap | Four parts, then open decisions and questions | Roadmap steps | Hani | 24 |
| 3 | The Problem | Health information is scattered | Three problem cards | Mohannad | 26 |
| 4 | Who It Is For | The patient controls, the clinician reads | Two user cards | Mohannad | 27 |
| 5 | Our Proposed Solution | One record, shared by choice | Core loop | Mohannad | 30 |
| 6 | Stage and Scope | Clear limits | In and out of scope | Hani | 37 |
| 7 | Actors and Use Cases | The patient drives the system | Use case diagram | Hani | 48 |
| 8 | Experience | Section divider | — | Marwan | 8 |
| 9 | Planned Screens | Screens grouped by goal | Screen groups | Marwan | 22 |
| 10 | Main Journey | Record to share in clear steps | Nine numbered screens | Marwan | 25 |
| 11 | Home | The next visit first | Home screen | Marwan | 10 |
| 12 | Visit Summary | The patient approves | Summary screen | Abdelrahman | 12 |
| 13 | Share with a Doctor | Sharing is temporary | QR screen | Abdelrahman | 12 |
| 14 | Clinician View | Read only, no account | Clinician screen | Abdelrahman | 12 |
| 15 | More Screens: Capture | Capturing information | Symptom and documents screens | Abdelrahman | 12 |
| 16 | More Screens: Explore | Order over time | Timeline and public page | Abdelrahman | 13 |
| 17 | Responsive Design | One product, three layouts | Phone, tablet, desktop | Abdelrahman | 18 |
| 18 | Visual Direction: Calm Clinical Teal | One identity | Colors and type | Mustafa | 37 |
| 19 | Usability and Accessibility | Designed for varied literacy | Principles | Mustafa | 37 |
| 20 | AI Features | AI is core and not yet in operation | Two features | Mustafa | 21 |
| 21 | Medical Documents: OCR and Extraction | Reading is not confirming | OCR steps | Mustafa | 50 |
| 22 | Document Flowchart | The whole document path | Flowchart on one page | Mustafa | 51 |
| 23 | Chatbot: Trusted Answers with RAG | Retrieve, answer, cite | RAG flow and fictional chat | Rodina | 71 |
| 24 | Chatbot Actions on the Site (Proposed) | The patient confirms every action | Request-to-saved flow | Rodina | 55 |
| 25 | System Design | Section divider | — | Mahmoud | 9 |
| 26 | Backend and Planned Stack | A strict server in the middle | Responsibilities and stack | Mahmoud | 47 |
| 27 | Context Diagram | Who the system talks to | Context diagram | Mahmoud | 38 |
| 28 | Data Model | The patient owns every record | Simplified ERD | Mahmoud | 47 |
| 29 | Entity Relationship Diagram | The full model | ERD, 14 tables | Mahmoud | 33 |
| 30 | The Role of the API | Grouped by patient task | Six API groups | Mahmoud | 38 |
| 31 | Open Decisions and Risks | We know what is unsettled | Decision table | Rodina | 47 |
| 32 | Conclusion and Next Steps | Patient control first | Summary and next steps | Hani | 30 |
| 33 | Questions? | Discussion | — | Hani | 9 |

---

## 5. Slide text

The exact slide text is in the deck: [`presentation/Marjea-Presentation.pptx`](presentation/Marjea-Presentation.pptx), with a [PDF copy](presentation/Marjea-Presentation.pdf). It is not repeated here, so the two cannot drift apart.

---

## 6. Speaker notes and handoffs

English reference for what each slide should convey. The team speaks mainly in Arabic.

**1. Marjea (Hani).** "Good morning. We are presenting Marjea, which means 'reference' in Arabic. It is an AI-powered personal health record and visit preparation platform, supervised by Dr. Farag Mahmoud with Eng. Mohamed Yasser."
*Next:* "Here is how we will take you through it."

**2. Roadmap (Hani).** "We start with the need, then the experience, the AI features and the system behind them. We finish with what is still undecided."
*Next:* "My colleague Mohannad will start with the problem."

**3. The Problem (Mohannad).** "A patient's history is often split across providers and paper. In a short visit it is hard to explain. Handing over a whole file also shares more than needed, with no end date."
*Next:* "So who are we designing for?"

**4. Who It Is For (Mohannad).** "The patient is the only person with an account and decides what is shared. The clinician opens a temporary link and only reads. Arabic comes first and English is fully supported."
*Next:* "This leads to our proposed solution."

**5. Our Proposed Solution (Mohannad).** "The patient records and organizes information, prepares a summary, approves it and shares it by QR code. Marjea organizes information. It is not a doctor."
*Next:* "My colleague Hani will set our boundaries."

**6. Stage and Scope (Hani).** "Today we present the plan and design. In scope are the health record, documents, the visit summary, temporary sharing and AI support. We deliberately exclude diagnosis and treatment advice, clinic portals and clinician accounts. All sample data is synthetic, and we claim no regulatory compliance."
*Next:* "This diagram shows who does what."

**7. Actors and Use Cases (Hani).** "The patient drives almost every use case, including asking the chatbot a question or asking it to do a task in the site. The clinician has two: read the summary and open a permitted document. The AI services take part only with patient consent."
*Next:* "My colleague Marwan will take us through the experience."

**8. Experience (Marwan).** "Here is what the patient and the clinician will see."

**9. Planned Screens (Marwan).** "We grouped the screens by what the user is trying to do: understand, capture, prepare, share and get support."
*Next:* "Here is how a user moves between them."

**10. Main Journey (Marwan).** "These nine screens follow the main journey. The patient signs in, records a symptom, sees it on the timeline, prepares a visit, approves the summary and creates a QR code. The clinician reads it, and the patient can revoke it or let it expire."
*Next:* "Here are the screens closer."

**11. Home (Marwan).** "Home puts the next visit first, with the common tasks below it."
*Next:* "My colleague Abdelrahman will continue with preparing the summary."

**12. Visit Summary (Abdelrahman).** "The summary is built from the record. The patient edits it, and approves it before sharing."
*Next:* "Next, sharing it."

**13. Share with a Doctor (Abdelrahman).** "The code shows when it ends, it is displayed only once, and the patient can revoke it."
*Next:* "Next, what the clinician sees."

**14. Clinician View (Abdelrahman).** "The clinician needs no account and only reads. Allergies appear first."
*Next:* "Here are more screens."

**15. More Screens: Capture (Abdelrahman).** "These screens capture information: recording a symptom, and keeping documents in one list."
*Next:* "Next, the timeline and the public page."

**16. More Screens: Explore (Abdelrahman).** "The timeline puts events in date order, shown in the dark theme. The public page explains the idea to a new visitor."
*Next:* "These must work on every screen size."

**17. Responsive Design (Abdelrahman).** "On a phone we use one column and a bottom tab bar. On a tablet, a navigation drawer. On a desktop, an icon rail or a full sidebar. Arabic is right to left and English left to right."
*Next:* "My colleague Mustafa will cover the visual direction."

**18. Visual Direction: Calm Clinical Teal (Mustafa).** "Teal marks actions and selection. We have light and dark themes, and one main action per page."
*Next:* "Appearance is only part of usability."

**19. Usability and Accessibility (Mustafa).** "We plan short calm language, large touch targets, keyboard use and clear error messages. Color never carries meaning alone. We also plan a usability test with five participants."
*Next:* "Now the AI features."

**20. AI Features (Mustafa).** "AI is a core part of Marjea, and it is not yet in operation. It has two features: reading medical documents with OCR, and a RAG chatbot."

**21. Medical Documents: OCR and Extraction (Mustafa).** "OCR turns a scan or photo into text, then extracts possible medicines or test results from lab results, reports and prescriptions. Every result stays a suggestion until the patient confirms it. The reading code is written but has not been run against a live provider."
*Next:* "Here is the whole path on one page."

**22. Document Flowchart (Mustafa).** "The file is checked and saved in the vault. If the patient asks for analysis and gives consent, it is sent to the AI provider. If that fails, the original is kept. Otherwise the patient confirms or dismisses each suggestion, and only confirmed ones reach the timeline."
*Next:* "My colleague Rodina will explain the chatbot."

**23. Chatbot: Trusted Answers with RAG (Rodina).** "RAG means retrieval-augmented generation. This part is planned. The chatbot first retrieves passages from a clinically reviewed medical library, and from the patient's record when needed. Then it drafts an answer from them and shows the sources. If there is no evidence, it says so. It gives no diagnosis or dose advice. The example on screen is fictional."
*Next:* "The second goal is doing tasks in the site."

**24. Chatbot Actions on the Site (Proposed) (Rodina).** "The patient attaches a photo of a lab result and types or says: add it to my documents. With consent, OCR reads the file, the chatbot prepares the addition, and nothing is saved until the patient confirms. Sharing and deleting never run without that confirmation. This is a proposed capability."
*Next:* "My colleague Mahmoud will explain the system behind this."

**25. System Design (Mahmoud).** "Now the technical plan."

**26. Backend and Planned Stack (Mahmoud).** "The server is where the rules live: ownership checks and consent. We use React, Vite and TypeScript for the web, Node.js and Express for the server, and PostgreSQL with protected file storage."
*Next:* "Here is who the system talks to."

**27. Context Diagram (Mahmoud).** "Marjea deals with four outside parties: the patient, the clinician who opens a temporary link, the AI services, which receive data only with consent, and the email service for verification and password reset."
*Next:* "Next, the data."

**28. Data Model (Mahmoud).** "The center of the model is the patient profile. A suggestion from a document is stored apart from confirmed entries. A share keeps a copy of what was approved, so later edits do not change it."
*Next:* "This is the full diagram."

**29. Entity Relationship Diagram (Mahmoud).** "The full model has fourteen tables: accounts, the health record, documents and their suggestions, and visit preparation with sharing and access history."
*Next:* "The API works with this data by task."

**30. The Role of the API (Mahmoud).** "We group the API by task: account, health record, documents, visit summary, sharing and the assistant. Every private request is checked for ownership. Public share requests need a valid token and are rate limited."
*Next:* "My colleague Rodina will cover what is still open."

**31. Open Decisions and Risks (Rodina).** "These decisions affect safety and privacy, so we would value your advice, especially on which medical sources to trust, which actions the chatbot may perform, and how to measure accuracy."
*Next:* "My colleague Hani will conclude."

**32. Conclusion and Next Steps (Hani).** "Our proposal keeps control with the patient: record, review, approve and share for a limited time. Next, we will settle the open decisions, test the designs with users, evaluate the AI on synthetic data and agree success targets."
*Next:* "We welcome your questions."

**33. Questions? (Hani).** "Thank you. We are happy to take your questions."

---

## 7. Diagrams in the deck

The deck uses four diagram types.

| Diagram | Slide | Source (`docs/diagrams/source/`) | On the slide |
|---|---|---|---|
| Use case | 7 | `use-case-diagram.drawio` | Simplified and redrawn for projection |
| Flowchart (document upload and review) | 22 | `flowchart.mmd` | Redrawn to fit one page, same steps and connections |
| Context | 27 | `context-diagram.drawio` | Larger type for projection |
| ERD, simplified | 28 | `erd-diagram.drawio` | Main entities only |
| ERD | 29 | `erd-diagram.drawio` | 14 tables, data types hidden |

The sharing sequence and the other diagrams are not in the deck; they stay in `docs/diagrams/` for reference.

### Appendix: proposed draft for team review

**Chatbot retrieval flow** [Proposal]. Assumes the patient has consented. The retrieval method is open (D1).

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

---

## 8. Visual design of the deck

| Element | Value |
|---|---|
| Content slides | Warm ivory background `#F3EEE3`, text `#15292F` |
| Accents | Teal `#0F7268`, petrol `#0E3B3C`, copper `#B4641C` |
| Panels | White, mint `#DCEDE7`, sand `#E6DCC8`, amber `#FBEBD2` |
| Type | Segoe UI Semibold headings, Segoe UI body |
| Layout | One idea per slide, same grid throughout |

Slide 18 describes the identity of the product (Calm Clinical Teal), which is separate from the theme of the deck. The screens shown are proposed designs with synthetic data.

---

## 9. Likely professor questions and suggested answers

| # | Question | Suggested answer | Confirm? | Answers |
|---|---|---|---|---|
| 1 | Have you started building? | "[Say the true status.] Our repository documents an implemented prototype with AI features not yet run against a live provider. This talk focuses on the design." | **Yes, essential** | Hani |
| 2 | How is this different from a clinic record system? | The patient owns the record and shares chosen content for a limited time, with any provider. | No | Hani |
| 3 | Does it diagnose? | No. Diagnosis, treatment advice and dose changes are non-goals. | No | Hani |
| 4 | What if document reading is wrong? | It remains an unconfirmed suggestion with page and passage until the patient confirms it. A patient could still confirm a mistake. | No | Mustafa |
| 5 | Is your chatbot really RAG? | That is the plan: retrieve passages from a reviewed medical library and the patient's record, then answer from them with citations. The retrieval method is still to be decided. | Yes (D1) | Rodina |
| 6 | Can it invent information? | A model can. Unknown citations are removed and uncited answers become "not recorded", but a cited sentence can still be wrong. | No | Rodina |
| 7 | What data goes to the AI provider? | Only after consent. The assistant gets a minimized text list without name, ID or contact details, though free text could contain identifiers. Document reading sends the confirmed file itself. | No | Mustafa |
| 8 | Is it secure? | The design uses ownership checks, hashed temporary share tokens, expiry, revocation and rate limits. Encryption at rest and a production review remain open. | Yes (D6) | Mahmoud |
| 9 | Does it comply with health regulations? | We make no compliance claim. Only synthetic data is allowed. | No | Mahmoud |
| 10 | What if someone gets the QR code? | Anyone holding a valid link can read that share. Expiry, revocation, limited content and access history reduce the exposure. | No | Mahmoud |
| 11 | Why web rather than native apps? | One responsive, installable web app serves phone and desktop, and the clinician needs no installation. | Yes, as your reasoning | Mahmoud |
| 12 | Why PostgreSQL? | The data is strongly related: owners, sources, shares and events. | Yes, as your reasoning | Mahmoud |
| 13 | How will you evaluate it? | Proposed measures: task success and time in five journeys, share of answers with a valid source, and zero unsafe replies on a prepared safety set. | Yes (D5) | Rodina |
| 14 | How will you handle Arabic? | Arabic right-to-left is the primary design and English an equal. AI quality in Arabic still has to be evaluated. | No | Mustafa |
| 15 | What if the AI is unavailable? | The record, documents, summary and sharing are designed to work without it. | No | Marwan |
| 16 | Which medical sources, and who approves them? | Still to be chosen. Our rule: only sources a named clinical reviewer has approved. | Yes (D13) | Rodina |
| 17 | How will you measure OCR and answer accuracy? | Proposed: field-level accuracy on synthetic Arabic and English documents, and the share of answers fully supported by their cited passages. | Yes (D5) | Rodina |
| 18 | Can the chatbot delete or share by mistake? | It only prepares the action. Saving, sharing and deleting need the patient's confirmation. | Yes (D14) | Rodina |

---
## 10. Final review checklist

- [ ] Team agrees on the honest answer to question 1, and the professor knows the scope of this talk
- [ ] Course, date and time limit confirmed
- [ ] Decisions D1–D5 settled or shown as open
- [ ] Chatbot retrieval draft (section 7) approved by the team
- [ ] Screens in the deck checked, with no real personal data
- [ ] No demo passwords, API keys or local addresses on any slide
- [ ] No "implemented", "tested" or compliance claims on slides
- [ ] "OCR" and "RAG" explained in plain words
- [ ] Diagrams readable from the back of the room
- [ ] Full rehearsal timed; each member can answer questions on their section
- [ ] PDF copy at hand in case of projector problems
