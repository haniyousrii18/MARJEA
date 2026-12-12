import fs from 'fs';
import path from 'path';
import PDFDocument from 'pdfkit';
import { query } from '../config/db.js';

/**
 * The patient's own data export (Settings > Privacy & sharing > Export my data).
 *
 * Two files, both generated on demand from the signed-in patient's record only — nothing is stored:
 *  - a readable PDF summary (conditions, medications, allergies, procedures, latest measurements and lab
 *    results, visits, symptoms, and the documents list) the patient can print or hand to a clinician;
 *  - an HL7 FHIR R4 JSON Bundle (Patient, Condition, MedicationStatement, AllergyIntolerance, Procedure,
 *    Observation, Encounter, DocumentReference) another system can import.
 *
 * Every item keeps its date, its source and its review state, exactly as the record holds them: a fact the
 * patient entered is never dressed up as clinician-verified, and a draft from a center is marked as a draft.
 * Document originals are listed, not embedded; they stay downloadable from the vault.
 */

export type ExportLang = 'ar' | 'en';

interface Entry {
  id: string;
  kind: string;
  title: string;
  status: string | null;
  start_date: string | null;
  end_date: string | null;
  event_date: string | null;
  dose: string | null;
  frequency: string | null;
  reaction: string | null;
  severity: string | null;
  value: string | null;
  unit: string | null;
  provider_name: string | null;
  notes: string | null;
  source: string;
  review_status: string;
  created_at: string;
  updated_at: string;
}

export interface PatientExport {
  generatedAt: Date;
  profile: {
    id: string;
    full_name_ar: string;
    full_name_en: string;
    national_id: string;
    date_of_birth: string;
    gender: string;
    blood_type: string | null;
    phone: string;
    email: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
  };
  entries: Entry[];
  centerAllergies: Array<{ id: string; allergen_ar: string; allergen_en: string; reaction_ar: string | null; reaction_en: string | null; severity: string; diagnosed_at: string | null; created_at: string }>;
  symptoms: Array<{ id: string; symptom_description: string; severity: number; onset_date: string; duration_text: string | null; frequency: string | null; notes: string | null; captured_via: string; created_at: string }>;
  centerVisits: Array<{ id: string; visit_date: string; chief_complaint: string; diagnosis: string; treatment_plan: string | null; status: string; center_ar: string; center_en: string; clinician_ar: string; clinician_en: string }>;
  centerMedications: Array<{ id: string; medication_name: string; dosage: string; frequency: string; duration: string; instructions: string | null; status: string; created_at: string; center_ar: string; center_en: string }>;
  labs: Array<{ id: string; parameter_name: string; value: string; unit: string; reference_range: string | null; is_abnormal: boolean; status: string; reviewed_at: string | null; created_at: string; test_name_ar: string; test_name_en: string; center_ar: string; center_en: string }>;
  documents: Array<{ id: string; title: string | null; file_name: string; doc_type: string | null; provider_name: string | null; document_date: string | null; mime_type: string; file_size: string; source_type: string; review_status: string; created_at: string }>;
}

