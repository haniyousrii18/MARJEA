# Handover (in progress)

## 1. What changed, per screen
- **Shell:** rail and top bar restyled in `shell.css` (flat sidebar surface, soft accent active pill, hairline above the footer, frameless top bar). Structure, `nav.ts` and behaviour untouched. The brand lockup already had a descriptor line.
- **Home:** added `CapabilityStrip` (assistant prompt chips). Chips open the assistant panel with their label as the prompt.

- **Timeline:** CSS-only restyle in `health.css` (flat cards, border-only hover, accent-fill node and panel). Grouping, paging, filters and panel logic untouched.
- **Documents:** new `MenuButton.tsx` («⋯» menu with keyboard, outside-click, Escape); each card's action row now lives in it (review, original, details, analyze, delete as a danger item). Trash keeps its Restore button. Menu follows mockup 12 more closely: danger item after a divider; clicking the card body opens the original (mouse convenience; the menu's «فتح الأصل» is the keyboard path). **No open-document panel is drawn in this PDF** (documents mockups are grid, filter and menu only), so `DocumentPanel.tsx` was not built; the existing details drawer (`EditDoc`) stays. Mockup 12 also lists «مشاركة» and a separate «تنزيل»: there is no per-document share in the product and download is the same action as opening the original, so neither was added. The suggestion surface is kept (10.3). New icon `more`, new key `vault.docMenu`.
- **Documents floating filter:** new `FloatingFilter.tsx` (round button, badge, fanned pills type/date/sort/view, reset, Escape, focus returns to the button). It owns no state; `Vault.tsx` passes its existing controls in as content, and the inline tools/dates/type row was removed from the page. Reset now also restores the default sort. Not in trash view.
- **Patient file:** row actions (edit, remove) moved into `MenuButton`; row cards, hover and active tab restyled (CSS). New key `profile.entryMenu`. The identity card (`ProfileHeader` in `Profile.tsx`: initials, name, date of birth, blood type from `/api/portal/summary`) is added above the tabs; it hides itself if the request fails. Address, weight, emergency contact and insurance from mockup 07 are not in that response (emergency contact lives in the settings payload): backend proposal, one `profile` block with those fields. The mockup's four tabs (أدوية، أشعة وتحاليل، روشتات وتقارير، أخرى) are NOT built: `EntryList` renders one kind per tab, so grouping needs a multi-kind list. The six kinds plus clinicians stay as they are (10.2 default not yet applied).
- **Visits:** the two columns became three stacked blocks (upcoming, past, preps); the past block reads the same `/api/portal/timeline` fetch, newest first, with an approved/no-summary chip and an open action when a prep exists for that date. «تأكيد الميعاد» is **omitted** (10.5): no endpoint exists. New keys `visits.past`, `pastEmpty`, `noSummary`.
- **Doctor summary:** `SnapshotView`'s sheet is now a centred white paper (fixed paper tokens, so print and the public share view match), with CSS-numbered section headings. The read/edit switch is the existing «معاينة / تعديل» toggle in `PrepEditor`; approve, share and save paths untouched. **Not done:** the labs table with value, unit and reference range (the snapshot payload carries only text, date and source, so reference range and abnormal flags are a backend proposal), and the doctor/place fields in the header (10.6: not in the prep response). Added paper tokens `--paper-muted/line/wash/accent/accent-wash/warn-*` (new, both themes).
- **Assistant panel:** the chat engine in `Assistant.tsx` moved into an exported hook `useAssistantChat` (same state, same endpoints `/status`, `/consent`, `/chat`; the page destructures it and renders as before). New `AssistantPanel.tsx`: launcher (bottom end), floating panel (bottom start; full screen under 640px), consent gate, not-configured notice, thread through the existing `Bubble` (urgent messages and citations unchanged), quick chips, composer without microphone, symptom-draft drawer. `openAssistantPanel(prompt)` lets Home chips open it with a prompt. Mounted once in `AppShell`. The page keeps speech input and modes (10.7). The page and the panel each hold their own thread. No new keys, endpoints or fixtures.
- **Home priority cards:** new `PriorityCards.tsx` above the existing next-step block: next visit (date, provider or title, prep status chip), a test result the record itself flags as «check»/«conflict», and the medicine whose refill is due soonest (within 7 days). Each card appears only when the record has that data; nothing is computed or interpreted. The existing next-step block, tasks, lists and BP card stay below. Keys `home.priority.*`.

