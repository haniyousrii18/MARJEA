# Marjea: Presentation Plan (22 slides, five sections)

Plan for `Marjea-Presentation.pptx` / `.pdf`. This file is separate from the deck and is not embedded in it.

**Status of the project in this talk:** a graduation project whose system is presented as still to be implemented. The UI/UX section shows the proposed design as short prototype recordings (synthetic data only); the visual-direction slide shows prototype screens; the OCR and chatbot slides use Figma exports; the AI features are not yet validated and no accuracy is claimed.

**Changes after supervisor feedback:** a divider slide between sections; more screens, two per slide, now as short animated recordings (GIF) of the prototype that play and loop by themselves; diagram slides show only the title and the diagram; less text on the other slides; new fonts (Nyoetes, a handwriting-style font, for all text); soft fade transitions on every slide, a slide-in on the section dividers, and gentle fade-in animations that run on their own, so nobody has to click; the PDF is exported from the same file and contains the images.

## 1. Section order and presenters

Presenter names are not printed on the slides; the team will assign speakers orally. This table is the working allocation.

| # | Section | Slides | Presenter |
|---|---|---|---|
| 1 | Introduction | 1–3 | Hani Yousri Mahmoud Mokhtar (does not present again) |
| 2 | Analysis | 4–7 (divider, use case, flowchart, ERD) | Mohannad Mohamed Mohamed Tawfiq |
| 3 | UI/UX | 8–12 (divider, landing page, sign in and home, symptom and timeline, prepare and approve) | Abdelrahman Adel Abdo Hassan |
| 3 | UI/UX | 13–15 (create share and QR, clinician and revoke, visual direction) | Marwan Hasan Abdelmoneim Lotfy |
| 4 | AI Features | 16–17 (divider, OCR) | Mustafa Abd Elhakeem Mustafa |
| 4 | AI Features | 18 (RAG chatbot) | Rodina Ramadan Bakry Sayed |
| 5 | Backend | 19–21 (divider, architecture, ERD and backend) | Mahmoud Ahmed Ramadan |
| – | Questions | 22 | **[Team to confirm]**, not the Introduction presenter |

**Files** (all in `presentation/`): `Marjea-Presentation.pptx` (Nyoetes font, install `Nyoetes.ttf` first), `Marjea-Presentation-GoogleSlides.pptx` (same content in Patrick Hand, for Google Slides), `Marjea-Presentation.pdf` (read-only, GIFs show their first frame).

**Before the day:** each person reads their part of the guide and rehearses with a timer; the team names who answers questions (slide 22); everyone uses the "proposed design" wording (section 4); one full run on the presenting computer with the font installed.

## 2. Slide-by-slide outline and timing

Target: 10 to 15 minutes of speaking, plus questions.

| Slide | Section | Title | What it shows |
|---|---|---|---|
| 1 | Intro | Marjea (cover) | Name, subtitle, project no., team and IDs, supervisors, the five sections |
| 2 | Intro | The Problem and Who Experiences It | Three problems; patient and clinician |
| 3 | Intro | The Proposed Solution | Six-step loop, three guarantees, proposal note |
| 4 | Divider | Analysis | Section divider |
| 5 | Analysis | Use Case Diagram: Who Does What | Title and diagram only |
| 6 | Analysis | Flowchart: How a Document Becomes a Record | Title and diagram only |
| 7 | Analysis | ERD: The Data Behind the Record | Title and diagram only (15 tables) |
| 8 | Divider | UI/UX | Section divider |
| 9 | UI/UX | The Landing Page | Two short recordings of the landing page, English in the light theme and Arabic (right to left) in the dark theme |
| 10 | UI/UX | Sign In and Home | Two short animated recordings of the prototype (GIF, loop): sign in, then home, the calendar date picker and the reminders in the notifications inbox |
| 11 | UI/UX | Record a Symptom and See the Timeline | Two short animated recordings of the prototype (GIF, loop), with a Light/Dark and EN/AR tag on each |
| 12 | UI/UX | Prepare a Visit and Approve the Summary | Two short animated recordings of the prototype (GIF, loop), with a Light/Dark and EN/AR tag on each |
| 13 | UI/UX | Create a Share and the QR Code | Two short animated recordings of the prototype (GIF, loop), with a Light/Dark and EN/AR tag on each |
| 14 | UI/UX | Clinician View and Revoking Access | Two short animated recordings of the prototype (GIF, loop), with a Light/Dark and EN/AR tag on each |
| 15 | UI/UX | Visual Direction and Responsive Layout | Palette, font pairing, phone, tablet and desktop |
| 16 | Divider | AI Features | Section divider |
| 17 | AI Features | OCR: Reading a Medical Document | Five-step flow, two Figma screens |
| 18 | AI Features | RAG Chatbot: Answers from Sources | Six-step flow, fictional example, Figma assistant screen |
| 19 | Divider | Backend | Section divider |
| 20 | Backend | Backend: Planned Architecture and Responsibilities | Tools named in project documents, six responsibilities, including the notifications route for calendar reminders |
| 21 | Backend | How the ERD Supports the Backend | Six table groups mapped to backend jobs; refers back to slide 7 |
| 22 | – | Questions | Thank you, closing line, project no. |

