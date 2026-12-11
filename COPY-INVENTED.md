# Copy accounting

Every user-facing string this redesign added, and every place a mockup's wording
differs from the dictionary. Nothing existing was changed.

## Added keys

| Key | Screen | Arabic | English | Source |
| --- | --- | --- | --- | --- |
| health.home.strip.title | Home | المساعد يقدر يعمل معاك | What the assistant can do with you | mockup 20 (the brief writes «يبدأ يعمل معاك», the mockup reads «يقدر يعمل معاك»; see Ambiguities) |
| health.home.strip.question | Home | جهّز سؤال للدكتورة | Prepare a question for the doctor | mockup 20 |
| health.home.strip.summarize | Home | لخّص آخر تحليل | Summarise the latest result | mockup 20 |
| health.home.strip.compare | Home | قارن نتيجة بتحليل قديم | Compare a result with an older one | mockup 20 |
| health.home.strip.missing | Home | إيه المستندات الناقصة؟ | Which documents are missing? | mockup 20 |
| health.vault.docMenu | Documents | خيارات المستند | Document options | brief 4.7 (aria-label of the card menu) |
| health.profile.entryMenu | Patient file | خيارات السجل | Entry options | aria-label of the row menu |
| health.visits.past | Visits | زيارات سابقة | Past visits | mockup 16 |
| health.visits.pastEmpty | Visits | لا توجد زيارات سابقة. | No past visits. | empty state the mockups do not draw |
| health.visits.noSummary | Visits | بدون ملخص | No summary | mockup 16 |
| health.home.priority.visit | Home | زيارتك الجاية | Your next visit | mockup 20 |
| health.home.priority.result | Home | نتيجة محتاجة مراجعة | A result to review | mockup 20 |
| health.home.priority.refill | Home | دوا هيتخلص | A medicine is running out | mockup 20 |

## Proposed renames, not applied

| Key | Current value | Mockup's value | Screen | Mockup |
| --- | --- | --- | --- | --- |
| nav.items.patientProfile | ملفي الصحي | ملفي الطبي | sidebar | 01 |
| nav.items.patientTimeline | الخط الزمني | التايم لين | sidebar | 01 |
| nav.items.patientVisits | الزيارات وتجهيزها | الزيارات | sidebar | 01 |

## Ambiguities

| Screen | Where | What is unclear | What I used |
| --- | --- | --- | --- |
| Home | strip title | Brief says «يبدأ يعمل معاك», mockup 20 reads «يقدر يعمل معاك» | the mockup's wording |
| Home | score ring | Brief describes a ring; mockup 20 shows three priority cards and no ring | priority cards built, no ring |
| Home | priority cards | Mockup cards show «منخفض» and «باقي 6 أيام»; the record has a certainty flag and a refill date, not a low/high value | the flag word from the existing `tl.certainty` copy |

## Timeline period picker (added after the mockup review)

New keys under `health.tl.period` (ar and en): `pick`, `subtitle`, `by.{year,month,day}`, `prevYear`, `nextYear`, `prevMonth`, `nextMonth`, `quickLabel`, `quick.{today,d7,thisYear}`, `show`, `edit`, `count`, `emptyTitle`, `openLatest`, `shareVisit`.
Reused unchanged: `tl.filters.range`, `tl.filters.quick.m3`, `tl.source.open`, `tl.panel.empty`, `home.addDocument` (the mockup says «رفع مستند»; the existing wording is kept), `common.filters.from/to`.

## Regrouped file and library
`health.vault.groups.{tests,reports,other}`, `health.profile.groups.{meds,tests,reports,other}`, `health.profile.fromDocs`, `health.profile.openInDocs`, `health.profile.docsEmpty` (ar and en). The old `profile.tabs.*` labels stay in use as the kind names inside a group.


- `health.home.stat.{visit,meds,review,documents,none}`, `health.home.profileTitle`, `health.home.openProfile`, `health.home.calendarTitle` — labels of the dashboard's number tiles, profile card and calendar (ar + en).
- `health.home.cal.*` — calendar labels and the appointment dialog (prev/next month, type, place, time, notes, required-before text, prepare button).