## 3. Token changes
| Token | Old | New | Visible in |
| --- | --- | --- | --- |
| `--background` (light) | #f7f9f8 | #edf7f9 | every page canvas |
| `--background` (dark) | #101b22 | #071820 | every page canvas |
| `--surface` (dark) | #182830 | #0c242e | cards |
| `--surface-muted` (dark) | #131f26 | #0a1e27 | nested blocks |
| `--surface-raised` / `--surface-inverse` (dark) | #1f3540 | #123240 | menus, dialogs |
| `--surface-hover` (dark) | #20353e | #14303b | hover |
| `--surface-glass*`, `--surface-card*` (dark) | rgba of old surfaces | rgba of new surfaces | glass bars and cards |

Added (both themes): sidebar, rail, assistant, chip, ring, fab, panel-shadow, spacing and type-scale tokens. The radius scale already existed and is reused.

## 4. Typography
Mockups use IBM Plex Sans / Sans Arabic; the app's stack is Inter Latin plus IBM Plex Sans Arabic. Kept the current fonts.

## 5. Backend proposals
- Home score: no score field exists in the API.
- Visits: no confirm-appointment endpoint.

## 9. Not done yet
The open-document panel, the patient file's four-tab grouping, Visits, Doctor summary, assistant panel, score ring. Not verified visually: dev server is forbidden by the brief (2.5); only `tsc --noEmit` was run.

## Timeline, second pass

- The page now opens on a period picker (year, month or day range, ready-made ranges, dots on months and days that carry events), then shows the list for that range. `?select=1` skips the picker. Component: `frontend/src/app/health/TimelinePeriod.tsx`. It filters on the client with the dates already in `/api/record/events`; no endpoint was added.
- The filter bar holds the period, the kind chips and the count. The side panel has an empty state with «افتح آخر سجل», and in the open state a primary «open document» button plus «share in a visit», which starts the existing event-selection flow with that event chosen.
- Not built: the «القيم المستخرجة» table in the open panel (the event payload carries no extracted values; see Backend proposals).
- The «⋯» menus now show an icon per item. There is no eye or pencil icon in `AppIcons.tsx`, so the closest existing ones are used.

## Floating filter everywhere, settings restyle

- Every filter or sort now goes through `FloatingFilter` (patient timeline, clinician timeline, patient file, visits, sharing, notifications, documents). The inline filter bars and sort selects are gone from those pages. `FilterBar` and `FilterToggle` stay in `filters.tsx`, unused. The button sits beside the sidebar column (`--na-side`), not over it, and fans its pills on an arc with spring motion; reduced motion turns the motion off.
- Settings: tabs, panels, avatar, inputs and the language/theme choices use the same tokens as the workspace; the preferences tab shows the existing hint and help texts. No new copy.

## Filter on ropes, regrouped file and library

- `FloatingFilter` moved to the outer edge (bottom-start in Arabic is the sidebar side, so it now sits bottom-end) and its pills hang from the button on SVG ropes, scattered on an arc toward the page middle, with draw, hang and idle-bob motion.
- Patient file now has four groups: meds and appointments (medicines, visits), imaging and tests (measurements, documents), reports and prescriptions (documents), other (conditions, allergies, procedures, from my clinicians, documents). The kind inside a group is picked from the floating filter's first group. Document rows come from `/api/vault/documents` filtered by `docGroup()`; no endpoint was added.
- Documents library filters by three groups (`docGroups.ts`): imaging and tests = lab_report, imaging_report; reports and prescriptions = prescription, discharge_summary, clinical_note, referral; other = the rest. The nine stored types are unchanged.
- New copy: `vault.groups`, `profile.groups`, `profile.fromDocs`, `profile.openInDocs`, `profile.docsEmpty` (ar and en).

