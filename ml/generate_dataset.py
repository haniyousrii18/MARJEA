#!/usr/bin/env python3
"""
Generates the synthetic document-classification dataset for Marjea's local document classifier.

Every document is TEMPLATE-GENERATED from original sentence patterns written for this project, with
randomised slots (synthetic names, dates, facilities, values, medicines). No real patient data, no copied
text from any real document. Labels are the DOCUMENT_TYPES already defined in
backend/src/services/ai/types.ts (minus 'unreadable', which is a fallback state, not a learnable class).

Output: data/train.jsonl, data/val.jsonl, data/test.jsonl — each line {"text": ..., "label": ..., "lang": ...}
Splits are stratified by (label, lang) with a fixed seed, so runs are reproducible.
"""
import json
import random
from pathlib import Path

random.seed(20261210)

OUT = Path(__file__).parent / "data"

NAMES_AR = ["محمد المنصور", "فاطمة الزهراء", "أحمد الشمري", "نورة القحطاني", "خالد العتيبي", "سارة الحربي", "عمر فاروق", "ليلى حسن", "يوسف إبراهيم", "مريم خليل"]
NAMES_EN = ["Mohammed Al-Mansoor", "Fatima Al-Zahra", "Ahmed Al-Shammari", "Noura Al-Qahtani", "Khaled Al-Otaibi", "Sarah Al-Harbi", "Omar Farouk", "Laila Hassan", "Youssef Ibrahim", "Mariam Khalil"]
DOCTORS_AR = ["د. فيصل الشمري", "د. ريم العتيبي", "د. سامي حداد", "د. هالة منصور"]
DOCTORS_EN = ["Dr. Faisal Al-Shammari", "Dr. Reem Al-Otaibi", "Dr. Sami Haddad", "Dr. Hala Mansour"]
FACILITIES_AR = ["مركز النور الطبي", "مستشفى المدينة العام", "مختبر الشفاء للتحاليل", "مجمع الحياة الطبي", "مستشفى الجامعة"]
FACILITIES_EN = ["Al-Noor Medical Center", "City General Hospital", "Al-Shifa Laboratory", "Al-Hayat Medical Complex", "University Hospital"]
MEDS = ["Metformin 500mg", "Amlodipine 5mg", "Atorvastatin 20mg", "Omeprazole 20mg", "Losartan 50mg", "Aspirin 100mg", "Salbutamol inhaler", "Insulin glargine 10 units"]
MEDS_AR = ["ميتفورمين 500 ملغ", "أملوديبين 5 ملغ", "أتورفاستاتين 20 ملغ", "أوميبرازول 20 ملغ", "لوسارتان 50 ملغ", "أسبرين 100 ملغ", "بخاخ سالبوتامول", "إنسولين غلارجين 10 وحدات"]


def date(rng):
    return f"{rng.randint(2023, 2026)}-{rng.randint(1, 12):02d}-{rng.randint(1, 28):02d}"


def num(rng, lo, hi, dec=0):
    v = rng.uniform(lo, hi)
    return f"{v:.{dec}f}"


