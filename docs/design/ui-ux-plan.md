# Naseej | نسيج: proposed UI/UX plan and interactive design prototype

**Status of this document:** planning and design proposal for a development phase. Every screen, flow, token and interaction below is **proposed design work**, drafted in Figma for the team to review, correct and approve. The prototype is a visual simulation for review and usability feedback. It connects to no database and sends nothing.

**Date:** 3 December 2026. **Updated:** 11 December 2026, to match the application as it is now on the project machine (migrations 001 to 012, the frontend redesign pass, two-step sign-up with Google sign-in, the always-on assistant, the capsule top bar, Inter for Latin text and the new logo mark).

**What changed since 3 December, and where this document was updated**

| Change in the application | Updated in |
|---|---|
| The assistant is always on for every patient; there is no switch and no off state. Settings only shows its status | 3.1, A3, J6, 4.2, A14, A20, Settings tab |
| Registration is a two-step form (basics, then emergency contact and optional health data); stronger password rule; Google sign-in and a completion screen, shown only when the server has Google configured | 3.1, P3, P4, P4a |
| Home was redesigned: one next step, status tiles, blood-pressure card, common tasks, medicines, profile card, results and a month calendar | 4.2, A1 |
| A floating assistant panel opens from any screen and from the Home capability chips | 4.2, A14 |
| Replies can be read aloud | A14 |
| Top bar controls (language, theme, account, bell) share one capsule shape | 4.2, components |
| English and other Latin text use Inter (self-hosted); Arabic is unchanged; new vector logo mark | Typography, Imagery |
| Document type is suggested by a local classifier; visit-summary and assistant answers can draw on a medical knowledge library | A9, A14 |

**Labels used throughout**

| Label | Meaning |
|---|---|
| **[Fact]** | Stated in a project reference |
| **[Rec]** | My recommendation; you decide |
| **[Assumption]** | Provisional, needed to demonstrate a flow; confirm with the team |
| **[Proposed value]** | A token or size I suggest where the references give none or conflict |

---

## 1. Project understanding

**Purpose [Fact].** Naseej is a patient-owned health history and visit-preparation product. It is meant to help a patient organise their medical journey, explain symptoms clearly in a consultation, and share selected information with any doctor, clinic or hospital through a temporary link. It is not a doctor: no diagnosis, treatment recommendation, dose change or autonomous clinical decision.

**Tagline [Fact]:** «تاريخك الطبي كله في نسيج واحد»

**Problem [Fact].** Clinic systems keep a patient's information inside one provider. History, medicines, allergies and papers are scattered and hard to explain in a short consultation. Handing over a paper file gives away everything, with no end date.

**Core loop [Fact]:** record → organise (timeline) → prepare (summary, assistant) → review and approve → share by temporary QR → clinician reads, read-only.

### Users

| User | Account | Context | Needs |
|---|---|---|---|
| **Patient** (primary) | Yes, the only signed-in role | At home, mostly on a phone; varying digital and health literacy | Keep history, symptoms, medicines and documents; find things; prepare for a visit; decide exactly what is shared |
| **Clinician** | No | Glances at a phone during a consultation | Open the patient's link and quickly read a short, sourced summary |

### Main use cases [Fact]

