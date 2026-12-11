/**
 * Query expansion for the knowledge library: Egyptian-dialect words, colloquial lab names and abbreviations
 * mapped to the terms the library actually uses (Arabic + English). When a question contains a key, the
 * expansion terms are appended before embedding and keyword scoring, so "يعني ايه LDL" and "السكر التراكمي"
 * retrieve the lipids / HbA1c topics even though the patient never typed those words.
 * Keys are matched after Arabic normalization (see normalizeArabic in retrieve.ts), so they are stored
 * normalized: ة→ه, ى→ي, hamza forms folded, no diacritics.
 */
const SYNONYMS: Record<string, string> = {
  // Labs & abbreviations
  ldl: 'الكوليسترول الضار دهون الدم lipids cholesterol',
  hdl: 'الكوليسترول النافع دهون الدم lipids cholesterol',
  'الكوليسترول الضار': 'LDL دهون الدم lipids',
  'الكوليسترول النافع': 'HDL دهون الدم lipids',
  'دهون الدم': 'الكوليسترول الدهون الثلاثيه triglycerides lipids',
  'الدهون الثلاثيه': 'triglycerides دهون الدم lipids',
  الكوليسترول: 'cholesterol دهون الدم lipids LDL HDL',
  hba1c: 'السكر التراكمي الهيموغلوبين السكري glycated haemoglobin',
  'السكر التراكمي': 'HbA1c الهيموغلوبين السكري glycated',
  'التراكمي': 'HbA1c السكر التراكمي',
  cbc: 'صوره الدم الكامله الهيموغلوبين الصفائح complete blood count',
  'صوره الدم': 'CBC الهيموغلوبين كريات الدم complete blood count',
  'وظايف الكلي': 'الكرياتينين اليوريا kidney function creatinine',
  'وظائف الكلي': 'الكرياتينين اليوريا kidney function creatinine',
  الكرياتينين: 'creatinine وظائف الكلى eGFR',
  'وظايف الكبد': 'انزيمات الكبد liver function ALT AST',
  'وظائف الكبد': 'انزيمات الكبد liver function ALT AST',
  'تحليل البول': 'urine analysis البول',
  'فيتامين د': 'vitamin D',
  'فيتامين ب12': 'vitamin B12',
  b12: 'فيتامين ب12 vitamin',
  // Conditions, dialect first
  السكر: 'السكري diabetes جلوكوز',
  'مرض السكر': 'السكري diabetes',
  الضغط: 'ضغط الدم hypertension blood pressure',
  'ضغط عالي': 'ارتفاع ضغط الدم hypertension',
  الانيميا: 'فقر الدم الحديد anaemia anemia iron',
  'فقر الدم': 'الانيميا الحديد anaemia iron',
  الغده: 'الغده الدرقيه thyroid',
  'الغده الدرقيه': 'thyroid هرمونات الدرقيه',
  الربو: 'asthma حساسيه الصدر inhaler بخاخ',
  'حساسيه الصدر': 'الربو asthma',
  'الانسداد الرئوي': 'COPD رئوي مزمن',
  'ضعف عضله القلب': 'قصور القلب heart failure',
  'قصور القلب': 'heart failure عضله القلب',
  الذبحه: 'الشريان التاجي الصدر angina coronary',
  الجلطه: 'السكتة الدماغيه stroke جلطه المخ',
  'جلطه المخ': 'السكتة الدماغيه stroke',
  'السكتة الدماغيه': 'stroke جلطه',
  'الفشل الكلوي': 'مرض الكلى المزمن chronic kidney',
  'هبوط السكر': 'انخفاض سكر الدم hypoglycaemia',
  'انخفاض السكر': 'هبوط سكر الدم hypoglycaemia',
  السمنه: 'الوزن obesity weight',
  الوزن: 'السمنه obesity',
  // Medicines
  الستاتين: 'statins الكوليسترول',
  الميتفورمين: 'metformin السكري',
  'ادويه الضغط': 'blood pressure medicines',
  'نسيت الجرعه': 'missed dose جرعه فائته',
  'جرعه فائته': 'missed dose نسيت',
  المضاد: 'antibiotics مضاد حيوي',
  'مضاد حيوي': 'antibiotics',
  المسكن: 'painkillers باراسيتامول مضاد التهاب',
  // Preparation & symptoms
  صايم: 'الصيام fasting تحليل صائم',
  الصيام: 'fasting تحليل',
  الاشعه: 'imaging تصوير رنين مقطعيه',
  الرنين: 'MRI imaging',
  المقطعيه: 'CT imaging',
  السونار: 'ultrasound موجات فوق صوتيه imaging',
  'الم الصدر': 'chest pain صدر',
  الحساسيه: 'allergic reaction anaphylaxis',
  الحراره: 'الحمى fever درجه الحراره',
  الحمى: 'fever الحراره',
  الصداع: 'headache',
  التدخين: 'smoking الاقلاع السجائر',
  السجائر: 'التدخين smoking',
  التطعيم: 'vaccination لقاح vaccines',
  التطعيمات: 'vaccination لقاح سجل التطعيم',
  الدوا: 'دواء ادويه medicine medication',
  معاده: 'موعد الجرعه وقت',
  اقيس: 'قياس يقاس',
  قياس: 'يقاس اقيس',
  بخاخ: 'inhaler استنشاق الربو',
  'انزل وزني': 'انقاص الوزن خفض',
  بيشتغل: 'يعمل عمل اليه',
  امنه: 'امان سلامه مخاطر',
  اللقاح: 'vaccination تطعيم',
};

/** Appends expansion terms for every synonym key found in the (normalized) question. Pure; unit-tested. */
export function expandQuery(question: string, normalize: (s: string) => string): string {
  const norm = ` ${normalize(question).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const extra: string[] = [];
  for (const [key, expansion] of Object.entries(SYNONYMS)) {
    if (norm.includes(` ${key} `)) extra.push(expansion);
  }
  return extra.length ? `${question} ${extra.join(' ')}` : question;
}