# Each builder returns one document text. Builders take (rng, lang) and mix several phrasing templates.
def lab_report(rng, lang):
    tests_en = [f"Hemoglobin {num(rng, 11, 17, 1)} g/dL (ref 13.5-17.5)", f"Glucose fasting {num(rng, 70, 180)} mg/dL (ref 70-99)",
                f"HbA1c {num(rng, 4.8, 9.5, 1)} % (ref < 5.7)", f"Creatinine {num(rng, 0.6, 1.8, 2)} mg/dL (ref 0.7-1.3)",
                f"Cholesterol total {num(rng, 140, 280)} mg/dL (ref < 200)", f"WBC {num(rng, 3.5, 13, 1)} x10^9/L (ref 4.0-11.0)",
                f"Platelets {num(rng, 120, 420)} x10^9/L (ref 150-400)", f"ALT {num(rng, 10, 90)} U/L (ref < 41)"]
    tests_ar = [f"الهيموغلوبين {num(rng, 11, 17, 1)} غ/دل (المرجع 13.5-17.5)", f"سكر صائم {num(rng, 70, 180)} ملغ/دل (المرجع 70-99)",
                f"الهيموغلوبين السكري {num(rng, 4.8, 9.5, 1)}٪ (المرجع < 5.7)", f"الكرياتينين {num(rng, 0.6, 1.8, 2)} ملغ/دل (المرجع 0.7-1.3)",
                f"الكولسترول الكلي {num(rng, 140, 280)} ملغ/دل (المرجع < 200)", f"كريات الدم البيضاء {num(rng, 3.5, 13, 1)} (المرجع 4.0-11.0)"]
    if lang == "en":
        rows = "\n".join(rng.sample(tests_en, rng.randint(3, 5)))
        return rng.choice([
            f"Laboratory Report\n{rng.choice(FACILITIES_EN)}\nPatient: {rng.choice(NAMES_EN)}\nDate: {date(rng)}\nResults:\n{rows}\nVerified by the laboratory. This report is for the requesting physician.",
            f"LAB RESULTS — {rng.choice(FACILITIES_EN)}\nName: {rng.choice(NAMES_EN)} | Collected: {date(rng)}\n{rows}\nReference ranges shown in brackets. End of report.",
            f"Medical Laboratory — Final Report\nPatient {rng.choice(NAMES_EN)}, sample received {date(rng)}.\nTest results:\n{rows}\nAll samples were analysed under internal quality control.",
        ])
    rows = "\n".join(rng.sample(tests_ar, rng.randint(3, 5)))
    return rng.choice([
        f"تقرير مختبر\n{rng.choice(FACILITIES_AR)}\nالمريض: {rng.choice(NAMES_AR)}\nالتاريخ: {date(rng)}\nالنتائج:\n{rows}\nتم التحقق من النتائج مخبرياً. هذا التقرير موجه للطبيب الطالب.",
        f"نتائج التحاليل المخبرية — {rng.choice(FACILITIES_AR)}\nالاسم: {rng.choice(NAMES_AR)} | تاريخ السحب: {date(rng)}\n{rows}\nالقيم المرجعية موضحة بين الأقواس. انتهى التقرير.",
        f"مختبر طبي — تقرير نهائي\nالمريض {rng.choice(NAMES_AR)}، استُلمت العينة بتاريخ {date(rng)}.\nنتائج الفحوصات:\n{rows}\nحُللت جميع العينات وفق ضوابط الجودة الداخلية.",
    ])


def imaging_report(rng, lang):
    studies_en = [("Chest X-ray", "lungs are clear, heart size normal, no pleural effusion"), ("MRI brain", "no acute infarct, no mass lesion, ventricles normal"),
                  ("Ultrasound abdomen", "liver normal in size and echotexture, gallbladder contains no stones"), ("CT abdomen and pelvis", "no free fluid, appendix not dilated, no obstructive lesion"),
                  ("X-ray right knee", "no fracture seen, joint spaces preserved, mild degenerative changes"), ("Mammogram", "no suspicious mass or microcalcification identified")]
    studies_ar = [("أشعة سينية على الصدر", "الرئتان صافيتان وحجم القلب طبيعي ولا يوجد انصباب جنبي"), ("رنين مغناطيسي على المخ", "لا توجد جلطة حادة ولا كتل، والبطينات طبيعية"),
                  ("موجات فوق صوتية على البطن", "الكبد طبيعي الحجم والصدى، والمرارة خالية من الحصوات"), ("أشعة مقطعية على البطن والحوض", "لا يوجد سائل حر، والزائدة غير متسعة، ولا انسداد"),
                  ("أشعة سينية على الركبة اليمنى", "لا يوجد كسر، والمسافات المفصلية محفوظة، وتغيرات تنكسية بسيطة"), ("تصوير الثدي الشعاعي", "لا توجد كتلة مشبوهة أو تكلسات دقيقة")]
    if lang == "en":
        study, finding = rng.choice(studies_en)
        return rng.choice([
            f"Radiology Report — {study}\n{rng.choice(FACILITIES_EN)}\nPatient: {rng.choice(NAMES_EN)}\nDate: {date(rng)}\nFindings: {finding}.\nImpression: as described above. Reported by {rng.choice(DOCTORS_EN)}, Consultant Radiologist.",
            f"IMAGING REPORT\nExamination: {study}\nClinical history: follow-up.\nTechnique: standard protocol.\nFindings: {finding}.\nConclusion: no urgent abnormality requiring immediate action. {rng.choice(DOCTORS_EN)}.",
        ])
    study, finding = rng.choice(studies_ar)
    return rng.choice([
        f"تقرير أشعة — {study}\n{rng.choice(FACILITIES_AR)}\nالمريض: {rng.choice(NAMES_AR)}\nالتاريخ: {date(rng)}\nالنتائج: {finding}.\nالانطباع: كما هو موصوف أعلاه. حرّره {rng.choice(DOCTORS_AR)}، استشاري الأشعة.",
        f"تقرير تصوير طبي\nالفحص: {study}\nالتاريخ المرضي: متابعة.\nالنتائج: {finding}.\nالخلاصة: لا توجد علامات مقلقة تستدعي إجراءً فورياً. {rng.choice(DOCTORS_AR)}.",
    ])