/** Everything the export contains, read for one patient id (the signed-in patient's own, checked by the route). */
export async function collectPatientExport(patientId: string): Promise<PatientExport> {
  const profile = (
    await query(
      `SELECT id, full_name_ar, full_name_en, national_id, to_char(date_of_birth,'YYYY-MM-DD') AS date_of_birth,
              gender, blood_type, phone, email, emergency_contact_name, emergency_contact_phone
         FROM patient_profiles WHERE id = $1`,
      [patientId]
    )
  ).rows[0];
  const entries = (
    await query(
      `SELECT id, kind, title, status, to_char(start_date,'YYYY-MM-DD') AS start_date,
              to_char(end_date,'YYYY-MM-DD') AS end_date, to_char(event_date,'YYYY-MM-DD') AS event_date,
              dose, frequency, reaction, severity, value, unit, provider_name, notes, source, review_status,
              created_at, updated_at
         FROM health_entries WHERE patient_id = $1 AND deleted_at IS NULL
        ORDER BY COALESCE(event_date, start_date, created_at::date) DESC, created_at DESC`,
      [patientId]
    )
  ).rows;
  const centerAllergies = (
    await query(
      `SELECT id, allergen_ar, allergen_en, reaction_ar, reaction_en, severity,
              to_char(diagnosed_at,'YYYY-MM-DD') AS diagnosed_at, created_at
         FROM patient_allergies WHERE patient_id = $1 ORDER BY created_at DESC`,
      [patientId]
    )
  ).rows;
  const symptoms = (
    await query(
      `SELECT id, symptom_description, severity, onset_date, duration_text, frequency, notes, captured_via, created_at
         FROM symptom_reports WHERE patient_id = $1 AND deleted_at IS NULL ORDER BY onset_date DESC`,
      [patientId]
    )
  ).rows;
  const centerVisits = (
    await query(
      `SELECT v.id, v.visit_date, v.chief_complaint, v.diagnosis, v.treatment_plan, v.status,
              o.name_ar AS center_ar, o.name_en AS center_en,
              u.full_name_ar AS clinician_ar, u.full_name_en AS clinician_en
         FROM visits v JOIN organizations o ON o.id = v.organization_id JOIN users u ON u.id = v.clinician_id
        WHERE v.patient_id = $1 ORDER BY v.visit_date DESC`,
      [patientId]
    )
  ).rows;
  const centerMedications = (
    await query(
      `SELECT pi.id, pi.medication_name, pi.dosage, pi.frequency, pi.duration, pi.instructions,
              pr.status, pr.created_at, o.name_ar AS center_ar, o.name_en AS center_en
         FROM prescriptions pr
         JOIN prescription_items pi ON pi.prescription_id = pr.id
         JOIN organizations o ON o.id = pr.organization_id
        WHERE pr.patient_id = $1 ORDER BY pr.created_at DESC, pi.created_at`,
      [patientId]
    )
  ).rows;
  const labs = (
    await query(
      `SELECT lr.id, lr.parameter_name, lr.value, lr.unit, lr.reference_range, lr.is_abnormal, lr.status,
              lr.reviewed_at, lr.created_at, lo.test_name_ar, lo.test_name_en,
              o.name_ar AS center_ar, o.name_en AS center_en
         FROM lab_results lr
         JOIN lab_orders lo ON lo.id = lr.lab_order_id
         JOIN organizations o ON o.id = lr.organization_id
        WHERE lo.patient_id = $1 ORDER BY COALESCE(lr.reviewed_at, lr.created_at) DESC`,
      [patientId]
    )
  ).rows;
  const documents = (
    await query(
      `SELECT id, title, file_name, doc_type, provider_name, to_char(document_date,'YYYY-MM-DD') AS document_date,
              mime_type, file_size, source_type, review_status, created_at
         FROM documents WHERE patient_id = $1 AND deleted_at IS NULL ORDER BY created_at DESC`,
      [patientId]
    )
  ).rows;
  return { generatedAt: new Date(), profile, entries, centerAllergies, symptoms, centerVisits, centerMedications, labs, documents };
}