## Patient file: front page and section pages

- `patient/profile` is now the front page: identity card (age, birth date, address, backup number, blood type, emergency contact, insurance, weight) and four doors with counts. `patient/profile/{meds|tests|reports|other}` hold the sections, with a back link and the floating filter. Old links (`?tab=visit|measurement|medication&new=1`) still land in the right section.
- Backend proposals: the card has no data source for **address, insurance, weight, relationship of the emergency contact, a second phone, sex and the profile's own updated-at**; those cells read "not recorded". `/api/account` gives phone, email and the emergency contact name/number; `/api/portal/summary` gives name, birth date and blood type. The edit button goes to Settings, contact tab, because the profile has no editable fields of its own yet.
- New copy: `health.profile.card.*`, `health.profile.groupHint.*`.

## Visits page and dashboard

- Visits no longer reads `/api/prep` or the timeline. `health/visitsFeed.ts` is the single data source and returns empty lists until the assistant/RAG system fills it (shapes documented there). The page has an assistant entry card (text now, voice disabled: "still to be implemented"). The prep editor route and `StartPrep` stay.
- Dashboard (`health/Home.tsx`, `styles/today.css`) was reverted to the last commit at the owner's request. The reverted version is kept in `.dashboard-backup/` (untracked) in case it is wanted again; `CapabilityStrip`, `PriorityCards` and `AssistantPanel` are untouched.

## Dashboard: cards that open in place

