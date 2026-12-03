# Design — Marjea | مرجع

The design system itself (tokens, type, rules) is [DESIGN.md](../../DESIGN.md) and `frontend/src/styles/theme.css`. This folder holds the screens and the design documents built from them.

| Path | Contents |
|---|---|
| [screens/](screens/) | The 24 web screens as PNG, Arabic and English, light and dark (48 files), captured at 1440 × 900 from the running prototype with synthetic data. |
| [Figma: Marjea — UI/UX Screens](https://www.figma.com/design/GRzmE2jl2tcJe0TSHJcFGJ) | The 24 screens on one Figma board, English and Arabic. Its PDF export, with this link at the top, is `wireframes-mockups/Marjea_UI_UX_Screens_Figma.pdf`. |
| [screens/README.md](screens/README.md) | The same 24 screens as one gallery page, English and Arabic side by side (the link to share for the UI/UX screens). |
| [book-screens/](book-screens/) | The 10 screens printed in the graduation book (section 4.2), Arabic and English. |
| [wireframes-mockups/](wireframes-mockups/) | Wireframes and hi-fi mockups of the 10 main screens, Arabic and English, as editable PPTX and PDF, with the Python script that builds them. Also `Marjea_UI_UX_Screens_{EN,AR}.pdf`: the 24 screens as a view-only PDF in the same style (`build_screens_pdf.py`). Built from the documented design system. |
| [prototype/](prototype/) | Clickable click-through prototype of the 24 screens (open `index.html`), Arabic and English. |
| [Marjea-Plan-and-Screens.pdf](Marjea-Plan-and-Screens.pdf) | Project plan and the web screens. |
| [Marjea-Web-Screens.penpot](Marjea-Web-Screens.penpot) | Penpot file of the web screens. |

Rebuild the wireframes and mockups: `python docs/design/wireframes-mockups/build_design.py` (needs `python-pptx`); export to PDF with `export_design.ps1` (Windows, PowerPoint). Rebuild the screens PDF: `python docs/design/wireframes-mockups/build_screens_pdf.py` (needs `pymupdf` and Pillow).
