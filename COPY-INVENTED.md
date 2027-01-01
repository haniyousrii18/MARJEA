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

## Landing redesign (2027-01)

All under `landing.home.*` in `i18n/translations.ts`. The wording comes from the approved previews in `design-previews/landing-weave/`; the people, medicines and dates are illustrative.

| Key | Arabic | English |
| --- | --- | --- |
| landing.home.docs | ['تقرير طبي', 'تحليل دم', 'روشتة', 'أشعة', 'موعد'] | ['Report', 'Blood test', 'Prescription', 'Imaging', 'Visit'] |
| landing.home.doctorView | 'ما يراه الطبيب' | 'Doctor's view' |
| landing.home.readOnly | 'للقراءة فقط' | 'Read-only' |
| landing.home.doctorRows | ['ملخص الزيارة', 'تحليل دم', 'الأدوية', 'تقرير طبي'] | ['Visit summary', 'Blood test', 'Medicines', 'Report'] |
| landing.home.shareTitle | 'أنت تشارك، وطبيبك يقرأ فقط' | 'You share, your doctor only reads' |
| landing.home.shareSub | 'بدون تطبيق أو حساب · بيانات توضيحية' | 'No app or account · illustrative data' |
| landing.home.shareAlt | 'ملفاتك الطبية تتجمع في رمز QR مؤقت، ويفتح طبيبك منه ملخصًا للقراءة فقط' | 'Your medical files gather into a temporary QR code, and your doctor opens a read-only summary from it' |
| landing.home.fromMemory | 'من الذاكرة' | 'From memory' |
| landing.home.withNaseej | 'مع نسيج' | 'With Naseej' |
| landing.home.samples | 'أمثلة توضيحية' | 'Illustrative examples' |
| landing.home.ghosts | ['هل بدأ منذ أسبوعين… أم منذ شهر؟', 'الحبة البيضاء… ما اسمها؟', 'هل كان يشتد صباحًا أم ليلًا؟', 'كان لدي سؤال مهم…'] | ['Did it start two weeks ago… or a month?', 'The white pill… what is it called?', 'Was it worse in the morning or at night?', 'I had an important question…'] |
| landing.home.dates | [['١٢ مارس', 'بداية الصداع'], ['٢٠ مارس', 'تحليل دم']] | [['12 Mar', 'Headache began'], ['20 Mar', 'Blood test']] |
| landing.home.meds | ['ميتفورمين ٥٠٠', 'فيتامين د'] | ['Metformin 500', 'Vitamin D'] |
| landing.home.allergy | 'حساسية: بنسلين' | 'Allergy: penicillin' |
| landing.home.symptoms | [['السبت', 'بدأ الصداع'], ['الاثنين', 'ظهر غثيان'], ['الأربعاء', 'دوخة عند الوقوف']] | [['Sat', 'Headache began'], ['Mon', 'Nausea'], ['Wed', 'Dizzy on standing']] |
| landing.home.questions | ['هل أستمر على الدواء؟', 'متى أعيد التحليل؟'] | ['Do I keep taking it?', 'When do I retest?'] |
| landing.home.timeline | 'خطك الزمني' | 'Your timeline' |
| landing.home.records | [['تحليل دم', 'بانتظار المراجعة'], ['دواء مسجَّل', '✓ مؤكَّد'], ['صداع', 'كتبتَه بنفسك'], ['تقرير أشعة', 'من مستند']] | [['Blood test', 'Needs review'], ['Recorded medicine', '✓ Confirmed'], ['Headache', 'Written by you'], ['X-ray report', 'From a document']] |
| landing.home.summary | 'ملخص الزيارة' | 'Visit summary' |
| landing.home.summaryRows | ['سبب الزيارة: صداع متكرر', 'منذ: أسبوعين، ويزيد مساءً', 'الأدوية: مسكن عند الحاجة', 'سؤالي: هل له علاقة بالنوم؟'] | ['Reason: recurring headache', 'Since: two weeks, worse at night', 'Medicines: pain relief as needed', 'My question: is it my sleep?'] |
| landing.home.approve | 'اعتمد الملخص' | 'Approve summary' |
| landing.home.shareWhat | 'ما الذي تشاركه؟' | 'What will you share?' |
| landing.home.included | ['الملخص المعتمد', 'تحليل دم'] | ['Approved summary', 'Blood test'] |
| landing.home.excluded | 'باقي سجلك' | 'The rest of your record' |
| landing.home.durations | ['ساعة', 'يوم', '٧ أيام'] | ['1 hour', '1 day', '7 days'] |
| landing.home.makeCode | 'أنشئ الرمز' | 'Create code' |
| landing.home.opensReadOnly | 'يُفتح للقراءة فقط' | 'Opens read-only' |
| landing.home.viewsTitle | 'ملخص واحد، وقرارك أنت' | 'One summary, your decision' |
| landing.home.viewsLead | 'الملخص نفسه يعني شيئًا مختلفًا لكل طرف. اختر من ينظر إليه.' | 'The same summary means something different to each side. Choose who is looking.' |
| landing.home.viewsTabs | 'من ينظر إلى الملخص' | 'Who is looking at the summary' |
| landing.home.patient | 'المريض' | 'Patient' |
| landing.home.doctor | 'الطبيب' | 'Doctor' |
| landing.home.approved | '✓ اعتمدتَه بنفسك' | '✓ Approved by you' |
| landing.home.patientTitle | 'تختار ما تشاركه ومدته' | 'You choose what to share, and for how long' |
| landing.home.patientBody | 'تختار المستندات المرفقة ومدة صلاحية الرابط، من ساعة إلى سبعة أيام، وهل يظهر اسمك. وترى ما سيُشارك قبل أن تؤكد.' | 'You pick the attached documents and how long the link lasts, from one hour to seven days, and whether your name appears. You see what will be shared before you confirm.' |
| landing.home.patientNext | 'الخطوة التالية: أرِ الطبيب رمز QR' | 'Next: show your doctor the QR code' |
| landing.home.doctorTitle | 'يقرأ ما وافقتَ عليه فقط' | 'Reads only what you approved' |
| landing.home.doctorBody | 'يمسح الرمز فيفتح الملخص الذي اعتمدتَه على هاتفه، للقراءة فقط ودون تطبيق أو حساب.' | 'The doctor scans the code and opens the summary you approved on their phone, read-only, with no app or account.' |
| landing.home.doctorNext | 'وتلغي الرمز متى شئت.' | 'You can revoke the code whenever you like.' |
| landing.home.sheetRows | ['سبب الزيارة: صداع متكرر', 'الأدوية: مسكن عند الحاجة', 'المرفقات: تحليل دم', 'ينتهي الرابط خلال ٢٤ ساعة'] | ['Reason: recurring headache', 'Medicines: pain relief as needed', 'Attached: blood test', 'Link ends in 24 hours'] |
| landing.home.log | [['فُتح الرابط', '١٠:١٢ ص'], ['فُتح الرابط', '١٠:٤٠ ص'], ['أُلغي الرابط', '١١:٠٠ ص']] | [['Link opened', '10:12'], ['Link opened', '10:40'], ['Link revoked', '11:00']] |
| landing.home.paperNames | ['تقرير', 'تحليل', 'روشتة', 'أشعة', 'موعد'] | ['Report', 'Lab test', 'Script', 'Imaging', 'Visit'] |
| landing.home.finalTitle | 'ابدأ سجلك قبل زيارتك القادمة' | 'Start your record before your next visit' |
| landing.home.month | 'أبريل' | 'April' |
| landing.home.day | '١٨' | '18' |
| landing.home.sampleDate | 'موعد توضيحي' | 'Sample date' |
| landing.home.ready | '✓ جاهز للزيارة' | '✓ Ready for your visit' |