def prescription(rng, lang):
    if lang == "en":
        meds = "\n".join(f"{i+1}. {m} — {rng.choice(['once daily', 'twice daily', 'three times daily', 'at bedtime', 'before meals'])} for {rng.choice(['7 days', '14 days', '1 month', '3 months', '5 days'])}" for i, m in enumerate(rng.sample(MEDS, rng.randint(1, 3))))
        return rng.choice([
            f"Prescription\n{rng.choice(FACILITIES_EN)}\nPatient: {rng.choice(NAMES_EN)}\nDate: {date(rng)}\nRx:\n{meds}\nPrescriber: {rng.choice(DOCTORS_EN)} (signature and stamp)",
            f"MEDICAL PRESCRIPTION\nName: {rng.choice(NAMES_EN)} | Date: {date(rng)}\n{meds}\nInstructions: take exactly as directed; do not share this medicine. {rng.choice(DOCTORS_EN)}.",
        ])
    meds = "\n".join(f"{i+1}. {m} — {rng.choice(['مرة يومياً', 'مرتين يومياً', 'ثلاث مرات يومياً', 'قبل النوم', 'قبل الأكل'])} لمدة {rng.choice(['7 أيام', '14 يوماً', 'شهر', '3 أشهر', '5 أيام'])}" for i, m in enumerate(rng.sample(MEDS_AR, rng.randint(1, 3))))
    return rng.choice([
        f"روشتة طبية\n{rng.choice(FACILITIES_AR)}\nالمريض: {rng.choice(NAMES_AR)}\nالتاريخ: {date(rng)}\nالأدوية:\n{meds}\nالطبيب المعالج: {rng.choice(DOCTORS_AR)} (التوقيع والختم)",
        f"وصفة طبية\nالاسم: {rng.choice(NAMES_AR)} | التاريخ: {date(rng)}\n{meds}\nتعليمات: يؤخذ الدواء كما هو موصوف تماماً ولا يُشارك مع الغير. {rng.choice(DOCTORS_AR)}.",
    ])