Every slide has speaker notes in the first person plural, in proposal tense. Spoken length is about 10 minutes from word counts, so rehearse once with real pauses.

## 3. Where the content comes from

- Diagrams: use case (drawn natively from the earlier deck's use-case slide), flowchart (drawn from `docs/academic/book/figures/fig-4-10-4-11-flowcharts.mmd`), ERD (`erd.png`, the 15-table model from `docs/academic/book/figures/fig-4-1-erd.drawio`).
- Recordings: twelve short animated GIFs (about 4 to 10 seconds each) recorded from the prototype running locally with the synthetic demo account, in English and the light theme, from sign in to revoking a share. The ten clips are spread over the four modes: Light English, Light Arabic, Dark English and Dark Arabic (the clinician page has its own language switch and no dark mode). The ten clips are spread over the four modes: Light English, Light Arabic, Dark English and Dark Arabic (the clinician page has its own language switch and no dark mode). The ten clips are spread over the four modes: Light English, Light Arabic, Dark English and Dark Arabic (the clinician page has its own language switch and no dark mode). The ten clips are spread over the four modes: Light English, Light Arabic, Dark English and Dark Arabic (the clinician page has its own language switch and no dark mode). The twelve clips (the landing-page clips are Light English and Dark Arabic) are spread over the four modes: Light English, Light Arabic, Dark English and Dark Arabic (the clinician page has its own language switch and no dark mode). They are embedded as images, so they animate in PowerPoint slideshow, Google Slides and most viewers, with no media files to carry. In the PDF each shows its first frame.
- Figma exports in `docs/design/UI Ux Screens/` are used on the OCR and chatbot slides (web, light, English).
- Backend tools: TypeScript, Node.js, Express and PostgreSQL, from `docs/reference/architecture.md` and `backend/package.json`.

## 4. Unresolved questions and assumptions for the team

1. **Who takes questions.** The Introduction presenter does not present again, so slide 22 names nobody.
2. **The presenter allocation is inferred** from the earlier plans, and the UI/UX section is split between Abdelrahman and Marwan to balance the load. Rebalance if wanted.
3. **Diagram slides show no explanation text,** as requested. The "AI steps are planned" note and the legend were removed from the flowchart slide, so say it aloud.
4. **Planned wording.** The talk presents the system as still to be implemented: slides 9 to 14 are tagged "Proposed design", slide 20 says "planned architecture", the notes use future wording, and the AI slides say "not yet validated". If asked about progress: there is a prototype with synthetic data that shows the idea, and building the full system is the next phase. Confirm this with the supervisors.
5. **Recordings.** GIFs have 96 colours and no sound, so they look slightly less sharp than video. Check that the recorded flow is the one the team wants.
6. **Fonts.** Nyoetes is a free font (1001 Fonts licence, personal and commercial use) that is not part of Windows or Office. Install `Nyoetes.ttf` on the presenting computer, or PowerPoint will substitute another font; Google Slides does not offer it either, so use the PDF there. The font has no Arabic letters, which is fine because the Arabic appears only inside the recordings. The PDF embeds it.
7. **The ERD** is small on its slide. It is readable when zoomed in the PDF.
8. **Time limit.** Rehearse once with the real handoffs.
9. **Embedded video.** None was found in any deck; none is included.