/* ------------------------------------------------------------------ wording */
const T = {
  ar: {
    brand: 'مرجع — MARJEA',
    title: 'ملخص السجل الصحي',
    generated: 'تم إنشاء هذا الملف بتاريخ {date} بناءً على طلب المريض، من سجله الحالي في مرجع.',
    name: 'الاسم',
    dob: 'تاريخ الميلاد',
    age: 'العمر',
    years: 'سنة',
    gender: 'الجنس',
    male: 'ذكر',
    female: 'أنثى',
    blood: 'فصيلة الدم',
    phone: 'رقم الموبايل',
    email: 'البريد الإلكتروني',
    emergency: 'جهة اتصال الطوارئ',
    nationalId: 'الرقم القومي / الهوية',
    conditions: 'الحالات',
    medications: 'الأدوية',
    allergies: 'الحساسية',
    procedures: 'الإجراءات والعمليات',
    measurements: 'آخر القياسات',
    labs: 'آخر نتائج التحاليل',
    visits: 'الزيارات',
    symptoms: 'الأعراض المسجلة',
    documents: 'المستندات المسجلة',
    none: 'لا يوجد مسجل.',
    active: 'حالية',
    past: 'سابقة',
    since: 'منذ {date}',
    until: 'حتى {date}',
    on: 'بتاريخ {date}',
    source: 'المصدر',
    review: 'حالة المراجعة',
    sources: { patient: 'سجّله المريض بنفسه', assistant: 'من محادثة المساعد وأكّده المريض', document: 'من مستند وأكّده المريض', clinician: 'سجّله طبيب', center: 'سجّله مركز طبي', upload: 'رفعه المريض بنفسه', clinician_uploaded: 'رفعه مركز طبي' } as Record<string, string>,
    reviews: { confirmed: 'مؤكد من المريض', needs_review: 'يحتاج مراجعة', approved: 'معتمد', draft: 'مسودة لم تُعتمد بعد', unreviewed: 'لم يُراجَع', reviewed: 'تمت مراجعته' } as Record<string, string>,
    severity: { mild: 'خفيفة', moderate: 'متوسطة', severe: 'شديدة', life_threatening: 'مهددة للحياة' } as Record<string, string>,
    reaction: 'رد الفعل',
    severityLabel: 'الشدة',
    abnormal: 'خارج النطاق المرجعي',
    reference: 'النطاق المرجعي',
    diagnosis: 'التشخيص',
    plan: 'خطة العلاج',
    complaint: 'سبب الزيارة',
    docTypes: { lab_report: 'تقرير تحاليل', imaging_report: 'تقرير أشعة', prescription: 'روشتة', discharge_summary: 'ملخص خروج', clinical_note: 'ملاحظة طبية', referral: 'تحويل', vaccination_record: 'سجل تطعيم', administrative: 'مستند إداري', other: 'مستند' } as Record<string, string>,
    documentsNote: 'قائمة بالمستندات فقط؛ الأصول نفسها موجودة في خزنة المستندات في مرجع ويمكن تنزيلها منها.',
    footer:
      'كل بند في هذا الملخص مكتوب بتاريخه ومصدره وحالة مراجعته كما هي في السجل. البيانات التي سجّلها المريض بنفسه لم يتحقق منها طبيب، فيُرجى مراجعة كل بند مع المريض قبل أي قرار علاجي. هذا الملف وُلّد لحظة الطلب من حساب المريض، وبعد تنزيله تصبح حمايته مسؤولية من يحتفظ به.',
    page: 'صفحة {n}',
    frequency: { once: 'مرة واحدة', constant: 'مستمر', intermittent: 'متقطع', daily: 'يومياً', weekly: 'أسبوعياً', occasional: 'أحياناً' } as Record<string, string>,
  },
  en: {
    brand: 'MARJEA — مرجع',
    title: 'Health record summary',
    generated: 'This file was generated on {date} at the patient’s request, from their current Marjea record.',
    name: 'Name',
    dob: 'Date of birth',
    age: 'Age',
    years: 'years',
    gender: 'Gender',
    male: 'Male',
    female: 'Female',
    blood: 'Blood type',
    phone: 'Mobile',
    email: 'Email',
    emergency: 'Emergency contact',
    nationalId: 'National ID',
    conditions: 'Conditions',
    medications: 'Medications',
    allergies: 'Allergies',
    procedures: 'Procedures',
    measurements: 'Latest measurements',
    labs: 'Latest lab results',
    visits: 'Visits',
    symptoms: 'Recorded symptoms',
    documents: 'Recorded documents',
    none: 'None recorded.',
    active: 'Active',
    past: 'Past',
    since: 'since {date}',
    until: 'until {date}',
    on: 'on {date}',
    source: 'Source',
    review: 'Review state',
    sources: { patient: 'Entered by the patient', assistant: 'From assistant chat, confirmed by the patient', document: 'From a document, confirmed by the patient', clinician: 'Recorded by a clinician', center: 'Recorded by a medical center', upload: 'Uploaded by the patient', clinician_uploaded: 'Uploaded by a medical center' } as Record<string, string>,
    reviews: { confirmed: 'Confirmed by the patient', needs_review: 'Needs review', approved: 'Approved', draft: 'Draft, not yet approved', unreviewed: 'Not reviewed', reviewed: 'Reviewed' } as Record<string, string>,
    severity: { mild: 'Mild', moderate: 'Moderate', severe: 'Severe', life_threatening: 'Life-threatening' } as Record<string, string>,
    reaction: 'Reaction',
    severityLabel: 'Severity',
    abnormal: 'Outside the reference range',
    reference: 'Reference range',
    diagnosis: 'Diagnosis',
    plan: 'Treatment plan',
    complaint: 'Reason for visit',
    docTypes: { lab_report: 'Lab report', imaging_report: 'Imaging report', prescription: 'Prescription', discharge_summary: 'Discharge summary', clinical_note: 'Clinical note', referral: 'Referral', vaccination_record: 'Vaccination record', administrative: 'Administrative document', other: 'Document' } as Record<string, string>,
    documentsNote: 'A list of documents only; the originals live in the Marjea document vault and can be downloaded from there.',
    footer:
      'Every item in this summary carries its date, source and review state exactly as recorded. Anything the patient entered themselves has not been verified by a clinician, so please review each item with the patient before any treatment decision. This file was generated on demand from the patient’s account; after download, keeping it safe is the holder’s responsibility.',
    page: 'Page {n}',
    frequency: { once: 'Once', constant: 'Constant', intermittent: 'Intermittent', daily: 'Daily', weekly: 'Weekly', occasional: 'Occasionally' } as Record<string, string>,
  },
} as const;

const fill = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ''));
/**
 * Western digits in both languages. Arabic-Indic digits would match the app, but pdfkit/fontkit reverses
 * their order inside right-to-left lines (verified by rendering: ٢٠٢٦ comes out ٦٢٠٢), and a reversed date
 * or phone number in a medical summary is worse than a digit style. The app UI keeps localized digits.
 */
const digits = (_lang: ExportLang, v: string | number) => String(v);
const isoDay = (v: string | Date | null | undefined) => (v ? new Date(v).toISOString().slice(0, 10) : null);
const dateText = (lang: ExportLang, v: string | Date | null | undefined) => {
  const d = isoDay(v);
  return d ? digits(lang, d) : null;
};
const ageOf = (dob: string, now: Date) => {
  const [y, m, d] = dob.split('-').map(Number);
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age;
};
const byKind = (data: PatientExport, kind: string) => data.entries.filter((e) => e.kind === kind);
/** The latest measurement of each kind (by title), newest first. */
function latestMeasurements(data: PatientExport): Entry[] {
  const seen = new Map<string, Entry>();
  for (const e of byKind(data, 'measurement')) {
    const key = e.title.trim().toLowerCase();
    if (!seen.has(key)) seen.set(key, e); // entries arrive newest first
  }
  return [...seen.values()];
}