def discharge_summary(rng, lang):
    if lang == "en":
        return rng.choice([
            f"Discharge Summary\n{rng.choice(FACILITIES_EN)}\nPatient: {rng.choice(NAMES_EN)}\nAdmitted: {date(rng)} | Discharged: {date(rng)}\nAdmitting diagnosis: {rng.choice(['pneumonia', 'appendicitis', 'cellulitis of the leg', 'acute gastroenteritis'])}.\nCourse: the patient was treated with intravenous antibiotics and fluids and improved steadily.\nDischarge condition: stable, afebrile, ambulant.\nDischarge medication: {rng.choice(MEDS)}.\nFollow-up: clinic review in {rng.choice(['one week', 'two weeks', 'one month'])}. {rng.choice(DOCTORS_EN)}.",
            f"HOSPITAL DISCHARGE REPORT\nName: {rng.choice(NAMES_EN)}\nReason for admission: {rng.choice(['chest infection', 'abdominal pain under observation', 'uncontrolled blood sugar'])}.\nProcedures: none / as documented in the chart.\nOutcome: recovered and discharged home in good condition.\nPlan: continue medication as listed, return if fever or worsening pain. Signed {rng.choice(DOCTORS_EN)}.",
        ])
    return rng.choice([
        f"تقرير خروج من المستشفى\n{rng.choice(FACILITIES_AR)}\nالمريض: {rng.choice(NAMES_AR)}\nتاريخ الدخول: {date(rng)} | تاريخ الخروج: {date(rng)}\nتشخيص الدخول: {rng.choice(['التهاب رئوي', 'التهاب زائدة دودية', 'التهاب نسيج خلوي بالساق', 'نزلة معوية حادة'])}.\nسير العلاج: عولج المريض بمضادات حيوية وريدية وسوائل وتحسّن تدريجياً.\nحالة الخروج: مستقرة وبلا حمى وقادر على المشي.\nأدوية الخروج: {rng.choice(MEDS_AR)}.\nالمتابعة: مراجعة العيادة بعد {rng.choice(['أسبوع', 'أسبوعين', 'شهر'])}. {rng.choice(DOCTORS_AR)}.",
        f"ملخص خروج\nالاسم: {rng.choice(NAMES_AR)}\nسبب الدخول: {rng.choice(['عدوى صدرية', 'ألم بطن تحت الملاحظة', 'سكر غير منضبط'])}.\nالنتيجة: تعافى المريض وخرج إلى المنزل بحالة جيدة.\nالخطة: الاستمرار على الأدوية المذكورة والعودة عند حدوث حمى أو ازدياد الألم. التوقيع {rng.choice(DOCTORS_AR)}.",
    ])


def clinical_note(rng, lang):
    if lang == "en":
        return rng.choice([
            f"Clinic Note\n{rng.choice(FACILITIES_EN)}\nPatient: {rng.choice(NAMES_EN)} | Date: {date(rng)}\nHistory: {rng.choice(['three days of cough and low-grade fever', 'intermittent headache for two weeks', 'knee pain on climbing stairs for a month'])}.\nExamination: chest clear, throat mildly congested, vital signs stable.\nAssessment: likely viral upper respiratory infection.\nPlan: reassurance, fluids, symptomatic treatment, review if not improving in five days. {rng.choice(DOCTORS_EN)}.",
            f"OUTPATIENT NOTE\nName: {rng.choice(NAMES_EN)}\nComplaint: {rng.choice(['back pain after lifting', 'recurrent heartburn', 'tiredness and poor sleep'])}.\nExamination findings documented. Impression and management discussed with the patient; written advice given. Next review as needed. {rng.choice(DOCTORS_EN)}.",
        ])
    return rng.choice([
        f"مذكرة عيادة\n{rng.choice(FACILITIES_AR)}\nالمريض: {rng.choice(NAMES_AR)} | التاريخ: {date(rng)}\nالقصة: {rng.choice(['سعال وحمى خفيفة منذ ثلاثة أيام', 'صداع متقطع منذ أسبوعين', 'ألم بالركبة عند صعود الدرج منذ شهر'])}.\nالفحص: الصدر صافي، احتقان بسيط بالحلق، والعلامات الحيوية مستقرة.\nالتقييم: غالباً عدوى فيروسية بالجهاز التنفسي العلوي.\nالخطة: طمأنة وسوائل وعلاج للأعراض والمراجعة إن لم تتحسن خلال خمسة أيام. {rng.choice(DOCTORS_AR)}.",
        f"مذكرة عيادة خارجية\nالاسم: {rng.choice(NAMES_AR)}\nالشكوى: {rng.choice(['ألم بالظهر بعد حمل ثقيل', 'حموضة متكررة', 'إرهاق ونوم متقطع'])}.\nتم توثيق نتائج الفحص، ونوقش الانطباع والخطة مع المريض وأُعطي نصائح مكتوبة. المراجعة عند الحاجة. {rng.choice(DOCTORS_AR)}.",
    ])