- `health/ExpandCard.tsx` (new): a card that grows to cover the page with a shared-layout animation (motion `layoutId`, spring), blurs the rest behind a scrim, and shows its details after a short delay. Back, Escape or a click outside closes it; focus returns to the card's open button; reduced motion is honoured by the app's `MotionConfig`.
- `health/Home.tsx`: the hero (next step; opened it also holds the rest of the steps, the next visit and the visit summary), medicines and test results are expandable. The two separate visit and summary cards are gone from the page (their content lives in the hero's open view). Blood pressure keeps its own card. No new strings: it reuses `health.common.open` and `health.common.back`.
- `styles/today.css`: three card shapes (hero, flat, plain) with radii set inline, round quick-action buttons, scrim and open-card styles.
- Not seen in a browser by me (the app needs the backend); only `tsc` and `npm run build` ran. The previous version of Home and its CSS is in `.dashboard-backup/`.


## Dashboard in the reference layout (Medix)
- `Home.tsx`: wide column (four number tiles, blood-pressure card, quick actions, medicines + profile card, results) and a narrow column (month calendar, next-visit card). The three expandable cards (`ExpandCard`) keep their open-in-place animation; data hooks are unchanged.
- `HomeParts.tsx` (new): `StatTile`, `MonthCard` (read-only; the next-visit day is filled), `ProfileCard` (the account holder's name, age, blood type, phone, emergency contact from `/api/portal/summary` and `/api/account`; missing fields read "not recorded"). It does not import `Profile.tsx`, so the profile page stays a lazy chunk.
- `ExpandCard.tsx`: a card low on the page now opens at the top of what is on screen (`--xc-top` is the smaller of the card's offset and the visible top).
- Styles: end of `today.css` (`.tm-*`). The old `--i` stacking order is neutralised inside `.tm-layout`. On phones the calendar is hidden and the next-visit card comes first.
- Not in the data, so not shown: a "health progress" percentage and doctor photos.

## Dashboard cards open as a centred panel
- `ExpandCard.tsx`: the open card is a fixed, centred panel (max 760px wide, 86dvh tall, scrolls inside) drawn into `.na-app`, so it appears where the reader is looking whatever the page scroll. Page scroll is locked while it is open (`lockScroll`), Escape / the scrim / Back close it, focus returns to the opener. `ExpandHost` and `--xc-top` were removed.
- Motion: the card morphs from its spot (shared `layoutId`, a spring with a little overshoot), the page blurs, a light sweeps across the panel once, and the details rise in one after another. All of it is off under `prefers-reduced-motion`.
- Styles: the "an opened card" block in `today.css`.

## Calendar on the dashboard is active
- `HomeParts.tsx` `MonthCard`: month arrows; a day with a visit or appointment is filled (with a soft ping) and is a button that opens a dialog: title, type, place, time, notes, "needed from you before" and a "Prepare for the visit with the assistant" button (goes to the assistant page).
- Events come from `Home.tsx` (`calEvents`): recorded visits (`/api/record/entries?kind=visit`) plus the next appointment. `CalEvent.requirements` (tests / scans needed first) has no source yet: the assistant fills it when it records an appointment; until then the dialog says nothing is recorded. Visit entries have no time of day, so it reads "not recorded".
- Strings: `health.home.cal.*` (ar + en), listed in `COPY-INVENTED.md`.

## Standard interface size = 90% browser zoom
- `theme.css`: `html { zoom: var(--ui-zoom) }` with `--ui-zoom: 0.9`. The whole interface (workspace, landing, sign-in) is drawn at this size, so at 100% browser zoom it looks as it did at 90%. To change the standard size, change `--ui-zoom` only.
- Viewport-height units (`dvh`, `vh`, `svh`, `lvh`) are written `N * var(--dvh)` etc. in every stylesheet (the zoom would otherwise shrink them and leave a gap under full-height layouts). Write new ones the same way.
- Floating panels that are placed from a measurement (date picker, select list, "⋯" menu, landing bar height) read rectangles and window size through `lib/viewport.ts` (`cssRect`, `cssViewport`); use it for any new one.
- Media queries still see the real window width, so breakpoints fire at the window size you would expect.

## Sidebar: two states, no hover
- `AppShell.tsx`: the lock button, the hover/focus "peek" and the forced rail at 1024–1279px are gone. The arrow in the top bar (every desktop width) switches between the full sidebar and the icon rail; the choice is remembered (`COLLAPSE_KEY`). The rail behaves like the old "locked" rail: it never opens by itself, and each icon shows its name as a tooltip. The old `lockRail` / `unlockRail` strings are unused but kept (existing keys are frozen). The `marjea_app_sidebar_lock` flag in localStorage is no longer read.
- Selected tab counts (`.hp-sh-n`) take the tab's ink, so the number shows on the filled pill in the light theme (`responsive.css`).

## Simplified cards (documents + timeline)
- Document cards (`Vault.tsx` `DocCard`) show the icon, title, date and the ⋯ menu only. Clicking a card opens a details drawer (type, source, date, "to review" notice, AI failure notice, open original / review suggestions / edit). The old type line, "N to review" pill, red failure notice and provider text are gone from the card.
- Timeline cards (`PatientTimeline.tsx`) show date, title and the "show source" button only. Kind, notes, origin, "confirmed" mark, certainty pill and its help text moved into `EventFacts` (inline expansion on narrow screens) and into the side panel (wide screens; the certainty note is shown there as plain text). No event-level data or strings changed.
- New strings (document drawer labels `infoTitle/infoType/infoFrom/infoDate`) are in `i18n/health.ts` ar + en; add them to `COPY-INVENTED.md` if you track them.

## Back button and period dropdown (timeline)
- After a period is chosen, the timeline page head has a "Back" button that returns to the period picker (or to the previous page when the list was opened from Today with `?select=1`). It resets the visit-selection mode.
- The four ready-made period chips (today / 7 days / 3 months / this year) are one dropdown ("Ready-made periods") in the picker footer; it shows the matching preset when the dates match one.
- Undo already exists as a toast for deleting documents, symptoms and record entries. Deleting a visit prep has no undo because the backend has no restore endpoint (backend is read-only here).

## Quiet cards on the other pages
- Visits (`Visits.tsx`): upcoming, past and preparation cards lost their pills and the "next" badge; the preparation status (draft / approved) is plain text in the sub line.
- Health file (`Profile.tsx`): severity and status are part of the details line instead of coloured pills.
- Sharing (`Sharing.tsx`): the status pill is plain text in the sub line.
- Period picker: the ready-made periods dropdown sits in the header row beside year / month / day (168px), and the "show timeline" button wraps and spans the row on phones.
