# Marjea: Presentation Plan (14 slides, five sections)

Plan for `Marjea-Presentation-14.pptx` / `.pdf`. This file is separate from the deck and is not embedded in it.
It replaces the earlier 33-slide plan (`docs/academic/presentation-plan.md` in the repository, left unchanged).

**Status of the project in this talk:** a proposal for planning and design. Nothing is presented as implemented. Figma screens are designs, AI features are planned, the backend is a planned architecture. All example data is synthetic.

## 1. Section order and presenters

| # | Section | Slides | Presenter | Source of the assignment |
|---|---|---|---|---|
| 1 | Introduction | 1–3 | Hani Yousri Mahmoud Mokhtar (does not present again) | Brief and earlier plan: Hani opens |
| 2 | Analysis | 4–6 | Mohannad Mohamed Mohamed Tawfiq | Earlier plan gave Mohannad the diagram-type slides |
| 3 | UI/UX | 7–8 | Abdelrahman Adel Abdo Hassan | Earlier plan gave Abdelrahman the screen slides |
| 3 | UI/UX | 9 | Marwan Hasan Abdelmoneim Lotfy | Earlier plan gave Marwan the design slides |
| 4 | AI Features, OCR | 10 | Mustafa Abd Elhakeem Mustafa | Earlier plan gave Mustafa the OCR slides |
| 4 | AI Features, RAG chatbot | 11 | Rodina Ramadan Bakry Sayed | Earlier plan gave Rodina the chatbot slides |
| 5 | Backend | 12–13 | Mahmoud Ahmed Ramadan | Earlier plan gave Mahmoud the system-design slides |
| – | Questions | 14 | **[Team to confirm]** | Not the Introduction presenter |

Presenter names are not printed on the slides; the team will assign speakers orally. This table is the working allocation.

## 2. Slide-by-slide outline and timing

Target: about 13 minutes of speaking, plus questions.

| Slide | Section | Title | What it shows | Time |
|---|---|---|---|---|
| 1 | Intro | Marjea (cover) | Name, subtitle, project no., team and IDs, supervisors, the five sections | 0:45 |
| 2 | Intro | The Problem and Who Experiences It | Three problems; patient and clinician; Arabic first | 1:00 |
| 3 | Intro | The Proposed Solution | Six-step loop, three guarantees, proposal and scope note | 1:00 |
| 4 | Analysis | Use Case Diagram: Who Does What | Patient, AI services, clinician and their use cases | 0:50 |
| 5 | Analysis | Flowchart: How a Document Becomes a Record | One document from upload to confirmed entry | 1:15 |
| 6 | Analysis | ERD: The Data Behind the Record | The 14-table model with keys | 0:50 |
| 7 | UI/UX | UI/UX: The Planned User Journey | Nine Figma screens in order | 0:50 |
| 8 | UI/UX | Key Screens: Prepare, Share, Read | Three Figma screens, one line each | 0:50 |
| 9 | UI/UX | Visual Direction and Responsive Layout | Palette, fonts, two rules, phone/tablet/desktop | 0:50 |
| 10 | AI Features | OCR: Reading a Medical Document | Five-step planned flow, Figma review screen | 1:00 |
| 11 | AI Features | RAG Chatbot: Answers from Sources | Six-step planned flow, fictional example with sources and a refusal | 1:00 |
| 12 | Backend | Backend: Planned Architecture and Responsibilities | Language and tools named in project documents, five responsibilities | 1:00 |
| 13 | Backend | How the ERD Supports the Backend | Five table groups mapped to backend jobs; refers back to slide 6 | 1:00 |
| 14 | – | Questions | Thank you, closing line, project no. | 0:30 |

Total about 12 min 50 s. Every slide has speaker notes in the first person plural, in proposal tense, with a handoff line where the presenter changes.

## 3. Handoffs

1→2 Hani hands to Mohannad (after slide 3). 2→3 Mohannad hands to Abdelrahman (after slide 6). 3: Abdelrahman hands to Marwan (after slide 8). Marwan hands to Mustafa (after slide 9). Mustafa hands to Rodina (after slide 10). Rodina hands to Mahmoud (after slide 11). Mahmoud opens the floor after slide 13.

## 4. Where the content comes from

- Diagrams: use case (drawn from the earlier deck's use-case slide), flowchart (drawn from `docs/diagrams/source/flowchart.mmd`), ERD (`erd.png`, the 14-table model from `docs/diagrams/source/erd-diagram.drawio`).
- Screens: the Figma exports in `docs/design/UI Ux Screens/` (web and tablet, light, English, and the mobile export for the phone frame). The Figma web file (`UigQO8bNSpFT6tzbWkzfkc`) was reachable and has the pages 02 Wireframes, 03 Mockups – Light, 04 Mockups – Dark.
- Backend tools: TypeScript, Node.js, Express and PostgreSQL, from `docs/reference/architecture.md` and `backend/package.json`.

## 5. Unresolved questions and assumptions for the team

1. **Who takes questions.** The prompt says the Introduction presenter does not present again, so slide 14 shows a placeholder.
2. **The presenter allocation is inferred** from the earlier 33-slide plan, not newly decided. Mohannad has three diagram slides, Marwan one, Mustafa and Rodina one each. Rebalance if wanted.
3. **Section dividers were not used.** To stay near 14 slides, each section is marked on every slide by a large section label and a five-step progress bar instead of its own divider slide.
4. **Order of the Analysis diagrams** is use case, flowchart, ERD (the prompt lists ERD, use case, flowchart). The ERD comes last so it sits next to the Backend section.
5. **Backend tools.** The repository contains backend code, but the prompt says the product is not implemented. The slides name the tools as planned and say no working backend is presented. Confirm this wording.
6. **Figma screens** are shown as exported images from the Figma file, not as a live Figma embed. They are Arabic and English frames; the deck uses the English frames.
7. **The ERD** is small on the slide (14 tables). It is readable in the PDF when zoomed; a second, zoomed copy was not added, to respect the "no second copy" rule.
8. **Time limit.** The 10–15 minute target is met on paper (about 13 minutes). It should be rehearsed once with the real handoffs.
9. **Embedded video.** None was found in any deck; none is included.
10. **The old 33- and 25-slide decks and their guides** are untouched and describe different structures.