1. Record a symptom (form, dictation, or the assistant's one-question-at-a-time capture).
2. Add a document (PDF or photo), optionally with machine-read suggestions the patient confirms or dismisses.
3. Prepare a visit summary, edit it, preview it and approve it.
4. Share by QR with a chosen duration and identity setting; revoke; see access history.
5. Ask the AI assistant about one's own record, with sources or "not recorded".

### Design principles [Fact] and what they mean for your screens

| Principle | What you must show in the design |
|---|---|
| The patient decides | A visible review or confirm step before anything is saved or shared |
| Suggestions are not facts | Unconfirmed machine readings are dashed, labelled and kept apart |
| Traceability by default | Every record item shows its source and date |
| Honest states | "Not recorded" never looks like "absent"; a feature that is off says so |
| Not a doctor | No interpretation of measurements, no advice, no risk scores |
| Bilingual equity | Arabic right-to-left is the native experience; English is a full equal |

---

## 2. Sources reviewed

| Source | How I used it |
|---|---|
| `PRODUCT.md` | Product, users, principles, constraints, brand |
| `DESIGN.md` | Visual direction, tokens, type, layout, components, accessibility |
| `docs/product/Marjea-PRD.md` (version 2.2) | Journeys, requirements, safety rules, non-goals |
| `docs/design/Marjea-Plan-and-Screens.pdf` (dated 1 Dec 2026) | Text only: plan pages, token and type pages, screen titles and captions, open decisions. I did not view its pictures |
| `docs/design/README.md`, `docs/README.md`, `docs/academic/deliverables.md` | Index of design material |
| `docs/features/patient-record.md`, `accounts.md`, `notifications.md`, `translation.md`, `bilingual-search.md`, `pwa.md` | Behaviour and state rules |
| `docs/guides/user-guide.md`, `docs/reference/accessibility-scan.md` | Terminology and known accessibility gaps |
| Theme token file, navigation definition and settings tab list | Exact colour values, navigation order, settings tabs |
| Arabic reference screen images (24) | Visual reference for the desktop mockups |

**Not reviewed:** the Penpot file, the requirements PDF, the graduation book, the diagrams, and the English screen images.

**Reference material.** The screen images are the visual reference for the Figma frames, which are redrawn as editable layers. This document is the design plan for the next phase.

**Design files.** Two Figma files, for web with tablet and for mobile, were drafted through the Figma connection at the project owner's request. Section 13.0 links them and lists what they hold and its limits.

---

## 3. Documented facts, assumptions, and open questions

### 3.1 Facts that constrain the design

- The patient is the only signed-in user. The clinician has no account and sees only what was approved. [Fact]
- No clinic, hospital, doctor or admin workspaces. No clinician accounts. [Fact]
- Not offered (future): email or push reminders, server transcription, FHIR import/export, account-deletion path. Sign-in with Google is offered when the server has it configured; the button is absent otherwise. [Fact]
- The assistant is always on for every patient: there is no switch to turn it on or off. It needs an AI provider on the server; when none is connected it says so and everything else keeps working. It has no write ability and gives fixed answers for emergency wording and advice requests. Each AI task still runs only after the patient allows it, and its result is applied only if the patient accepts it. [Fact]
- Uploads: PDF, PNG or JPEG up to 4 MB. [Fact]
- QR share: needs an approved summary and explicit confirmation; patient picks documents, identity on/off, duration (1 hour up to a configured maximum; the user guide says 7 days by default); the code is shown once; revoke is instant. [Fact]
- Passwords: at least 8 characters with a letter, a number and a symbol (! @ # $ * - _). Confirmation link: 24 hours, single use. Reset link: 1 hour, single use, signs out other devices. Answers never reveal whether an account exists. [Fact]
- A name is kept in Arabic and Latin letters and can be changed once every 30 days. [Fact]
- Registration collects, in two steps: first name, family name, phone and date of birth; then an emergency contact (name and phone), blood group, height and weight, which are optional. The same intake form completes a profile after Google sign-in. [Fact]
- Only synthetic data. No regulatory compliance claim. Safety wording has not been clinically reviewed. [Fact]
- Light and dark themes: one saved preference; until chosen, the device preference applies; switch in the top bar and public site bar, and in Settings; a QR link opens the clinician page in the patient's theme; the theme file keeps the printed sheet and the QR code paper white in both. [Fact] **So theme switching is a documented feature and belongs in the prototype.**

### 3.2 Contradictions in the references, with recommendations

| # | Conflict | [Rec] |
|---|---|---|
| 1 | Control height 44px (DESIGN §5) vs 48px (§7c) | 48px, 40px compact. §7c and the plan PDF agree |
| 2 | Input radius 18px vs 14px | 14px (§7c, plan PDF) |
| 3 | Fields with no border at rest (§5) vs a visible edge of at least 3:1 (§7c) | Visible 1px edge; better for accessibility |
| 4 | Card radius 24px (§5, §7c, plan PDF) vs a 20px card token in the newer "premium" layer | 24px for cards and dialogs, 28px for the hero. Confirm |
| 5 | Sidebar: floating glass with gradient pill (§6) vs plain surface with start marker (§7c) | §6 and the premium paragraph, which DESIGN.md says wins on disagreement. Keep the start marker as a non-colour cue |
| 6 | §10 forbids gradients and decorative shadows in the workspace; the premium layer adds glass, glow and a hero gradient | Premium paragraph wins, but limit them: one hero, glass on chrome, glow on primary and needs-review only |
| 7 | "No side sheets" and "side-sheet forms keep actions in a sticky footer" in the same section | Desktop: **Record a symptom** is a side panel; other forms and confirmations are centred modals. Phone: full-height sheet |
| 8 | Symptom severity: 1–10 (PRD FR-02) vs mild/moderate/severe (user guide) | Three labelled segments. **Team must confirm** |
| 9 | Timeline is "read-only" (DESIGN §7d) but the user guide says entries can be edited or deleted there | Timeline read-only; edit and delete live on Symptoms and Health profile |
| 10 | "Today" (user guide, phone tab) vs "Home" (sidebar) | One name: **Home** |
| 11 | Phone tab bar has Symptoms; sidebar has Timeline | The phone tab bar shows **Timeline**, matching the sidebar; symptoms are recorded from Home and Timeline [Assumption] |
| 12 | Body 15px vs 16px field text | 15px body, 16px in fields |
| 13 | Secondary text colour differs between DESIGN.md and the theme file | Use `#56666f` (theme file; DESIGN.md says it is the source of truth) |
| 14 | PRD mentions timeline "center" filters and "clinician-approved records", and the user guide a "From my clinicians" tab, although clinicians have no account | The tab «من أطبائي» is drawn on A2 as in the reference screen; no centre filter. Define what fills the tab or remove it (question Q4) |

Also seen in a reference image: the English sidebar label "Sharing & access history" is cut off. The English frames use the product's full label, which fits the 1440 sidebar as drawn. [Rec] If it is cut off when built, use **Sharing** in navigation and keep "access history" as a page heading.

### 3.3 Assumptions

| ID | Assumption | Why needed |
|---|---|---|
| A1 | Arabic is the primary build; English counterparts exist for the default desktop and phone frames, linked by the language button | Arabic frames are first-class, not a late mirror |
| A2 | Sample patient is fictional: «محمد المنصور» (demo data), with an example.com address | Realistic content without real data |
| A3 | The assistant appears in two states, **available** (default) and **unavailable** (no AI provider on the server), with scripted sample answers clearly marked "sample answer" | To demonstrate the flow without implying a live model |
| A4 | Phone/tablet boundary at 720px | The references give desktop breakpoints but not this one |
| A5 | "Readings to confirm" is a modal or full screen opened from a document | To show confirm and dismiss one at a time |

### 3.4 Open questions

| ID | Question | Provisional recommendation |
|---|---|---|
| Q1 | Severity scale (conflict 8)? | Mild / moderate / severe |
| Q2 | Which languages must the reviewed prototype cover? | One full language, key screens in the other |
| Q3 | Who approves the emergency and refusal wording? | Mark it "draft wording, not clinically reviewed" |
| Q4 | What does "From my clinicians" mean without clinician accounts? | Omit until defined |
| Q5 | Maximum share duration to display? | Choices: 1 hour, 24 hours, 3 days, 7 days |
| Q6 | Where do privacy notice and account deletion live? | Future recommendation in Settings; required before real users |
| Q7 | Usability success thresholds? | Agree with the supervisor before testing |
| Q8 | Should the public site honour reduced motion? (documented product decision: it does not) | Yes, honour it; see section 12 |
| Q9 | Arabic copy for new states in this plan | A native speaker on the team writes and reviews it |

---

## 4. Information architecture

### 4.1 Site map (proposed)

```mermaid
flowchart TD
  Public --> Landing --> HowItWorks[How it works]
  Landing --> SignIn[Sign in]
  Landing --> Register[Create account] --> CheckEmail[Check your email] --> SignIn
  SignIn --> Forgot[Forgot password] --> Reset[New password] --> SignIn
  SignIn --> Home
  Home --> Profile[Health profile]
  Home --> Timeline
  Timeline <--> Symptoms
  Home --> Documents --> Readings[Readings to confirm]
  Home --> Visits --> Editor[Summary editor] --> Approve[Preview and approve]
  Home --> Assistant
  Home --> Sharing --> QR[QR code]
  Sharing --> History[Access history]
  Home --> Notifications
  Home --> Settings
  QR -. scanned by clinician .-> Shared[Shared summary]
  Shared -. or .-> Dead[Link unavailable]
```

### 4.2 Navigation and content hierarchy

| Level | Items |
|---|---|
| Primary (patient) | Home · Health profile · Timeline · Documents · Visits & preparation · Assistant · Sharing |
| Account group, pinned at the foot | Notifications (unread badge) · Settings · Sign out |
| Global top bar | Navigation toggle · page name · record search · notifications · language · theme · account. Language, theme and account are capsules with the same shape and fill as the Sign in button; the bell takes that shape too |
| Secondary | Profile tabs: Conditions, Medicines, Allergies, Procedures, Measurements, Visits. Assistant tabs: Ask, Record a symptom, Search. Settings tabs: Profile, Contact, Privacy & assistant (status only, no switch), Security, Preferences |
| Public | Brand · How it works · Install (when available) · theme · language · Sign in / Create account. No hamburger [Fact] |
| Clinician | No navigation. One scrolling page, with language, theme [Assumption] and print |

**Content priority on Home (redesigned):** greeting and date → one next step (next visit to prepare for, a result to review, a medicine running out, a draft summary to finish, or "Nothing is waiting for you") with "Also waiting" beneath it → four status tiles (next visit, medicines, readings to review, documents) → blood-pressure card → common tasks (record a symptom, add a document, ask the assistant, prepare a visit) → medicines and profile cards → recent results → month calendar. A strip of assistant suggestions opens the floating assistant panel with a ready question.

**Floating assistant.** A launcher on every signed-in screen opens a side panel over the same engine and the same safety path as the Assistant page, with three quick questions (last test, medicines, prepare for a visit) and the symptom form inside the panel.

### 4.3 How users move

- Home is the hub: every journey starts there in one tap.
- Search is available from every patient screen and opens the matching record.
- Each journey ends by pointing to its natural next step: saved symptom → timeline; approved summary → "Share with a doctor"; created share → QR; revoked share → sharing list.
- Notifications use typed destinations. In this product the one you can safely mock is "Your password was changed" → Settings, Security. [Fact] Do not mock visit reminders.

### 4.4 Navigation by device

| Width | Patient navigation |
|---|---|
| Phone (below 720) [Proposed value] | Bottom tab bar: Home, Timeline, Documents, Assistant, More. **More** opens the drawer with the full list. Search on its own row |
| Tablet (720–1023) | Drawer opened from the top bar [Fact: drawer below 1024]. No tab bar |
| Small desktop (1024–1279) | 84px icon rail that opens over the page on hover or focus [Fact] |
| Desktop (1280 and up) | 248px sidebar with a collapse toggle and lock [Fact] |

The sidebar sits on the reading-start side: right in Arabic, left in English. [Fact]

### 4.5 Phone and installed app (PWA) rules

The phone layout may differ from the wide one in layout and interaction, never in meaning.

| May differ on the phone | Must stay the same everywhere |
|---|---|
| Navigation: tab bar, with the rest under **More** | Identity, colours, fonts, Light and Dark |
| One column; tables become cards | Section names and terms, in Arabic and English |
| Dialogs become bottom sheets or full-height sheets | Functions and data: whatever the wide screen does has a path on the phone |
| Touch targets at least 44px; nothing depends on hover | Safety and emergency messages, sharing and privacy rules |
| Camera for documents, safe areas, a visible Back button (an installed window may have no browser bar) | |
| Installed-app states: install suggestion, no connection, new version | |

---

## 5. Primary user journeys

### J0. Entry and account

1. Visitor lands on **Landing** → chooses Create account or Sign in.
2. Create account: email, name, password → **Check your email**. The message is the same whether or not the address already exists.
3. Confirmation link → verified result → Sign in → Home.

Alternates: password too weak (inline rule); expired or used link → "Send it again"; sign-in before confirming → offer resend; forgot password → neutral confirmation → reset (1 hour) → "other devices signed out"; email not configured → the screen says so and claims nothing was sent; wrong password → error above the form, email kept.

### J1. Record a symptom

1. Home → **Record a symptom**.
2. Enter description, start date, duration, frequency, severity, better/worse, notes, related documents.
3. Optional: dictate → text lands in an editable field → **check numbers, names and dates**.
4. Review → **Save**.
5. Success toast → entry appears in Symptoms and Timeline as "Reported by you".
6. Later: edit, or delete → toast with **Undo**.

Alternates: empty description or future start date → inline error; emergency wording → fixed emergency message [Fact]; microphone unsupported or denied → typing remains; cancel with unsaved text → confirm discard [Rec]; save fails → text kept, Retry.

```mermaid
flowchart LR
  H[Home] --> F[Symptom form]
  F -->|dictate| C[Check step] --> F
  F -->|invalid| E[Inline errors] --> F
  F -->|emergency wording| M[Fixed emergency message] --> F
  F --> R[Review] -->|save| S[Saved toast] --> T[Symptoms or Timeline]
  R -->|back| F
  T -->|delete| U[Undo toast]
```

### J2. Add a document and confirm readings

1. Documents → **Add document**.
2. Choose a file or take a photo; set title, type, date, provider → Save.
3. Uploading → Processing → the document appears; the original is always viewable.
4. When AI reading is connected: **Allow reading this file** (per file).
5. Review each suggestion with page and quoted passage → **I confirm this is correct** or **Dismiss**.
6. Confirmed items join the health profile with source "document".

Alternates: wrong type or over 4 MB → inline error naming the limit; upload failed → Retry; AI off → "Reading is not connected" and the document is still saved; no suggestions found → "Nothing to confirm", never "nothing wrong"; delete → moves to **Deleted**, restorable.

### J3. Prepare for a visit

1. Home or Visits → **Prepare for a visit** (or select events on the Timeline, then open the sticky tray).
2. Choose a date or "no date"; write the reason.
3. Draft summary is assembled from the record; each item shows its source.
4. Add questions, choose documents, remove items or sections. Items taken from the record can be removed but not rewritten. [Fact]
5. **Preview** what the doctor will see → **Approve** → confirmation dialog.
6. Status changes from Draft to Approved → "Share with a doctor".

Alternates: empty record → the summary shows "not recorded" sections; editing an approved summary returns it to Draft [Fact] (warn first); cancel keeps the draft; delete draft → confirm.

### J4. Share by QR and revoke

1. Sharing → **Share with a doctor** (needs an approved summary).
2. Pick summary, documents, show name on/off, duration.
3. A "what will be shared" panel lists items, documents, identity, end time and how to revoke.
4. Confirm dialog repeats it → **Create code**.
5. QR shown **once**, with end time, copy link, print, revoke.
6. Sharing list shows Active → access history → **Revoke** → confirm → Revoked.

Alternates: no approved summary → empty state linking to Visits; cancel before confirm → nothing created; closed the QR → it cannot be shown again; revoke and create a new one; expiry → status Expired.

```mermaid
stateDiagram-v2
  [*] --> Draft: choose content
  Draft --> [*]: cancel
  Draft --> Active: confirm
  Active --> Revoked: patient revokes
  Active --> Expired: time ends
  Revoked --> [*]
  Expired --> [*]
```

### J5. Clinician reads

1. Scan QR → loading → **Shared summary** (read-only).
2. Read: end time, allergies first, reason, symptoms, medicines, other approved sections with sources.
3. Open a granted document; show original wording if translated; print or save as PDF.

Alternates: invalid, expired, revoked, offline (Retry), too many attempts. None of these shows any patient data.

### J6. Ask the assistant

1. Assistant (page or the floating panel) → if the server has no AI provider: a notice saying so and what still works. There is no switch to turn it on.
2. Ask a question → loading → answer with source chips, or **Not recorded**.
3. Tap a source → opens the record item. A reply can be read aloud.
4. Ask to record a symptom → one question at a time → dashed **draft card** → Review → Save.

Alternates: advice or dose request → fixed refusal; emergency phrase → fixed emergency message (bordered, tinted, prefixed "!"); timeout or hourly limit → error with Retry; navigation request → "Open Documents?" and the patient confirms.

### Which flows go in the prototype

| Flow | Include | Reason |
|---|---|---|
| J1, J3, J4, J5 | First prototype | The core loop; where trust and control are proven |
| J2 | First prototype | Shows "suggestions are not facts" |
| J6 off state, one answer, one refusal | First prototype | Safety behaviour reviewers will ask about |
| J0 sign in | First prototype (entry); the rest second pass | Familiar pattern, lower risk |
| Theme switch | Two theme pages, separate starting points; the in-file button is not clickable (11.4) | Documented feature, and your two-theme requirement |

---

## 6. Screen inventory

**Priority:** **R** required for first prototype · **O** useful, second pass · **F** future recommendation (not mocked now).
Every R and O screen is designed in **both** Light and Dark.

### Public and account

| ID | Screen | User and moment | Content and hierarchy | Primary / secondary | States | Pri |
|---|---|---|---|---|---|---|
| P1 | Landing | Visitor, first contact | Brand, one-sentence value, record illustration, five-step journey | Create account / Sign in | Install button only when available | O |
| P2 | How it works | Visitor | Five steps, each saying who decides | Create account / Back | — | O |
| P3 | Sign in | Returning patient | Email, password, keep me signed in, forgot link | Sign in / Create account | Default, loading, wrong credentials, email not confirmed | R |
| P4 | Create account, step 1 | New patient | First and family name, phone, email, password with confirmation and its rule, date of birth, "step 1 of 2"; a "Sign up with Google" button below when configured | Continue / Sign in | Field errors, loading, email not configured | O |
| P4a | Create account, step 2; Google completion | New patient | Emergency contact (name, phone), blood group, height, weight; the same form completes a Google profile | Create account / Back | Field errors (a server error on a step-1 field returns to step 1), loading | O |
| P5 | Check email / verify result | After sign-up or link | Neutral message, link lifetime | Sign in / Send again | Sent, verified, link expired or used | O |
| P6 | Forgot password | Locked-out patient | Email | Send link / Back | Neutral confirmation, rate limited, email not configured | O |
| P7 | New password | From reset link | New password and rule | Save / — | Success (other devices signed out), expired link | O |

### Patient

| ID | Screen | Moment | Content and hierarchy | Primary / secondary | States | Pri |
|---|---|---|---|---|---|---|
| A1 | Home | After sign-in | See 4.2 | Prepare for this visit / four quick actions | Loading skeleton, first-use empty, no next visit, error with Retry | R |
| A2 | Health profile | Reviewing history | Category tabs, search, rows with source, date, review state | Add / Edit, Delete | Empty per tab ("not recorded"), loading, error, no search results | R |
| A3 | Entry form (modal) | Adding or editing | Fields by category | Save / Cancel | Validation, saving, saved, deleted + Undo | O |
| A4 | Symptoms | Home, Timeline | Filters on demand, symptom rows | Record a symptom / Edit, Delete | Empty, loading, undo toast | R |
| A5 | Record a symptom (desktop side panel, phone sheet) | Capture | Description with microphone, severity segments, date, duration, frequency, factors, notes | Review / Cancel | Dictating, check step, errors, emergency message, save failed | R |
| A6 | Timeline | Understanding history | Month groups, event cards with origin glyph and word, flags, source disclosure; details panel from 1200 | Prepare for a visit / Filter | Empty, loading, load more, selection tray, unconfirmed reading (dashed) | R |
| A7 | Documents | Vault | Search, filters, rows with type, date, provider, status; Deleted view | Add document / Open, Delete, Restore | Empty, no results, processing, failed + Retry | R |
| A8 | Add document (modal) | Uploading | File or camera, title, type, date, provider | Save / Cancel | Uploading, too large, wrong type, failed | R |
| A9 | Suggestions from a document (modal) | After upload | Warning that machine reading can be wrong; dashed cards with value, page and quoted passage | Add to my record / Dismiss | Reading off, reading, none found, all handled | R |
| A10 | Visits & preparation | Planning | Upcoming visits, summaries marked Draft or Approved | Prepare for a visit / Open, Delete | Empty, loading | R |
| A11 | New preparation (modal) | Start | Date or none, reason | Create draft / Cancel | Validation, creating | R |
| A12 | Summary editor | Editing | Approval notice, reason, overview, sections with source, documents | Share with a doctor, Preview, Save, Approve / Start again | Draft, approved (editing returns it to draft), saving, empty section | R |
| A13 | Preview and approve | Before approval | Paper-style view exactly as the clinician reads | Approve / Back to edit | Confirm dialog, approved, error | R |
| A14 | Assistant | Questions and capture | Tabs Ask, Record, Search; grounding notice; thread; sources aside | Send | Unavailable (no AI provider, drawn), thinking, answer with read-aloud, not recorded, refusal, emergency, draft card, error | R |
| A15 | Sharing | Control centre | Active and ended links, times opened | Share with a doctor / Revoke, History | Empty, no approved summary, revoked, expired | R |
| A16 | Create share (large modal) | Choosing | Numbered steps: summary, documents, duration select, identity checkbox, link name | Create QR / Cancel | Validation, confirm dialog, creating, failed | R |
| A17 | QR code (modal) | Just created | QR on white, end time, shown-once warning, link field | Done / Copy, Print, Revoke now | Copied, revoke confirm | R |
| A18 | Access history (modal) | Checking | Event, time, device class; no addresses or content | Close | Not opened yet, denied attempt | R |
| A19 | Notifications | From bell | All, unread, archived; filter, search | Open / Mark all read, Archive | Empty, unread | O |
| A20 | Settings | Account | Five tabs; names in two scripts; theme and language in Preferences | Save / Cancel | Saved, error, name change locked, assistant status (no switch) | R (Preferences, Privacy), O (rest) |
| A21 | Search results (overlay) | Any screen | Results grouped by type, match highlighted, original text | Open result / Clear | Typing, loading, none, error | O |
| A22 | More drawer | Phone and tablet | Full navigation, account group | Navigate / Close | Unread badge | R |

### Clinician

| ID | Screen | Moment | Content | Actions | States | Pri |
|---|---|---|---|---|---|---|
| C1 | Shared summary | After scan | End time, allergies block first, reason, symptoms, medicines, sections with source, documents if granted | Print / Open document, Show original | Loading, translated label, identity hidden | R |
| C2 | Link unavailable | Bad or dead link | Icon, one plain sentence, no data | Retry (offline only) | Invalid, expired, revoked, offline, too many attempts | R |
| C3 | Print sheet | Printing | White paper version of C1 | — | Paper white in both themes | O |

### Future recommendations (listed, not designed now)

Privacy notice and account deletion (needed before real users); reminders; FHIR import/export; server transcription. Clinician accounts and clinic portals are **non-goals**, so do not design them.

---

## 7. Wireframe specifications and manual tool steps

### 7.1 Setup in Figma

1. Create a design file named `Naseej – UX proposal (next phase)`.
2. Add the pages in section 13.1.
3. On `02 Wireframes`, create a cover note: "Proposed design."
4. Create frames with the Frame tool (F):

| Frame | Size [Proposed value] | Grid (Layout guide) |
|---|---|---|
| Phone | 390 × 844 | 4 columns, margin 16, gutter 12 |
| Phone check | 375 × 812 | Same; overflow check, no frame drawn for the new phone layout |
| Tablet | 834 × 1194 | 8 columns, margin 24, gutter 16 |
| Desktop | 1440 × 900 (extend height for scrolling pages) | 12 columns, margin 24, gutter 20, content max 1320 |

5. Add auto layout (Shift+A) to every frame section. Vertical spacing: 28 between sections, 12 between items.
6. Use only greys, one dark grey for primary buttons, a system-like font, and boxes. No colour yet.
7. Make five quick components first: `wf/Button`, `wf/Field`, `wf/Row`, `wf/TopBar`, `wf/TabBar`.

### 7.2 Shared layout patterns

| Pattern | Structure (top to bottom) | Used by |
|---|---|---|
| **Shell** | Phone: top bar 64, search row, content, tab bar 64. Desktop: sidebar 248 on the reading-start side, top bar 64, content | A1–A20 |
| **List page** | Page head (title + one primary action) → tabs or filter button → active filter chips → rows | A2, A4, A7, A10, A15, A19 |
| **Form modal** | Fixed header (title, close) → scrolling fields → fixed footer (cancel, primary). Width 560, or 760 for sharing; bottom or full-height sheet on phones (4.5) | A3, A5, A8, A11, A16 |
| **Confirm dialog** | Title as a question → consequence → cancel + action | Delete, approve, share, revoke |
| **Public/auth** | Site bar → centred card, max 440 | P3–P7 |
| **Reading page** | Single column, max 720 [Proposed value] | A13, C1–C3 |

### 7.3 Order to wireframe

1. **A1 Home** (proves navigation). 2. **A5 Record a symptom** (proves form and review). 3. **A12 → A13** (editor and preview). 4. **A16 → A17** (trust and consent). 5. **C1, C2** (clinician reading). Test these five groups with two or three people before drawing the rest: A6, A7–A9, A10, A11, A15, A18, A14, P3, A2, A20, A22, then the O screens.

### 7.4 Screen-by-screen wireframes (phone first, then the desktop change)

Widths: "full" means fill container inside 16 margins. Heights: controls 48, compact 40, row minimum 64.

**P1 Landing.** Site bar (brand; theme, language, install icons 44×44; sign-in and create buttons wrap to a second row) → headline (2 lines) → one sentence → primary "Create account", quiet "Sign in" → illustration box 4:3 → five numbered steps. Desktop: text on reading-start 6 columns, illustration 6.

**P2 How it works.** Site bar → title → five stacked cards: step number, action, "who decides" line → closing button. Desktop: two-column timeline.

**P3 Sign in.** Site bar → card: title, email, password with show toggle, "keep me signed in" checkbox, primary full "Sign in", "Forgot password?" link, divider, "Create account". Error banner sits above the fields. Desktop: art panel beside card.

**P4 Create account (two steps, each fits without scrolling).** Step 1: first and family name, phone, email, password and its confirmation with the rule "at least 8 characters, with a letter, a number and a symbol", date of birth → two dots and "step 1 of 2" → "Continue" → the Google sign-up button (only when configured) → "Sign in" link. **P4a** step 2: emergency contact name and phone first, then the optional section (blood group, height, weight) → "Back" keeps every answer → "Create account". "Email is not set up" notice replaces the button area in that state.

**P5 Check email / verify.** Card: icon, title, neutral sentence, "link valid 24 hours", primary "Back to sign in", quiet "Send it again". Variants: verified, expired.

**P6 Forgot password.** Card: email → "Send reset link" → back. Success variant: "If an account exists, a link has been sent. Valid 1 hour."

**P7 New password.** Card: new password, rule → "Save password". Success: "Other devices were signed out."

**A1 Home.** Top bar → search row → "أهلاً محمد" → next-visit hero (date tile 64, title, date and countdown chips, primary "Prepare for this visit") → quick actions as 4 full-width rows (icon 48, title, one line, chevron) → blood-pressure card (value large, unit, date, source) → "Waiting for you" list → recent activity (3 rows + "See all") → tab bar. Desktop: hero full width; quick actions 4 across; below, 8 columns (blood pressure, activity) and 4 columns (waiting for you). First use: hero becomes "No visit planned" with the same four actions.

**A2 Health profile.** Page head + "Add" → horizontally scrolling category tabs → search field → rows: name, detail line, source line or pill, date; overflow button 44×44 for Edit/Delete. Desktop: rows become a table with columns name, detail, date, source, actions. Clinical text is never truncated.

**A3 Entry form.** Modal: category fields, date picker, notes → Cancel / Save.

**A4 Symptoms.** Page head + "Record a symptom" → "Symptoms | Timeline" switch → Filters button with count → chips → rows: description, severity word, start date, "Reported by you", overflow. Empty: icon, "No matching records" and its sentence on what a missing record does not mean (project copy).

**A5 Record a symptom.** Desktop: side panel over the symptoms list. Phone: full-height sheet. Description (3 lines) with a microphone button → severity segments (Mild / Moderate / Severe, equal thirds) → start date → duration → frequency → better and worse factors → notes → footer Cancel / **Review**. Check step: dictated numbers and dates highlighted, "I checked these". Review step: label-value list, Back / **Save**. The emergency notice sits directly above the footer in a bordered box with "!".

**A6 Timeline.** Switch → Filters → month heading → event cards on a vertical thread: 36 dot with glyph, title, kind chips, origin glyph + word, optional flag pill, "Source" disclosure, checkbox in selection mode. Sticky tray at bottom (above tab bar): "3 selected · Prepare for a visit". Desktop 1200+: list 7 columns, sticky detail panel 5.

**A7 Documents.** Page head + "Add document" → search → Filters → rows: type icon, title, provider, date, status pill → "Deleted" link at the end. Desktop: table.

**A8 Add document.** Modal: two large choices "Choose file" and "Take photo" → "PDF, PNG or JPEG, up to 4 MB" → title, type, date, provider → Cancel / Save. Progress bar replaces the footer text during upload.

**A9 Suggestions from a document.** The document type is suggested by a local classifier and the patient can change it. Modal over Documents: title and document name → warning box → one dashed card per suggestion: "machine reading, unconfirmed" pill, kind, page, value, quoted passage, **Add to my record** / Dismiss.

**A10 Visits.** Page head + "Prepare for a visit" → upcoming (date tile, reason) → summaries with Draft or Approved pill.

**A11 New preparation.** Modal: date picker with "No date" option, reason → Cancel / Create draft.

**A12 Summary editor.** Breadcrumb, title, visit date; "Share with a doctor" and "Preview" → approval notice → reason card → overview card → further sections → sticky bar: Save changes, Approve summary, Start again from my record.

**A13 Preview and approve.** White sheet: title, date, allergies block, sections, sources → sticky footer Back to edit / **Approve**.

**A14 Assistant.** Unavailable notice (only when the server has no AI provider) saying what still works → tabs Ask / Record a symptom / Search my record → panel with grounding notice, thread and composer; sources aside on desktop. Each reply has a read-aloud control, and answers can draw on a medical knowledge library with the source named. The same chat opens in the floating panel from any screen.

**A15 Sharing.** Page head + "Share with a doctor" → "Active" rows: summary name, ends at, times opened, History, **Revoke** → "Ended" rows with Revoked or Expired pill.

**A16 Create share.** Large modal: 1 choose summary (radio) → 2 choose documents (checkboxes) → 3 duration (select), "Show my name and date of birth" (checkbox), link name → footer **Create QR** / Cancel → confirm dialog (to be drawn).

**A17 QR.** Modal: QR on a white card beside the scan instruction, end time, shown-once warning, link field, Copy / Print or save PDF / Revoke now / Done. Phone: the same in one column.

**A18 Access history.** Small modal: link name → rows: event, date and time, "Phone / Computer".

**A19 Notifications.** Tabs All / Unread / Archived → type filter, search → rows: glyph + "Unread" word, title, time, action button separate from row body.

**A20 Settings.** Identity header (initials, name, email) → tabs: vertical list from 900 up, scrolling row below. Panels: Profile (names in both scripts, next allowed change date), Contact, Privacy & assistant (assistant status, links to Sharing and the deleted documents, what is stored), Security (change password), Preferences (Theme: Light / Dark; Language). Labels, values and feedback only; no explanatory copy. [Fact]

**A21 Search.** Phone: field under the top bar with grouped results in the page; the tab bar stays. Desktop: dropdown under the top-bar field.

**A22 More drawer.** Panel from the reading-start side, width 300: brand, close, seven items, divider, Notifications, Settings, Sign out.

**C1 Shared summary.** Slim bar: brand, language, theme, print → "Read-only · ends 6 Dec, 14:00" → **allergies block first** → patient line (only if identity on) → reason → symptoms → medicines → other sections, each item with source → documents. Single column at every size.

**C2 Link unavailable.** Centred: icon, title, one sentence, "Ask the patient for a new one"; Retry only when offline.

**C3 Print sheet.** A4 frame 794 × 1123: black text on white, no navigation, no shadows.

### 7.5 How screens connect

`P3 → A1 → A5 → A4 → A6 → (tray) A11 → A12 → A13 → A16 → A17 → A15 → A18`; `A17 -(scan)→ C1`; `A15 revoke → C2`; `A1 → A7 → A8 → A9 → A2`; `A1 → A14 → A20 (switch on) → A14`.

---

## 8. Mockup direction and manual tool steps

### 8.1 Direction

**Calm clinical teal in frosted glass and light [Fact]:** a pale mist canvas by day, deep slate by night, one teal action colour. The public site is expressive (illustration, gradients, large type); the patient product is operational (compact, scannable).

| Aspect | Direction |
|---|---|
| Typography | Arabic headings Cairo, Arabic body IBM Plex Sans Arabic; all Latin text, in English and inside Arabic sentences, Inter (self-hosted subset; Arabic glyphs are untouched); wordmark El Messiri [Fact]. The Figma connection did not offer IBM Plex Sans Arabic, so the draft frames use **Noto Sans Arabic** for Arabic body text. Swap it if your font picker has IBM Plex Sans Arabic |
| Colour | Teal for action and selection only. Amber needs review, green confirmed, red danger or revoke, teal information, grey neutral; always with a word or glyph [Fact] |
| Spacing | 4 base; 12 between items, 28 between sections [Fact] |
| Icons | One outline set, 20 in controls, 24 in navigation, 1.75 stroke [Proposed value]. Mirror directional icons (back, chevron) in Arabic; do not mirror clocks, logos, check marks |
| Imagery | Landing record illustration and the new vector logo mark (light and dark builds) only. No stock medical photos [Rec] |
| Surfaces | Glass on sidebar and top bar; solid, hairline cards for content; raised surface for menus and dialogs |
| Hierarchy | One filled primary action per page [Fact]; hero is the only large coloured block |
| Numbers | Arabic-Indic digits in the Arabic UI; dates, units and phone numbers set left-to-right inside Arabic [Fact] |

### 8.2 High-fidelity notes per screen

| Screen | Emphasis and treatment |
|---|---|
| P1, P2 | Expressive: gradient wash, large type (40–56 desktop, 32 phone) [Proposed value], woven-line motif at low opacity |
| P3–P7 | One raised card on the canvas; teal primary; errors in danger tint with icon |
| A1 | Hero gradient with white text on the darker side; white pill action; quick actions as glass cards; "Waiting for you" is the only amber area |
| A2 | Hairline rows, not nested cards; source as a quiet line; pills only for sources other than the patient |
| A3, A8, A11 | Centred modal, radius 24, bordered fields |
| A4, A5 | Severity segments show a drawn check on the selected one; microphone is a 48 circle with a text label when recording |
| A6 | Thread line in border colour; unconfirmed reading card dashed with "Software reading, not confirmed" |
| A7, A9 | Document type icons; suggestion cards dashed, amber label, passage in a muted inset |
| A10 | Date tiles; Draft amber pill, Approved green pill |
| A12 | Quiet cards per section; remove actions as quiet icon + word |
| A13, C3 | "Paper": the preview sheet and the print sheet stay white in both themes; the page around the A13 sheet follows the theme |
| A14 | Assistant answers on surface, patient messages on accent surface; source chips as capsules; urgent message bordered, tinted, "!" |
| A15, A18 | Rows; status pill; Revoke in danger tint |
| A16 | Consequences panel on muted surface with a list of exactly what leaves |
| A17 | White QR card is the focal point; nothing decorative near it |
| A19, A20 | Compact; no decoration |
| A21, A22 | Raised surface over overlay; match highlight uses accent surface plus bold |
| C1, C2 | Maximum legibility: solid surfaces, no glass; allergies block amber with icon and word |

### 8.3 Manual steps (do these once, before either theme)

1. Duplicate the approved wireframes to `03 Mockups – Light`.
2. Create text styles (9.2) and effect styles (9.4).
3. Create colour variables or styles (9.1 and 8B.3).
4. Rebuild components properly (9.6) and swap the wireframe boxes for instances.
5. Finish Light for the five validation groups, review, then complete all screens.
6. Only then create Dark (8B.3).

---

## 8A. Light Mode visual direction and screen coverage

**Proposed design for a future development phase.**

**Mood:** pale mist, white cards, deep ink, one teal. Depth comes from hairlines and soft shadows.

### 8A.1 Palette (documented values unless marked)

| Token | Value | Use |
|---|---|---|
| bg/page | `#F7F9F8` | Canvas |
| bg/surface | `#FFFFFF` | Cards, sidebar |
| bg/muted | `#EFF4F2` | Quiet bands, insets |
| bg/raised | `#FFFFFF` | Menus, dialogs |
| bg/hover | `#EDF3F1` | Row and quiet-button hover |
| bg/accent | `#BFE9DF` | Selected tint |
| bg/inverse | `#182B36` | Toasts, callouts |
| glass/surface, glass/raised | white 72%, white 86% | Sidebar, top bar; blur 18 |
| text/primary | `#182B36` | Text |
| text/secondary | `#56666F` | Secondary |
| text/muted | `#5B6B74` | Helper |
| text/on-accent | `#0F665E` | Text on accent tint |
| text/on-inverse | `#F0F5F3` | Text on inverse |
| icon/default, icon/muted, icon/action | = text/primary, text/muted, primary [Proposed value] | Icons |
| action/primary, hover, pressed | `#137C72`, `#0F665E`, `#0E5A52` [pressed proposed] | Buttons |
| action/on-primary | `#FFFFFF` | Label |
| border/hairline | `#E1E8E6` | Decorative dividers only |
| border/control | `#728585` | Field and control edges |
| focus/ring, focus/halo | `#137C72`, teal 22% | Focus |
| disabled/bg, disabled/text | `#EAF0EE`, `#7D8B92` | Disabled |
| overlay/scrim | `#182B36` 50% | Behind dialogs |
| warning bg/text/border | `#FBF0D9` / `#7A4B00` / `#E3C27E` | Draft, needs review |
| success | `#E3F3E8` / `#1C6A3C` / `#9BD0AD` | Confirmed, saved |
| danger | `#FBE9E7` / `#A42318` / `#EBA9A2` | Error, delete |
| info | `#E4F3F0` / `#0F665E` / `#9FD3CA` | Information |
| neutral | `#EDF1F1` / `#3F525C` / `#C7D2D2` | Ended, off |
| review/amber | `#B9821E` | Border and glyph only |
| revoke/red | `#C6453C` | Revoke emphasis |
| hero gradient | `#0E5A52 → #137C72 → #2AA697`, 135° | Home hero |
| chart 1–4 | `#137C72` `#2F6FA3` `#B4690E` `#7A5AA6` | Data marks |

**Elevation:** cards = 1px hairline + faint 1px shadow; raised = soft shadow `0 10 30 -14` ink 22%; dialogs = `0 22 44 -18` ink 30%; primary glow `0 0 24` teal 35%.

**Light-only visual assets:** light landing illustration; logo mark on its dark glass tile (works on both); teal wordmark.

**Manual steps (Light)**
1. Create the `Light/…` colour styles (or the `Light` mode) from 8A.1, and the `Light/elev/0–3` effect styles.
2. On `05 Components`, bind every component fill, stroke, text and icon to those tokens; no loose hex values.
3. Add the canvas: page fill `bg/page`, woven lines on a locked bottom layer.
4. Glass: sidebar and top bar fill `glass/surface`, background blur 18, 1px hairline.
5. Mock up in the order of 7.3, one screen and all its states before the next.
6. Place the Light illustration, chart and thumbnails.
7. Check at 100% zoom, run 12A.2 over glass and gradient areas, tick 12A.3.

### 8A.2 Screen coverage

The per-screen table in 8B.4 gives the Light and Dark treatment side by side for every screen. Every row there must exist in Light.

---

## 8B. Dark Mode visual direction and screen coverage

**Proposed design for a future development phase.**

**Mood:** deep slate with brighter teal. It is not an inversion: surfaces get **lighter as they rise**, shadows matter less, borders and tints do more, and labels on teal buttons turn dark.

### 8B.1 Palette

| Token | Value | Note |
|---|---|---|
| bg/page | `#101B22` | |
| bg/surface | `#182830` | One step up |
| bg/muted | `#131F26` | Insets sit between page and surface |
| bg/raised | `#1F3540` | Menus, dialogs |
| bg/hover | `#20353E` | |
| bg/accent | `#203F3A` | |
| bg/inverse | `#1F3540` | |
| glass/surface, glass/raised | `#182830` 66%, `#1F3540` 80% | Hairline `#79D4C5` 14% |
| text/primary, secondary, muted | `#F0F5F3`, `#A8B7B8`, `#9BACAD` | |
| text/on-accent | `#8FE0D2` | |
| text/on-inverse | `#F0F5F3` | |
| icon/default, muted, action | = text/primary, text/muted, primary [Proposed value] | |
| action/primary, hover, pressed | `#59C3B2`, `#79D4C5`, `#4AAE9E` [pressed proposed] | |
| action/on-primary | `#0A1A1E` | Dark label |
| border/hairline, control | `#2B3D43`, `#6C8486` | |
| focus/ring, halo | `#79D4C5`, teal 28% | |
| disabled/bg, text | `#1B2D34`, `#70838A` | |
| overlay/scrim | `#040A0D` 70% | Stronger than Light |
| warning bg/text/border | `#F0C063` 13% / `#F2C978` / `#F0C063` 40% | |
| success | `#7FD6A0` 13% / `#8FDCAB` / 38% | |
| danger | `#FF9C93` 13% / `#FFAAA1` / 42% | |
| info | `#59C3B2` 14% / `#8FE0D2` / 40% | |
| neutral | `#A8B7B8` 10% / `#C3CFD0` / 30% | |
| review/amber | `#E5B95C` | |
| revoke/red | `#EF7A70` | If used as a fill, label `#0A1A1E`, never white |
| hero gradient | `#12303A → #145049 → #1F7A6D` | |
| chart 1–4 | `#59C3B2` for series 1; 2–4 [Proposed: `#7FB6E0`, `#E5A65C`, `#B9A0E0`] | |

**Elevation:** page → surface → raised by lightness; dialog shadow `0 26 50 -20` black 80% plus a 1px teal 8% ring; primary glow `0 0 28` teal 45%, used sparingly.

### 8B.2 Assets that need separate treatment

| Asset | Dark treatment |
|---|---|
| Landing record illustration | A separate dark art set [Fact: light and dark sets] |
| Woven background lines | Teal at low opacity; confirm they never cross small text |
| Blood-pressure trend chart | Dark series colours; gridline = border/hairline; labels text/secondary |
| Logo and wordmark | Same tile; check the tile edge against `#101B22`, add hairline if it disappears |
| Document previews and thumbnails | Keep the real page white inside a dark frame; do not invert scans |
| QR code and print sheet | Stay white with dark ink [Fact] |
| Empty-state and dead-link icons | Redraw in dark token colours, not a recolour of a flat image |

### 8B.3 Manual steps for two themes

The account check showed Starter plans, so start with Option 1.

**Option 1, colour styles (works without variable modes).**
1. Create colour styles `Light/bg/page` … and `Dark/bg/page` … with identical name tails; do the same for `elev` effect styles.
2. Build every Light screen using only styles.
3. Duplicate the finished Light frames to the Dark page. Select all, open **Selection colors**, and replace each Light style with its Dark twin, one token at a time. Swap effect styles by selecting layers that use them.
4. For components, keep a second set `…/dark`, or add a variant property `theme = light | dark`. Swap or set it after duplicating.
5. Swap the assets in 8B.2, then fix by hand: hero, glass, disabled and focus states.
6. After any Light change, repeat it in Dark the same day.
7. Check at 100% zoom, run 12A.2, tick 12A.3.

**Option 2, variable modes (only if your plan offers more than one mode; a student or education plan may, so verify).**
1. Create collection `color` with modes `Light` and `Dark`; fill both columns with the token names above.
2. Bind every fill, stroke and text colour to a variable.
3. Duplicate the Light frames and set their mode to `Dark`.
4. Swap the assets, switch effect styles by hand, then check as in steps 7 above.

### 8B.4 Screen-by-screen treatment in both modes

Layout, copy and layer names are identical; only what is listed differs.

| Screen | Light | Dark |
|---|---|---|
| P1 Landing | Pale wash, Light illustration, ink headline | Slate wash, separate Dark illustration, lower-opacity woven lines |
| P2 How it works | White step cards, hairline | Surface cards, teal-tinted hairline |
| P3 Sign in | White card, `elev/2`; teal button, white label | Raised card; bright teal button, dark label |
| P4 Create account | Bordered fields on white | Fields inset on page colour, `border/control` |
| P5 Check email / verify | Status icon on success or danger tint | Same on translucent tints |
| P6 Forgot password | Neutral confirmation on info tint | Translucent info tint |
| P7 New password | Danger tint for expired link | Translucent danger tint |
| A1 Home | Light hero gradient; white action pill; glass quick actions; amber surface `#FFF6E2→#FDF0D2` for waiting items; chart `#137C72` | Deep hero gradient; pill uses `bg/raised` with light text (P); amber is `#E5B95C` at 14%→6%; chart `#59C3B2` |
| A2 Health profile | White rows, hairlines; accent tint on selected tab | Surface rows; `#203F3A` selected tab |
| A3 Entry form | White modal over 50% ink scrim | Raised modal over 70% scrim, teal ring |
| A4 Symptoms | Inverse (ink) undo toast | Raised toast with hairline so it separates |
| A5 Record a symptom | Selected severity on accent tint with check; emergency box danger tint | Same tokens; emergency border at full danger text colour (P) |
| A6 Timeline | White cards on `#E1E8E6` thread; dashed amber for software reading | Surface cards on `#2B3D43` thread; dashed `#E5B95C` |
| A7 Documents | White rows; real page thumbnails | White thumbnails inside a hairline frame; no inversion |
| A8 Add document | Dashed `border/control` drop choices | Same on raised surface |
| A9 Document and readings | Suggestion cards dashed amber on white | Dashed amber on surface; preview page stays white |
| A10 Visits | Date tiles on accent tint, text `#0F665E` | `#203F3A` tiles, text `#8FE0D2` |
| A11 New preparation | White date popover or sheet | Raised popover or sheet |
| A12 Summary editor | White section cards; muted source lines | Surface cards; check muted text on raised |
| A13 Preview and approve | White sheet on page colour with soft shadow | White sheet unchanged, dark surround, no glow |
| A14 Assistant | Answers white, questions accent tint; woven background | Answers surface, questions `#203F3A`; fainter weave |
| A15 Sharing | Revoke in danger tint, red `#C6453C` emphasis | Revoke `#EF7A70`; dark label if filled |
| A16 Create share | Consequences panel `bg/muted` | Panel `bg/muted` (darker than the modal) |
| A17 QR code | White QR card, soft shadow | White QR card with 16 quiet zone, no glow |
| A18 Access history | Hairline rows; pills | Translucent pills |
| A19 Notifications | Unread: accent tint, dot and word | `#203F3A`, dot and word |
| A20 Settings | White content card; theme control shows Light selected | Surface card; Dark selected |
| A21 Search | Match on accent tint plus bold | Match `#203F3A` plus bold |
| A22 More drawer | White drawer, ink scrim | Raised drawer, near-black scrim |
| C1 Shared summary | Solid white sections; amber allergies block | Solid surface sections; translucent amber block with `#F2C978` text |
| C2 Link unavailable | Neutral icon on page | Redrawn neutral icon |
| C3 Print sheet | White paper | White paper |

---

## 9. Proposed design system

Where a value matches the references it is documented; **(P)** marks a proposed value. Nothing here is a universal standard.

### 9.1 Colour
Use the token names and values in 8A.1 and 8B.1. Components bind to these semantic names only, never to a raw hex.

### 9.2 Typography

| Style | Size / line | Weight | Use |
|---|---|---|---|
| display | 40/48 (P) | SemiBold | Public headlines |
| title/page | 28/36 | SemiBold, −1.5% English only | Page title |
| title/section | 20/28 (P) | SemiBold | Sections |
| title/card | 17/24 (P, near the documented 16.5) | SemiBold | Cards |
| body | 15/24 | Regular | Text |
| field | 16/24 | Regular | Inputs (stops phone zoom) |
| label | 14/20 | SemiBold | Labels |
| helper | 13/20 | Regular | Helper, pills |

Make two sets: `EN/…` and `AR/…`. Arabic: no letter spacing, line height about 4px taller (P). Never below 13.

### 9.3 Spacing, sizing, shape, motion

| Group | Tokens |
|---|---|
| Space | 4, 8, 12, 16, 20, 24, 28, 32, 48 |
| Size | control 48; compact 40 (give 44 hit area (P)); icon button 44; top bar 64; sidebar 248; rail 84; content max 1320; modal 560 / 760 |
| Radius | control 14; panel 16; card and dialog 24; hero 28; pill 999 |
| Border | hairline 1; control 1; focus 3 ring |
| Motion | press 140ms; state 240ms; enter 420ms; stagger 55ms; ease (0.2, 0, 0, 1) |

### 9.4 Elevation
`elev/0` hairline; `elev/1` card; `elev/2` menu and popover; `elev/3` dialog. Create each twice (Light and Dark values above).

### 9.5 Components

| Component | Variants | States | Use and responsive behaviour |
|---|---|---|---|
| Button | primary, secondary, quiet, danger; size 48/40; icon none/start/end | default, hover, focus, pressed, disabled, loading | One primary per page. Full width in phone footers |
| Icon button | plain, tinted | same | 44×44, always with a written accessible name |
| Field | text, multiline, password, search | empty, filled, focus, error, disabled | Label always visible; "required" in words; error under the control |
| Select | — | closed, open, selected, disabled | Phone: bottom sheet. Selected row outlined with radio mark |
| Date picker | day, month-year | selected, unavailable, focus | Phone: bottom sheet; Clear and Today; unavailable days struck through |
| Checkbox, radio, switch | on/off | focus, disabled | Label is part of the hit area |
| Segmented control | 2–4 options | selected with check | Severity, duration, Symptoms/Timeline |
| Tabs | page, settings vertical | selected, focus | Scroll horizontally on phone |
| Chip | filter, removable, source citation | selected, focus | Removable chips have a 44 hit area |
| Pill | warning, success, danger, info, neutral | static | Always word + optional glyph |
| Notice | info, warning, danger, success, emergency, off | static, with action | Radius 16 |
| Toast | success, undo, error | enter, exit | Above the tab bar; Undo stays at least 8s (P) |
| Card | plain, hero, glass action, review (amber) | hover, focus if clickable | One task per card; no card inside card |
| Row | record, document, share, notification, history | hover, focus, selected | Phone: stacked; desktop: table columns |
| Table | with header | sort not proposed | Desktop only; becomes rows below 1024 (P) |
| Timeline event | reported by you, uploaded file, software reading | selected, flagged, expanded | Software reading dashed |
| Suggestion card | pending, confirmed, dismissed | busy, error | Dashed until confirmed |
| Modal | 560, 760 | default, scrolling | Fixed header and footer; focus trapped; Escape closes |
| Confirm dialog | neutral, destructive | busy, error | Focus starts on Cancel for destructive (P) |
| Navigation | sidebar, rail, drawer, tab bar, top bar, site bar | active, focus, badge | Active = tint or gradient pill plus start marker and weight |
| Search | field, results list | typing, loading, none, error | Phone full screen |
| QR panel | active, revoked | copied | White in both themes |
| Empty, Loading, Error | per page | — | Skeletons match the real layout; errors offer Retry |

### 9.6 Interaction states in both themes

| State | Light | Dark |
|---|---|---|
| Default | Token as listed | Token as listed |
| Hover (pointer only) | primary `#0F665E`; surfaces bg/hover | primary `#79D4C5`; bg/hover |
| Focus | 3px ring `#137C72` + halo, 2px offset | 3px ring `#79D4C5` + halo |
| Pressed | `#0E5A52`, scale 98% | `#4AAE9E`, scale 98% |
| Selected | bg/accent + text/on-accent + check | same tokens |
| Disabled | disabled tokens, dashed field edge | same |
| Error | danger border + icon + message | same tokens |
| Success | success notice or toast with check | same tokens |

On a teal-filled or gradient background, use a two-ring focus: 2px of the page colour, then the focus ring (P).

### 9.7 Building it in Figma
1. Colour as styles or a variable collection (8B.3); number collections `space` and `radius`. Number variables bind to auto-layout gaps, padding and corner radius.
2. Text styles `EN/body`, `AR/body`, …; effect styles `Light/elev/2`, `Dark/elev/2`.
3. Draw the default button with auto layout (padding 20 horizontal, height 48, radius 999). Create component (Ctrl+Alt+K).
4. Add variants; name properties `type`, `size`, `state`. Add boolean `showIcon`, instance-swap `icon`, text property `label`.
5. For direction, add a variant `dir = ltr | rtl` only where order matters (navigation row, field with icon, chevrons). Check how auto layout order behaves in your Figma version instead of assuming it mirrors.
6. Build in this order: Button, Field, Pill, Notice, Row, Card, Navigation, Modal, Dialog, Toast, then domain components.

---

## 10. Responsive behavior

| Range | Source | Behaviour |
|---|---|---|
| 320–719 phone | 720 is (P); 320 public bar and 375 no-overflow are documented | One column; tab bar; search on own row; dialogs as bottom sheets or full-height sheets (4.5); select and date picker as bottom sheets; tables become rows |
| 720–1023 tablet | (P) lower bound | One or two columns; drawer; quick actions 2×2; modals centred |
| 1024–1279 | Documented | Icon rail; two columns |
| 1280+ | Documented | Full sidebar; content max 1320 |
| 1200+ timeline | Documented | Sticky event details panel |
| 900 settings | Documented | Vertical tabs above, scrolling row below |

| Element | Phone | Tablet | Desktop |
|---|---|---|---|
| Home | Stacked | Hero + 2×2 | Hero + 4 actions + 8/4 |
| Lists | Rows | Rows | Tables where columns help |
| Forms | Single column | Single column | Single column; short pairs may sit side by side |
| Primary action | Full width, in page head or fixed footer | Page head | Page head |
| Assistant sources | Under the answer | Under the answer | Aside |
| Clinician page | One column | One column, max 720 | Same, centred |

**Frames to create:** all screens at 390; A1, A2, A6, A12, A14, A15, C1 and A20 at 1440; A1, A6, A12 at 834; A1 at 1100 (rail) and 375 (overflow check). Do this for both themes. Use constraints and "fill container" so frames reflow; test by dragging a frame's width.

---

## 11. Interactive prototype plan and connection map

**This prototype is a visual simulation.** Typing, saving, uploading, scanning, translating and assistant answers are all pre-drawn frames.

### 11.1 Prototype map (as linked in the file)

```mermaid
flowchart LR
  P1[Landing] --> P2[How it works]
  P1 --> P3[Sign in] --> A1[Home]
  P1 --> P4[Create account] --> P5[Check email] --> P3
  P3 --> P6[Forgot password] --> P7[New password] --> P3
  A1 --> A5[Symptom panel] --> A4[Symptoms]
  A1 --> A10[Visits] --> A11[New preparation] --> A12[Summary editor] --> A13[Preview] --> A13C[Approve confirm] --> A12
  A12 --> A16[Create share] --> A16C[Create confirm] --> A17[QR] --> A15[Sharing] --> A18[History]
  A15 --> A15C[Revoke confirm] --> A15
  A17 --> A15C
  A1 --> A21[Search] --> A2[Profile] --> A3[Entry form] --> A2
  C1[Shared summary] --> C3[Print sheet]
  A1 --> A8[Add document] --> A9[Suggestions] --> A2[Profile]
  A1 --> A14[Assistant]
  A1 --> A6[Timeline] --> A10
  A1 -. phone More .-> A22[Drawer]
```

The sidebar reaches Home, Profile, Timeline, Documents, Visits, Assistant, Sharing, Notifications, Settings and Sign out from the non-modal patient screens.

### 11.2 Starting points
- **Web and tablet file,** each theme page: `Visitor`, `Patient`, `Clinician` and `Dead link`, plus `Visitor` and `Patient` in English; names end with the theme. Its wireframe page has no links.
- **Mobile file:** `Phone AR · Entry`, `Patient home`, `Share and revoke`, `First use`, `Clinician`, `Dead link`, `Install`, `Offline` and `New version`, and the same nine as `Phone EN` on the Light and Dark pages. The wireframe page has the nine Arabic ones. P7 (new password) is reached from an email link, so no phone link leads to it: review it on the canvas, as well as most state frames.

**PDF:** one file per product in `docs/design/UI Ux Screens/`, each opening with a cover that links its Figma file, then Wireframes, Light and Dark: `Marjea-Web-Tablet.pdf` (39 pages, 305 screens, 9 a page) and `Marjea-Mobile.pdf` (25 pages, 320 screens, 15 a page). Built from per-screen PDF exports of each Figma page (select all, then Export as PDF). Checked as thumbnails, not page by page at full size.

### 11.3 Connections still to add
All links are plain "navigate to frame". The desktop confirm dialogs for creating and revoking a share link are linked. Error states on desktop link "retry" back to their screen; no starting point leads into the state frames, so review them on the canvas. Tablet and rail frames are not linked. Still to add: dictation, saving and toast states, and Back or overlay actions where preferred.

### 11.4 Theme and language switching (documented features)

- **Where:** top-bar theme button on patient screens, public site bar and Settings → Preferences [Fact]; a button on the clinician bar [Assumption].
- **Behaviour:** switches immediately; keeps the same screen and content; one saved preference; signing in or out does not change it; clinician page opens in the patient's theme; QR cards and printed paper stay white.
- **In the file:** each theme has its own page and holds only that theme. The theme button is **not** clickable, because prototype links cannot cross pages; switch by opening the matching starting point on the other page. The language button on frames that show it moves between the Arabic and English version of the same screen.
- **With modes, if your plan supports the action:** On click → Set variable mode → `color` → Dark, and the reverse. This would restore a clickable theme switch.
- **Paper:** the summary preview sheet (A13) and the print view (C3) stay paper white in Dark; the page, navigation and dialogs around the A13 sheet follow the theme.

### 11.5 Minimum first prototype
"Required (R)" in section 6 means part of the first prototype. Build it in two waves:

- **Wave 1, core loop:** P3, A1, A4, A5 (+check, review), A6, A10, A11, A12, A13, A15, A16, A17, A18, A22, C1, C2 (revoked).
- **Wave 2, rest of R:** A2, A7, A8, A9, A14 (off, answer, refusal), A20 (Preferences, Privacy), remaining C2 states.

Draw at 390, Light first, duplicate when stable. Show wave 1 early; the first prototype is complete after wave 2.

**Useful additions (O):** P1, P2, P4–P7, A3, A19, A21, C3, other Settings tabs, desktop flow.

### 11.6 Preview and checks (you run these)
1. Select a starting point → Present.
2. Walk J1, J3, J4, J5, then J2 and J6.
3. Every dialog: confirm and cancel both go somewhere.
4. No dead end; every overlay closes.
5. Repeat in Dark from the Dark starting points, and once in English.
6. Open on a real phone with the Figma mobile app.
7. Log each failure as a comment on the frame.

The links in the Figma file have been checked to point at existing frames. Nobody has yet walked them in Present mode or on a phone: run the seven checks above before showing it.

---

## 12. Accessibility and usability review

This reviews the **proposal**. The designs must be re-checked once drawn.

| Area | Where | Recommendation |
|---|---|---|
| Clarity | A1 | Keep four quick actions; do not add a fifth |
| Consistency | Nav | One name per destination (Home, Sharing) |
| Discoverability | A6 selection | Visible "Prepare for a visit" button that turns on selection mode |
| Feedback | A5, A8, A16 | Loading, success and failure frame for each |
| Error prevention | A5, A16, A17 | Review step; consequences panel; warn that QR is shown once and again before closing (P) |
| Recovery | Deletes | Undo toast or Deleted view |
| Honest states | A2, A9, A14 | "Not recorded", "Nothing to confirm", "Assistant is off" |
| Keyboard | All | Add a focus-order note per frame; skip link; dialogs trap focus, Escape closes, focus returns |
| Visible focus | All | Focus variant on every interactive component, in both themes |
| Screen readers | Icon buttons, QR, chart, timeline glyphs | Write names in an annotation: "Revoke share", QR has "Copy link" alternative, chart has a data table, glyphs have words |
| Contrast | Tokens | See 12A.2 |
| Text resize | A1, A12, C1 | Draw one frame at 200% text to see wrapping; no fixed-height text boxes |
| Reduced motion | All | Replace movement with dissolve or instant. The documented decision that the public site always animates is an accessibility risk: **I recommend honouring the setting** and need your team's decision |
| Touch | Tab bar, chips, rows | 44 minimum, 48 for main controls, 8 between targets (P) |
| Language | All | Test Arabic first; mixed-direction medicine names and numbers |
| Safety wording | A5, A14 | Label as not clinically reviewed |

**Check with extra care:** the clinician page, dialogs, error and empty states, and phone layouts.

**Usability test (proposed):** 5 participants, synthetic data, the five journeys; record task success, time and a SUS questionnaire; targets agreed with your supervisor.

---

## 12A. Theme consistency and accessibility review

### 12A.1 Consistency rules
Same frame sizes, layer names, component instances, copy and prototype connections in both themes. Only token values, effect styles and the assets in 8B.2 change.

### 12A.2 Contrast of the proposed pairs
I calculated these from the hex values (not from drawn screens). Targets: 4.5:1 text, 3:1 large text, control edges and focus.

| Pair | Light | Dark |
|---|---|---|
| Primary text on page | 13.8 | 15.9 |
| Secondary text on surface | 6.0 | 7.3 |
| Muted text on page / raised (Dark) | 5.2 | 7.4 / 5.4 |
| Label on primary button | 5.1 | 8.4 |
| Control edge on surface | 3.9 | 3.8 |
| Focus ring on page | 4.8 | 10.0 |
| Warning text on its tint | 6.6 | 7.3 |
| Success | 5.8 | 7.0 |
| Danger | 6.3 | 6.5 |
| Info | 6.0 | 7.5 |
| Neutral | 7.2 | 7.8 |
| Text on accent tint (`#0F665E` / `#8FE0D2`) | 5.2 | 7.5 |

Dark tint figures assume the tint sits on `#182830`.

**Watch list**

| Risk | Figure | Rule |
|---|---|---|
| Light primary `#137C72` as text on accent tint | 3.8 | Use `#0F665E` |
| White on the light end of the Light hero `#2AA697` | 3.0 | Keep body text off that end, or darken it |
| Review amber `#B9821E` on white | 3.4 | Borders and glyphs; words in `#7A4B00` |
| Logo sky `#38CFE0` on page | 1.8 Light | Logo and glow only, never text or the sole focus cue |
| Hairline border | 1.2 Light | Decorative only; never a control edge |
| Dark status borders | about 2.3–2.6 | Fine as decoration; word and glyph carry meaning |
| White on Dark revoke `#EF7A70` | 2.7 | Dark label (6.5) |
| Disabled text | 3.0 / 3.6 | Exempt, but never put needed information there |
| Glass and gradients | Not calculable from tokens | Check manually with a contrast plugin over the busiest background |
| Proposed Dark chart 2–4 on surface | 7.0 / 7.2 / 6.6 | Pass |
| Pressed button with its label (Light / Dark) | 8.1 / 6.7 | Pass |

### 12A.3 Screen-by-screen coverage checklist
Tick only when you have drawn and checked it. **All boxes start empty.**

| Screen | Wireframe | Light | Dark | In prototype (L) | In prototype (D) |
|---|---|---|---|---|---|
| P1 Landing | ☐ | ☐ | ☐ | ☐ | ☐ |
| P2 How it works | ☐ | ☐ | ☐ | ☐ | ☐ |
| P3 Sign in | ☐ | ☐ | ☐ | ☐ | ☐ |
| P4 Create account | ☐ | ☐ | ☐ | ☐ | ☐ |
| P5 Check email / verify | ☐ | ☐ | ☐ | ☐ | ☐ |
| P6 Forgot password | ☐ | ☐ | ☐ | ☐ | ☐ |
| P7 New password | ☐ | ☐ | ☐ | ☐ | ☐ |
| A1 Home | ☐ | ☐ | ☐ | ☐ | ☐ |
| A2 Health profile | ☐ | ☐ | ☐ | ☐ | ☐ |
| A3 Entry form | ☐ | ☐ | ☐ | ☐ | ☐ |
| A4 Symptoms | ☐ | ☐ | ☐ | ☐ | ☐ |
| A5 Record a symptom | ☐ | ☐ | ☐ | ☐ | ☐ |
| A6 Timeline | ☐ | ☐ | ☐ | ☐ | ☐ |
| A7 Documents | ☐ | ☐ | ☐ | ☐ | ☐ |
| A8 Add document | ☐ | ☐ | ☐ | ☐ | ☐ |
| A9 Document and readings | ☐ | ☐ | ☐ | ☐ | ☐ |
| A10 Visits | ☐ | ☐ | ☐ | ☐ | ☐ |
| A11 New preparation | ☐ | ☐ | ☐ | ☐ | ☐ |
| A12 Summary editor | ☐ | ☐ | ☐ | ☐ | ☐ |
| A13 Preview and approve | ☐ | ☐ | ☐ | ☐ | ☐ |
| A14 Assistant | ☐ | ☐ | ☐ | ☐ | ☐ |
| A15 Sharing | ☐ | ☐ | ☐ | ☐ | ☐ |
| A16 Create share | ☐ | ☐ | ☐ | ☐ | ☐ |
| A17 QR code | ☐ | ☐ | ☐ | ☐ | ☐ |
| A18 Access history | ☐ | ☐ | ☐ | ☐ | ☐ |
| A19 Notifications | ☐ | ☐ | ☐ | ☐ | ☐ |
| A20 Settings | ☐ | ☐ | ☐ | ☐ | ☐ |
| A21 Search results | ☐ | ☐ | ☐ | ☐ | ☐ |
| A22 More drawer | ☐ | ☐ | ☐ | ☐ | ☐ |
| C1 Shared summary | ☐ | ☐ | ☐ | ☐ | ☐ |
| C2 Link unavailable | ☐ | ☐ | ☐ | ☐ | ☐ |
| C3 Print sheet (prints white) | ☐ | ☐ | ☐ | ☐ | ☐ |

For every row also draw its listed states (section 6) in both themes.

---

## 13. Design-file organization and handoff

### 13.0 What the Figma file holds

The design is split into two files with the same three pages:

- **Web and tablet:** [Web & Tablet](https://www.figma.com/design/UigQO8bNSpFT6tzbWkzfkc) (the original file)
- **Mobile:** [Naseej – Mobile](https://www.figma.com/design/ub9a2iGCT1ShwXDozAJO1N/Marjea-%E2%80%93-Mobile)

| Page | Web and tablet | Mobile |
|---|---|---|
| `02 Wireframes` | 79 frames, Arabic | 80 frames, Arabic |
| `03 Mockups – Light` | 113 frames (79 Arabic, 34 English) and the component section | 120 frames (80 Arabic, 40 English) and the component section |
| `04 Mockups – Dark` | The same 113 in Dark; the A13 preview sheet, C3 and QR cards stay white | The same 120 in Dark |

The older `OLD ·` phone frames were deleted from both files. The A1 check frame at 375, still in the older phone layout, was deleted too.

**Wide-screen default frames (34):** desktop P1–P7, A1–A21 (including A11, the A13 approve confirmation, and the create and revoke confirmations), C1, C2; print C3.

**Desktop states (41, Arabic):**

| State | Screens |
|---|---|
| Loading and error | A1, A2, A4, A6, A7, A9, A10, A12, A14, A15, A18, A19, A20, A21, C1 |
| Empty | A1, A2, A4, A6, A7, A9, A10, A15, A18, A19, A21 |
| No state frames | public pages, forms and dialogs (A3, A5, A8, A11, A13, A16, A17), C2, C3, A22 |

The A10 empty frame shows the two lists as separate blocks, each with its own action. Saving, upload and field-error states are not drawn. Phone states are listed below.

**Sizes:** A1, A6 and A12 at 834 and A1 at 1100 with the icon rail (Web and tablet file). There is no 375 check frame.

**English (wide screen):** the default frames in both themes, mirrored left to right, in Sora and Plus Jakarta Sans. Most strings use the project's own copy; the rest were drafted for this file and need review. State, tablet and wireframe frames are Arabic only.

**Components (Light page, section "Components (auto layout)"; each file keeps the whole section so instances keep their source):** Button, Pill, Field, Nav item, Sidebar, Top bar, phone Top bar, Tab, Tab bar, Nav rail, Confirm dialog, State block and icons, with left-to-right copies of the navigation and confirm dialog. Light and Dark mockups use instances of them; Dark is applied as style overrides. Page content (cards, rows, most existing dialogs) is still positioned by hand, without auto layout. Some fields and buttons with unusual contents were left as plain frames. Wireframes are detached copies.

**Prototype:** starting points in 11.2. Sidebar, main buttons, dialog close and cancel, and the language button are linked. Not every control is; the walk-through in 11.6 has not been done.

**Phone (390 × 844, auto layout), Mobile file, per theme page:**

| Set | Frames |
|---|---|
| Arabic default (40) | P1–P7, A1 (default, first use), A2–A4, A5 (default, emergency), A6–A12, A13 (preview, approve confirmation), A14, A15 (default, revoke confirmation), A16 (default, create confirmation), A17–A22, C1, C2, and the installed-app states: install suggestion, iOS install steps, no connection, new version |
| Arabic states (40) | A1 loading, error; A2, A4, A6, A7, A9, A10, A15, A18, A19, A21 loading, empty, error; A12, A14, A20, C1 loading, error |
| English (40) | The default set, mirrored left to right (Light and Dark pages only) |

Phone components: app bar (signed-in, sub-page with Back, public), state block (loading, empty, error), tab bar and its left-to-right copy, camera icon.

Phone choices that differ from the wide screen, to confirm with the team:
- The tab bar's second tab is **Timeline**, not Symptoms; sub-pages get a Back bar.
- Dialogs and confirmations are bottom sheets or full-height sheets.
- In A8 the camera comes first and is the primary choice; A12 and A13 keep their actions in a fixed footer; A12 stacks its two top buttons in English.
- A21 leaves out the keyboard hint line.
- Phone empty states have no "retry" button. The wide-screen empty frames for A2, A7, A9, A15, A18, A19 and A21 carry one, which looks like a mistake to fix there.

**Phone English:** project copy where it matched, the rest drafted and needing review. Phone state frames and wireframes are Arabic only.

**Phone prototype:** starting points in 11.2. Automated checks found no broken links and no linked target under 44px. The language button moves between the Arabic and English phone screens wherever the bar shows it.

**Limits of the drawn frames:**
- A3 is drawn for a condition only; other categories reuse the same modal with their own fields.
- The landing and sign-in illustrations are simplified shapes, and the background network art is left out.
- QR codes are decorative placeholders and cannot be scanned.
- **No reference image existed for most phone frames, P5, P7, A3, A11, A13, A21, A22, C3, the state frames or the tablet frames.** Their layout is a proposal built from the desktop screens and the rules in this document; the wording mostly follows the project's Arabic copy, and some labels and sample content are drafted.
- English and tablet layouts were produced by transforming the Arabic desktop frames and then adjusted; only a sample was inspected by eye. Check each one for spacing.
- The emergency wording, Arabic and English, is draft and not clinically reviewed.
- Phone frames were inspected by eye only in samples, and nobody has walked the phone prototype in Present mode or on a device.
- English phone app bars and some icon buttons are detached from their components.

### 13.1 Pages
If your plan allows many pages: `00 Cover and status` · `01 References and flows` · `02 Wireframes` · `03 Mockups – Light` · `04 Mockups – Dark` · `05 Components` · `06 Prototype` · `99 Archive`.

If it caps you at three: **Page 1** cover, flows, wireframes, components · **Page 2** Light mockups and Light prototype · **Page 3** Dark mockups and Dark prototype. Use sections inside pages.

Prototype destinations must be on the same page. So keep the navigation main components (sidebar, tab bar, drawer, top bar) on the prototype page if you want to wire them once, one set per theme page; otherwise wire instances per frame. With three pages, theme switching by navigation cannot cross Light and Dark pages, so the file offers separate starting points and keeps each page in one theme.

### 13.2 Naming

| Item | Pattern | Example |
|---|---|---|
| Frame | `ID Name / state / size / theme / lang` | `A5 Symptom / review / 390 / dark / ar` |
| Layer | Role, not shape | `header`, `list/row`, `footer/actions` |
| Component | `Group/Name` | `Form/Field`, `Nav/TabBar`, `Domain/TimelineEvent` |
| Variant property | lower case | `type=primary, state=focus` |
| Variable | `group/name` | `bg/surface`, `text/muted` |
| Style | `Theme/group/name` or `Lang/name` | `Dark/elev/3`, `AR/body` |

### 13.3 What each frame carries
An annotation beside it: ID and purpose, user, entry and exit points, states drawn, sources of content, focus order, screen-reader names, assumptions, status (Draft / Reviewed / Approved).

### 13.4 Keeping it connected
Same IDs everywhere. Mockups and prototype use instances from `05 Components`. Wireframes stay frozen after approval, with a link to the mockup. Keep a change log on the cover.

### 13.5 Decide before finalising
Q1–Q9 (3.4), conflicts 1–14 (3.2), plus: safety wording reviewer, AI provider and data agreement, email service, privacy notice and deletion path, hosting, retention of deleted files. [Fact: these are listed as open in the project plan]

---

## 14. Prioritized manual workflow

| Step | Do | Done when |
|---|---|---|
| 1 | Check your Figma seat and plan; pick Option 1 or 2 (8B.3) | You can edit; choice made |
| 2 | Team answers Q1, Q2, Q8 and conflicts 4, 8, 11 | Written on the cover |
| 3 | Set up pages; put flows on `01` | J0–J6 visible |
| 4 | Wireframe the five validation groups at 390 | Clickable in grey |
| 5 | Quick test with 2–3 people; revise | Issues logged |
| 6 | Wireframe remaining R screens and states | Checklist column filled for R |
| 7 | Tokens, styles, core components, focus states | Component page reviewed |
| 8 | Light mockups for R screens | Contrast checked |
| 9 | Light prototype, minimum set | 11.6 passes |
| 10 | Dark: apply mode or swap styles; swap assets | Every R screen paired |
| 11 | Dark prototype (and a theme switch if modes are available) | 11.6 passes in Dark |
| 12 | Tablet and desktop frames, Arabic/English counterparts | Section 10 list done |
| 13 | O screens in both themes | Checklist complete |
| 14 | Usability test and accessibility pass | Findings and fixes recorded |
| 15 | Annotate, name, clean, present | Handoff review done |

**How to present it:** problem → principles → journeys → one flow clicked in Light → switch to Dark → the trust moments (review, consequences, revoke) → open questions. Say plainly: "This is a design prototype for feedback."