/* ------------------------------------------------------------------ FHIR R4 */
const EXT = 'https://marjea.health/fhir/StructureDefinition';
const ext = (name: string, value: string) => ({ url: `${EXT}/${name}`, valueString: value });
const subject = (data: PatientExport) => ({ reference: `Patient/${data.profile.id}` });
const concept = (text: string) => ({ text });
const entryMeta = (e: Entry) => [ext('record-source', e.source), ext('review-status', e.review_status)];
const period = (start: string | null, end: string | null) =>
  start || end ? { ...(start ? { start } : {}), ...(end ? { end } : {}) } : undefined;
const numeric = (v: string | null) => (v !== null && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null);

/** The record as an HL7 FHIR R4 collection Bundle. References use ResourceType/id, matching each fullUrl. */
export function buildFhirBundle(data: PatientExport): Record<string, unknown> {
  const p = data.profile;
  const resources: Array<Record<string, unknown>> = [];

  resources.push({
    resourceType: 'Patient',
    id: p.id,
    meta: { lastUpdated: data.generatedAt.toISOString(), source: 'https://marjea.health' },
    identifier: [
      { system: 'https://marjea.health/patient-id', value: p.id },
      ...(p.national_id ? [{ system: 'https://marjea.health/national-id', value: p.national_id }] : []),
    ],
    active: true,
    name: [
      { use: 'official', text: p.full_name_ar },
      ...(p.full_name_en && p.full_name_en !== p.full_name_ar ? [{ use: 'usual', text: p.full_name_en }] : []),
    ],
    telecom: [
      ...(p.phone ? [{ system: 'phone', value: p.phone, use: 'mobile' }] : []),
      ...(p.email ? [{ system: 'email', value: p.email }] : []),
    ],
    gender: p.gender === 'male' || p.gender === 'female' ? p.gender : 'unknown',
    birthDate: p.date_of_birth,
    ...(p.emergency_contact_name || p.emergency_contact_phone
      ? {
          contact: [
            {
              relationship: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v2-0131', code: 'C', display: 'Emergency Contact' }] }],
              ...(p.emergency_contact_name ? { name: { text: p.emergency_contact_name } } : {}),
              ...(p.emergency_contact_phone ? { telecom: [{ system: 'phone', value: p.emergency_contact_phone }] } : {}),
            },
          ],
        }
      : {}),
    ...(p.blood_type ? { extension: [ext('blood-type', p.blood_type)] } : {}),
  });

  for (const e of byKind(data, 'condition')) {
    resources.push({
      resourceType: 'Condition',
      id: e.id,
      meta: { lastUpdated: new Date(e.updated_at).toISOString() },
      extension: entryMeta(e),
      clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: e.status === 'past' ? 'resolved' : 'active' }] },
      code: concept(e.title),
      subject: subject(data),
      ...(e.start_date || e.event_date ? { onsetDateTime: e.start_date ?? e.event_date } : {}),
      ...(e.end_date ? { abatementDateTime: e.end_date } : {}),
      recordedDate: isoDay(e.created_at),
      ...(e.notes ? { note: [{ text: e.notes }] } : {}),
    });
  }

  for (const e of byKind(data, 'medication')) {
    const dosage = [e.dose, e.frequency].filter(Boolean).join(' — ');
    resources.push({
      resourceType: 'MedicationStatement',
      id: e.id,
      meta: { lastUpdated: new Date(e.updated_at).toISOString() },
      extension: entryMeta(e),
      status: e.status === 'past' ? 'completed' : e.status === 'active' ? 'active' : 'unknown',
      medicationCodeableConcept: concept(e.title),
      subject: subject(data),
      ...(period(e.start_date ?? e.event_date, e.end_date) ? { effectivePeriod: period(e.start_date ?? e.event_date, e.end_date) } : {}),
      dateAsserted: isoDay(e.created_at),
      ...(dosage ? { dosage: [{ text: dosage }] } : {}),
      ...(e.notes ? { note: [{ text: e.notes }] } : {}),
    });
  }
  for (const m of data.centerMedications) {
    resources.push({
      resourceType: 'MedicationStatement',
      id: m.id,
      extension: [ext('record-source', 'center'), ext('review-status', m.status), ext('center', m.center_en)],
      status: m.status === 'approved' ? 'active' : m.status === 'draft' ? 'intended' : 'unknown',
      medicationCodeableConcept: concept(m.medication_name),
      subject: subject(data),
      effectiveDateTime: isoDay(m.created_at),
      dateAsserted: isoDay(m.created_at),
      dosage: [{ text: [m.dosage, m.frequency, m.duration].filter(Boolean).join(' — ') }],
      ...(m.instructions ? { note: [{ text: m.instructions }] } : {}),
    });
  }

  const criticality = (severity: string | null) => (severity === 'severe' || severity === 'life_threatening' ? 'high' : severity === 'mild' ? 'low' : 'unable-to-assess');
  const reactionSeverity = (severity: string | null) => (severity === 'life_threatening' ? 'severe' : severity === 'mild' || severity === 'moderate' || severity === 'severe' ? severity : undefined);
  for (const e of byKind(data, 'allergy')) {
    resources.push({
      resourceType: 'AllergyIntolerance',
      id: e.id,
      meta: { lastUpdated: new Date(e.updated_at).toISOString() },
      extension: entryMeta(e),
      clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical', code: e.status === 'past' ? 'resolved' : 'active' }] },
      criticality: criticality(e.severity),
      code: concept(e.title),
      patient: subject(data),
      ...(e.start_date || e.event_date ? { onsetDateTime: e.start_date ?? e.event_date } : {}),
      recordedDate: isoDay(e.created_at),
      ...(e.reaction ? { reaction: [{ manifestation: [concept(e.reaction)], ...(reactionSeverity(e.severity) ? { severity: reactionSeverity(e.severity) } : {}) }] } : {}),
      ...(e.notes ? { note: [{ text: e.notes }] } : {}),
    });
  }
  for (const a of data.centerAllergies) {
    const reaction = a.reaction_en || a.reaction_ar;
    resources.push({
      resourceType: 'AllergyIntolerance',
      id: a.id,
      extension: [ext('record-source', 'center'), ext('review-status', 'approved')],
      clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/allergyintolerance-clinical', code: 'active' }] },
      criticality: criticality(a.severity),
      code: concept(a.allergen_en || a.allergen_ar),
      patient: subject(data),
      ...(a.diagnosed_at ? { onsetDateTime: a.diagnosed_at } : {}),
      recordedDate: isoDay(a.created_at),
      ...(reaction ? { reaction: [{ manifestation: [concept(reaction)], ...(reactionSeverity(a.severity) ? { severity: reactionSeverity(a.severity) } : {}) }] } : {}),
    });
  }

  for (const e of byKind(data, 'procedure')) {
    const when = e.event_date ?? e.start_date;
    resources.push({
      resourceType: 'Procedure',
      id: e.id,
      meta: { lastUpdated: new Date(e.updated_at).toISOString() },
      extension: entryMeta(e),
      status: e.status === 'active' ? 'in-progress' : 'completed',
      code: concept(e.title),
      subject: subject(data),
      ...(when ? { performedDateTime: when } : {}),
      ...(e.provider_name ? { performer: [{ actor: { display: e.provider_name } }] } : {}),
      ...(e.notes ? { note: [{ text: e.notes }] } : {}),
    });
  }

  for (const e of byKind(data, 'measurement')) {
    const value = numeric(e.value);
    resources.push({
      resourceType: 'Observation',
      id: e.id,
      meta: { lastUpdated: new Date(e.updated_at).toISOString() },
      extension: entryMeta(e),
      status: e.review_status === 'needs_review' ? 'preliminary' : 'final',
      category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'vital-signs', display: 'Vital Signs' }] }],
      code: concept(e.title),
      subject: subject(data),
      ...(e.event_date || e.start_date ? { effectiveDateTime: e.event_date ?? e.start_date } : {}),
      issued: new Date(e.created_at).toISOString(),
      ...(value !== null
        ? { valueQuantity: { value, ...(e.unit ? { unit: e.unit } : {}) } }
        : e.value
          ? { valueString: e.unit ? `${e.value} ${e.unit}` : e.value }
          : {}),
      ...(e.notes ? { note: [{ text: e.notes }] } : {}),
    });
  }
  for (const l of data.labs) {
    const value = numeric(l.value);
    resources.push({
      resourceType: 'Observation',
      id: l.id,
      extension: [ext('record-source', 'center'), ext('review-status', l.status), ext('center', l.center_en)],
      status: l.status === 'approved' ? 'final' : 'preliminary',
      category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'laboratory', display: 'Laboratory' }] }],
      code: concept(l.parameter_name),
      subject: subject(data),
      effectiveDateTime: isoDay(l.reviewed_at ?? l.created_at),
      issued: new Date(l.created_at).toISOString(),
      ...(value !== null ? { valueQuantity: { value, ...(l.unit ? { unit: l.unit } : {}) } } : { valueString: l.unit ? `${l.value} ${l.unit}` : l.value }),
      ...(l.reference_range ? { referenceRange: [{ text: l.reference_range }] } : {}),
      ...(l.is_abnormal
        ? { interpretation: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation', code: 'A', display: 'Abnormal' }] }] }
        : {}),
    });
  }
  for (const s of data.symptoms) {
    resources.push({
      resourceType: 'Observation',
      id: s.id,
      extension: [ext('record-source', 'patient'), ext('captured-via', s.captured_via)],
      status: 'final',
      category: [{ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/observation-category', code: 'survey', display: 'Survey' }] }],
      code: concept('Symptom'),
      subject: subject(data),
      effectiveDateTime: new Date(s.onset_date).toISOString(),
      issued: new Date(s.created_at).toISOString(),
      valueString: s.symptom_description,
      component: [{ code: concept('Severity (1-10)'), valueInteger: s.severity }],
      ...(s.notes || s.duration_text || s.frequency
        ? { note: [{ text: [s.duration_text, s.frequency, s.notes].filter(Boolean).join(' — ') }] }
        : {}),
    });
  }

  for (const e of byKind(data, 'visit')) {
    const when = e.event_date ?? e.start_date;
    resources.push({
      resourceType: 'Encounter',
      id: e.id,
      meta: { lastUpdated: new Date(e.updated_at).toISOString() },
      extension: e.notes ? [...entryMeta(e), ext('visit-notes', e.notes)] : entryMeta(e),
      status: 'finished',
      class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'AMB', display: 'ambulatory' },
      subject: subject(data),
      ...(when ? { period: { start: when } } : {}),
      reasonCode: [concept(e.title)],
      ...(e.provider_name ? { serviceProvider: { display: e.provider_name } } : {}),
    });
  }
  for (const v of data.centerVisits) {
    const conditionId = `${v.id}-diagnosis`;
    resources.push({
      resourceType: 'Condition',
      id: conditionId,
      extension: [ext('record-source', 'center'), ext('review-status', v.status), ext('center', v.center_en)],
      clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active' }] },
      code: concept(v.diagnosis),
      subject: subject(data),
      onsetDateTime: isoDay(v.visit_date),
      recordedDate: isoDay(v.visit_date),
      ...(v.treatment_plan ? { note: [{ text: v.treatment_plan }] } : {}),
    });
    resources.push({
      resourceType: 'Encounter',
      id: v.id,
      extension: [ext('record-source', 'center'), ext('review-status', v.status), ext('center', v.center_en)],
      status: 'finished',
      class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'AMB', display: 'ambulatory' },
      subject: subject(data),
      period: { start: new Date(v.visit_date).toISOString() },
      reasonCode: [concept(v.chief_complaint)],
      diagnosis: [{ condition: { reference: `Condition/${conditionId}` }, use: concept('Diagnosis') }],
      participant: [{ individual: { display: v.clinician_en || v.clinician_ar } }],
      serviceProvider: { display: v.center_en },
    });
  }

  for (const d of data.documents) {
    resources.push({
      resourceType: 'DocumentReference',
      id: d.id,
      extension: [
        ext('record-source', d.source_type),
        ext('review-status', d.review_status),
        ext('original-location', 'The original file stays in the Marjea document vault and is not embedded in this export.'),
      ],
      status: 'current',
      ...(d.doc_type ? { type: concept(d.doc_type) } : {}),
      subject: subject(data),
      date: new Date(d.created_at).toISOString(),
      ...(d.provider_name ? { author: [{ display: d.provider_name }] } : {}),
      description: d.title || d.file_name,
      content: [
        {
          attachment: {
            contentType: d.mime_type,
            title: d.file_name,
            size: Number(d.file_size),
            ...(d.document_date ? { creation: d.document_date } : {}),
          },
        },
      ],
    });
  }

  return {
    resourceType: 'Bundle',
    type: 'collection',
    timestamp: data.generatedAt.toISOString(),
    total: resources.length,
    entry: resources.map((resource) => ({ fullUrl: `${resource.resourceType}/${resource.id}`, resource })),
  };
}