def referral(rng, lang):
    if lang == "en":
        return rng.choice([
            f"Referral Letter\nDate: {date(rng)}\nDear Colleague,\nPlease see {rng.choice(NAMES_EN)}, referred to your {rng.choice(['cardiology', 'orthopaedics', 'dermatology', 'neurology'])} clinic for assessment of {rng.choice(['recurrent chest discomfort on exertion', 'persistent knee swelling', 'a changing skin lesion', 'episodes of dizziness'])}.\nRelevant history and current medication are attached. Thank you for your opinion and management.\nYours sincerely, {rng.choice(DOCTORS_EN)}, {rng.choice(FACILITIES_EN)}.",
            f"MEDICAL REFERRAL\nFrom: {rng.choice(DOCTORS_EN)} | To: {rng.choice(['Endocrinology', 'Ophthalmology', 'ENT', 'Gastroenterology'])} Department\nPatient: {rng.choice(NAMES_EN)}\nReason for referral: {rng.choice(['poorly controlled diabetes despite treatment', 'reduced vision in the left eye', 'recurrent sinus infections', 'persistent abdominal pain'])}.\nPlease assess and advise. Reports will be shared with the patient file.",
        ])
    return rng.choice([
        f"خطاب إحالة\nالتاريخ: {date(rng)}\nزميلنا العزيز،\nنرجو تقييم المريض {rng.choice(NAMES_AR)} في عيادة {rng.choice(['القلب', 'العظام', 'الجلدية', 'المخ والأعصاب'])} لديكم بشأن {rng.choice(['انزعاج صدري متكرر مع المجهود', 'تورم مستمر بالركبة', 'آفة جلدية متغيرة', 'نوبات دوخة'])}.\nمرفق التاريخ المرضي ذو الصلة والأدوية الحالية. شاكرين لكم رأيكم وخطة التدبير.\nوتفضلوا بقبول فائق الاحترام، {rng.choice(DOCTORS_AR)}، {rng.choice(FACILITIES_AR)}.",
        f"إحالة طبية\nمن: {rng.choice(DOCTORS_AR)} | إلى: قسم {rng.choice(['الغدد الصماء', 'العيون', 'الأنف والأذن', 'الجهاز الهضمي'])}\nالمريض: {rng.choice(NAMES_AR)}\nسبب الإحالة: {rng.choice(['سكري غير منضبط رغم العلاج', 'ضعف نظر بالعين اليسرى', 'التهابات جيوب متكررة', 'ألم بطن مستمر'])}.\nنرجو التقييم وإبداء الرأي، وستُحفظ التقارير في ملف المريض.",
    ])