/* ------------------------------------------------------------------ PDF */
/**
 * IBM Plex Sans Arabic (the app's Arabic face) from the @ibm/plex-sans-arabic package, because the frontend
 * loads it from Google Fonts and a server file cannot rely on the network. The complete WOFF carries Arabic
 * and Latin, so one family sets both languages. (WOFF2 is not used: pdfkit/fontkit cannot read it.)
 */
function fontPath(file: string): string {
  const pkg = path.dirname(require.resolve('@ibm/plex-sans-arabic/package.json'));
  const full = path.join(pkg, 'fonts/complete/woff', file);
  if (!fs.existsSync(full)) throw new Error(`Export font missing: ${file}`);
  return full;
}

const INK = '#123332';
const TEAL = '#0f766e';
const MUTED = '#5b6b6a';
const LINE = '#d7e3e1';

/**
 * The readable summary. Lines are wrapped here, word by word, and drawn one at a time: pdfkit shapes and
 * orders Arabic correctly within a line, but its own paragraph wrapping scrambles right-to-left text, and it
 * swallows the single space where direction changes — doubling spaces keeps them (verified by rendering).
 */
export function buildSummaryPdf(data: PatientExport, lang: ExportLang): Promise<Buffer> {
  const t = T[lang];
  const rtl = lang === 'ar';
  const align = rtl ? 'right' : 'left';
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 48, bottom: 56, left: 50, right: 50 },
    bufferPages: true,
    info: { Title: `${t.title} — MARJEA`, Author: 'MARJEA', CreationDate: data.generatedAt },
  });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  doc.registerFont('plex', fontPath('IBMPlexSansArabic-Regular.woff'));
  doc.registerFont('plex-semibold', fontPath('IBMPlexSansArabic-SemiBold.woff'));
  const width = doc.page.width - doc.page.margins.left - doc.page.margins.right;
  const left = doc.page.margins.left;

  const draw = (text: string, opts: { size?: number; bold?: boolean; color?: string; gapAfter?: number } = {}) => {
    doc.font(opts.bold ? 'plex-semibold' : 'plex').fontSize(opts.size ?? 11).fillColor(opts.color ?? INK);
    const words = text.split(/\s+/).filter(Boolean);
    let line = '';
    const flush = () => {
      if (!line) return;
      if (doc.y > doc.page.height - doc.page.margins.bottom - 16) doc.addPage();
      doc.text(rtl ? line.replace(/ /g, '  ') : line, left, doc.y, { width, align, lineBreak: false });
      doc.y += (opts.size ?? 11) * 1.45;
      line = '';
    };
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && doc.widthOfString(rtl ? candidate.replace(/ /g, '  ') : candidate) > width) {
        flush();
        line = word;
      } else {
        line = candidate;
      }
    }
    flush();
    if (opts.gapAfter) doc.y += opts.gapAfter;
  };
  const rule = (gapAfter = 10) => {
    if (doc.y > doc.page.height - doc.page.margins.bottom - 24) doc.addPage();
    doc.moveTo(left, doc.y).lineTo(left + width, doc.y).strokeColor(LINE).lineWidth(1).stroke();
    doc.y += gapAfter;
  };
  const heading = (text: string) => {
    if (doc.y > doc.page.height - doc.page.margins.bottom - 96) doc.addPage();
    doc.y += 8;
    draw(text, { size: 14, bold: true, color: TEAL, gapAfter: 2 });
    rule(8);
  };
  const meta = (parts: Array<string | null | undefined>) => parts.filter(Boolean).join(' · ');
  const sourceReview = (source: string, review: string) =>
    meta([`${t.source}: ${t.sources[source] ?? source}`, `${t.review}: ${t.reviews[review] ?? review}`]);
  const item = (title: string, detail: string) => {
    draw(title, { size: 11.5, bold: true });
    if (detail) draw(detail, { size: 10, color: MUTED, gapAfter: 6 });
    else doc.y += 6;
  };
  const section = (title: string, items: Array<[string, string]>, note?: string) => {
    heading(title);
    if (note) draw(note, { size: 10, color: MUTED, gapAfter: 6 });
    if (items.length === 0) draw(t.none, { size: 11, color: MUTED, gapAfter: 4 });
    for (const [titleLine, detail] of items) item(titleLine, detail);
  };
  const entryDates = (e: Entry) =>
    meta([
      e.start_date ? fill(t.since, { date: dateText(lang, e.start_date) ?? '' }) : null,
      e.end_date ? fill(t.until, { date: dateText(lang, e.end_date) ?? '' }) : null,
      !e.start_date && e.event_date ? fill(t.on, { date: dateText(lang, e.event_date) ?? '' }) : null,
    ]);
  const statusText = (status: string | null) => (status === 'active' ? t.active : status === 'past' ? t.past : null);

  /* Header and profile */
  draw(t.brand, { size: 12, bold: true, color: TEAL });
  draw(t.title, { size: 22, bold: true, gapAfter: 2 });
  draw(fill(t.generated, { date: dateText(lang, data.generatedAt) ?? '' }), { size: 10.5, color: MUTED, gapAfter: 6 });
  rule(12);
  const p = data.profile;
  const profileRows: Array<[string, string | null]> = [
    [t.name, rtl ? p.full_name_ar : p.full_name_en || p.full_name_ar],
    [t.dob, `${dateText(lang, p.date_of_birth)} · ${t.age}: ${digits(lang, ageOf(p.date_of_birth, data.generatedAt))} ${t.years}`],
    [t.gender, p.gender === 'male' ? t.male : p.gender === 'female' ? t.female : p.gender],
    [t.blood, p.blood_type],
    [t.nationalId, digits(lang, p.national_id)],
    [t.phone, digits(lang, p.phone)],
    [t.email, p.email],
    [t.emergency, meta([p.emergency_contact_name, p.emergency_contact_phone ? digits(lang, p.emergency_contact_phone) : null]) || null],
  ];
  for (const [label, value] of profileRows) {
    if (value) draw(`${label}: ${value}`, { size: 11.5 });
  }

  section(
    t.conditions,
    byKind(data, 'condition').map((e) => [e.title, meta([statusText(e.status), entryDates(e), e.notes, sourceReview(e.source, e.review_status)])])
  );
  section(t.medications, [
    ...byKind(data, 'medication').map(
      (e): [string, string] => [
        e.title,
        meta([[e.dose, e.frequency].filter(Boolean).join(' — ') || null, statusText(e.status), entryDates(e), e.notes, sourceReview(e.source, e.review_status)]),
      ]
    ),
    ...data.centerMedications.map(
      (m): [string, string] => [
        m.medication_name,
        meta([
          [m.dosage, m.frequency, m.duration].filter(Boolean).join(' — '),
          fill(t.since, { date: dateText(lang, m.created_at) ?? '' }),
          rtl ? m.center_ar : m.center_en,
          m.instructions,
          sourceReview('center', m.status),
        ]),
      ]
    ),
  ]);
  section(t.allergies, [
    ...byKind(data, 'allergy').map(
      (e): [string, string] => [
        e.title,
        meta([
          e.reaction ? `${t.reaction}: ${e.reaction}` : null,
          e.severity ? `${t.severityLabel}: ${t.severity[e.severity] ?? e.severity}` : null,
          statusText(e.status),
          entryDates(e),
          e.notes,
          sourceReview(e.source, e.review_status),
        ]),
      ]
    ),
    ...data.centerAllergies.map(
      (a): [string, string] => [
        rtl ? a.allergen_ar : a.allergen_en,
        meta([
          (rtl ? a.reaction_ar : a.reaction_en) ? `${t.reaction}: ${rtl ? a.reaction_ar : a.reaction_en}` : null,
          `${t.severityLabel}: ${t.severity[a.severity] ?? a.severity}`,
          a.diagnosed_at ? fill(t.since, { date: dateText(lang, a.diagnosed_at) ?? '' }) : null,
          sourceReview('center', 'approved'),
        ]),
      ]
    ),
  ]);
  section(
    t.procedures,
    byKind(data, 'procedure').map((e) => [e.title, meta([entryDates(e), e.provider_name, e.notes, sourceReview(e.source, e.review_status)])])
  );
  section(
    t.measurements,
    latestMeasurements(data).map((e) => [
      `${e.title}: ${[e.value, e.unit].filter(Boolean).join(' ')}`,
      meta([entryDates(e), e.notes, sourceReview(e.source, e.review_status)]),
    ])
  );
  section(
    t.labs,
    data.labs.slice(0, 20).map((l) => [
      `${l.parameter_name}: ${l.value} ${l.unit}`,
      meta([
        rtl ? l.test_name_ar : l.test_name_en,
        l.is_abnormal ? t.abnormal : null,
        l.reference_range ? `${t.reference}: ${l.reference_range}` : null,
        fill(t.on, { date: dateText(lang, l.reviewed_at ?? l.created_at) ?? '' }),
        rtl ? l.center_ar : l.center_en,
        sourceReview('center', l.status),
      ]),
    ])
  );
  section(t.visits, [
    ...byKind(data, 'visit').map(
      (e): [string, string] => [e.title, meta([entryDates(e), e.provider_name, e.notes, sourceReview(e.source, e.review_status)])]
    ),
    ...data.centerVisits.map(
      (v): [string, string] => [
        `${t.complaint}: ${v.chief_complaint}`,
        meta([
          fill(t.on, { date: dateText(lang, v.visit_date) ?? '' }),
          `${t.diagnosis}: ${v.diagnosis}`,
          v.treatment_plan ? `${t.plan}: ${v.treatment_plan}` : null,
          rtl ? v.clinician_ar : v.clinician_en,
          rtl ? v.center_ar : v.center_en,
          sourceReview('center', v.status),
        ]),
      ]
    ),
  ]);
  section(
    t.symptoms,
    data.symptoms.map((s) => [
      s.symptom_description,
      meta([
        `${t.severityLabel}: ${digits(lang, s.severity)}/${digits(lang, 10)}`,
        fill(t.on, { date: dateText(lang, s.onset_date) ?? '' }),
        s.duration_text,
        s.frequency ? (t.frequency[s.frequency] ?? s.frequency) : null,
        s.notes,
        sourceReview('patient', 'confirmed'),
      ]),
    ])
  );
  section(
    t.documents,
    data.documents.map((d) => [
      d.title || d.file_name,
      meta([
        d.doc_type ? (t.docTypes[d.doc_type] ?? d.doc_type) : null,
        d.document_date ? fill(t.on, { date: dateText(lang, d.document_date) ?? '' }) : fill(t.on, { date: dateText(lang, d.created_at) ?? '' }),
        d.provider_name,
        sourceReview(d.source_type, d.review_status),
      ]),
    ]),
    t.documentsNote
  );

  doc.y += 10;
  rule(10);
  draw(t.footer, { size: 10, color: MUTED });

  /* Page numbers, once every page exists. */
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    doc.page.margins.bottom = 20; // page numbers sit below the text margin; writing there must not add pages
    doc.font('plex').fontSize(9).fillColor(MUTED);
    const label = fill(t.page, { n: digits(lang, i + 1) });
    doc.text(rtl ? label.replace(/ /g, '  ') : label, left, doc.page.height - 40, { width, align: 'center', lineBreak: false });
  }
  doc.end();
  return done;
}