def vaccination_record(rng, lang):
    vaccines_en = ["Influenza vaccine", "COVID-19 vaccine (booster)", "Tetanus toxoid (Td)", "Hepatitis B vaccine, dose 2 of 3", "MMR vaccine", "Pneumococcal vaccine"]
    vaccines_ar = ["لقاح الإنفلونزا", "لقاح كورونا (جرعة تنشيطية)", "لقاح الكزاز", "لقاح التهاب الكبد ب، الجرعة 2 من 3", "لقاح الحصبة والنكاف والحصبة الألمانية", "لقاح المكورات الرئوية"]
    if lang == "en":
        return rng.choice([
            f"Vaccination Record\n{rng.choice(FACILITIES_EN)}\nName: {rng.choice(NAMES_EN)}\nVaccine: {rng.choice(vaccines_en)}\nDate given: {date(rng)} | Batch no: {rng.choice(['B', 'L', 'V'])}{rng.randint(10000, 99999)}\nSite: {rng.choice(['left deltoid', 'right deltoid'])}\nGiven by: clinic nurse. Next dose: {rng.choice(['due in one month', 'annual', 'not applicable'])}.",
            f"IMMUNISATION CARD\nPatient: {rng.choice(NAMES_EN)}\n{rng.choice(vaccines_en)} administered on {date(rng)}, lot {rng.randint(1000, 9999)}-{rng.choice(['A', 'B', 'C'])}.\nNo adverse reaction observed during the 15-minute observation period.",
        ])
    return rng.choice([
        f"سجل تطعيم\n{rng.choice(FACILITIES_AR)}\nالاسم: {rng.choice(NAMES_AR)}\nاللقاح: {rng.choice(vaccines_ar)}\nتاريخ الإعطاء: {date(rng)} | رقم التشغيلة: {rng.randint(10000, 99999)}\nالموضع: {rng.choice(['العضلة الدالية اليسرى', 'العضلة الدالية اليمنى'])}\nأعطاه: تمريض العيادة. الجرعة التالية: {rng.choice(['بعد شهر', 'سنوياً', 'لا ينطبق'])}.",
        f"بطاقة تحصين\nالمريض: {rng.choice(NAMES_AR)}\nأُعطي {rng.choice(vaccines_ar)} بتاريخ {date(rng)}، تشغيلة رقم {rng.randint(1000, 9999)}.\nلم تُلاحظ أي أعراض جانبية خلال فترة الملاحظة (15 دقيقة).",
    ])


def administrative(rng, lang):
    if lang == "en":
        return rng.choice([
            f"Invoice\n{rng.choice(FACILITIES_EN)}\nInvoice no: INV-{rng.randint(10000, 99999)} | Date: {date(rng)}\nBilled to: {rng.choice(NAMES_EN)}\nConsultation fee: {rng.choice(['150', '200', '250'])} | Laboratory services: {rng.choice(['0', '120', '340'])}\nTotal due: {rng.choice(['270', '390', '520'])} — Payment method: {rng.choice(['card', 'cash', 'insurance'])}. Thank you.",
            f"Appointment Confirmation\nDear {rng.choice(NAMES_EN)}, your appointment at {rng.choice(FACILITIES_EN)} is confirmed for {date(rng)} at {rng.randint(8, 18)}:00 with {rng.choice(DOCTORS_EN)}.\nPlease arrive 15 minutes early and bring your ID and insurance card. To reschedule, call reception.",
            f"Insurance Claim Form\nClaimant: {rng.choice(NAMES_EN)} | Policy no: {rng.randint(100000, 999999)}\nProvider: {rng.choice(FACILITIES_EN)} | Service date: {date(rng)}\nTotal claimed: {rng.choice(['450', '780', '1200'])}. Supporting documents attached. Signature of claimant below.",
        ])
    return rng.choice([
        f"فاتورة\n{rng.choice(FACILITIES_AR)}\nرقم الفاتورة: INV-{rng.randint(10000, 99999)} | التاريخ: {date(rng)}\nالاسم: {rng.choice(NAMES_AR)}\nرسوم الكشف: {rng.choice(['150', '200', '250'])} | خدمات المختبر: {rng.choice(['0', '120', '340'])}\nالإجمالي المستحق: {rng.choice(['270', '390', '520'])} — طريقة الدفع: {rng.choice(['بطاقة', 'نقداً', 'تأمين'])}. شكراً لكم.",
        f"تأكيد موعد\nعزيزي {rng.choice(NAMES_AR)}، تم تأكيد موعدك في {rng.choice(FACILITIES_AR)} بتاريخ {date(rng)} الساعة {rng.randint(8, 18)}:00 مع {rng.choice(DOCTORS_AR)}.\nيرجى الحضور قبل الموعد بـ15 دقيقة وإحضار الهوية وبطاقة التأمين. لتغيير الموعد اتصل بالاستقبال.",
        f"نموذج مطالبة تأمين\nاسم المطالب: {rng.choice(NAMES_AR)} | رقم الوثيقة: {rng.randint(100000, 999999)}\nمقدم الخدمة: {rng.choice(FACILITIES_AR)} | تاريخ الخدمة: {date(rng)}\nإجمالي المطالبة: {rng.choice(['450', '780', '1200'])}. المستندات الداعمة مرفقة. توقيع المطالب أدناه.",
    ])


def other(rng, lang):
    if lang == "en":
        return rng.choice([
            f"Patient Education Leaflet — Healthy Eating\nEating a balanced diet with vegetables, fruit, whole grains and lean protein supports long-term health. Drink water instead of sugary drinks, limit salt and processed food, and keep regular meal times. This leaflet is general information and does not replace advice from your own doctor or dietitian.",
            f"Clinic Newsletter — Winter Opening Hours\nOur clinics will open from 8:00 to 20:00 during the winter season, with the pharmacy closing at 22:00. Flu vaccination is available without an appointment at the main branch. We wish all our patients a healthy season.",
            f"General Consent Information Sheet\nThis sheet explains, in general terms, how health information is recorded and shared with your consent, your right to access your file, and how to ask for corrections. Please read it before your first visit and ask reception if anything is unclear.",
        ])
    return rng.choice([
        f"نشرة تثقيف صحي — الأكل الصحي\nيدعم الغذاء المتوازن الغني بالخضار والفواكه والحبوب الكاملة والبروتين الخفيف الصحة على المدى الطويل. اشرب الماء بدلاً من المشروبات المحلاة، وقلّل الملح والأطعمة المصنّعة، وحافظ على مواعيد منتظمة للوجبات. هذه النشرة معلومات عامة ولا تغني عن نصيحة طبيبك أو أخصائي التغذية المتابع لك.",
        f"نشرة المركز — مواعيد العمل الشتوية\nتعمل عياداتنا من الساعة 8:00 حتى 20:00 خلال موسم الشتاء، وتغلق الصيدلية الساعة 22:00. يتوفر تطعيم الإنفلونزا دون موعد في الفرع الرئيسي. نتمنى لجميع مرضانا موسماً صحياً.",
        f"ورقة معلومات عامة عن الموافقة\nتوضح هذه الورقة بشكل عام كيفية تسجيل المعلومات الصحية ومشاركتها بموافقتك، وحقك في الاطلاع على ملفك، وكيفية طلب التصحيحات. يرجى قراءتها قبل زيارتك الأولى وسؤال الاستقبال إن كان أي شيء غير واضح.",
    ])


BUILDERS = {
    "lab_report": lab_report,
    "imaging_report": imaging_report,
    "prescription": prescription,
    "discharge_summary": discharge_summary,
    "clinical_note": clinical_note,
    "referral": referral,
    "vaccination_record": vaccination_record,
    "administrative": administrative,
    "other": other,
}

PER_CLASS_PER_LANG = 36  # 9 classes x 2 languages x 36 = 648 documents

def main():
    rng = random.Random(20261210)
    rows = []
    for label, builder in BUILDERS.items():
        for lang in ("ar", "en"):
            for _ in range(PER_CLASS_PER_LANG):
                rows.append({"text": builder(rng, lang), "label": label, "lang": lang})
    rng.shuffle(rows)
    # Stratified split by (label, lang): 70% train / 15% val / 15% test
    from collections import defaultdict
    groups = defaultdict(list)
    for r in rows:
        groups[(r["label"], r["lang"])].append(r)
    splits = {"train": [], "val": [], "test": []}
    for key, items in sorted(groups.items()):
        n = len(items)
        n_test = max(1, round(n * 0.15))
        n_val = max(1, round(n * 0.15))
        splits["test"].extend(items[:n_test])
        splits["val"].extend(items[n_test:n_test + n_val])
        splits["train"].extend(items[n_test + n_val:])
    OUT.mkdir(parents=True, exist_ok=True)
    for name, items in splits.items():
        rng.shuffle(items)
        with open(OUT / f"{name}.jsonl", "w", encoding="utf-8") as f:
            for r in items:
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
        print(f"{name}: {len(items)}")
    print(f"total: {len(rows)} documents, {len(BUILDERS)} classes x 2 languages")


if __name__ == "__main__":
    main()
