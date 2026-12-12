import { query } from '../config/db.js';
import { isIsoDate } from './validation.js';

/**
 * The personal details a patient gives once, when the account is created (email sign-up) or right after a first
 * Google sign-in (the "complete your data" screen): name, mobile, date of birth, an emergency contact, and —
 * optionally — blood type, height and weight. The same parsing serves both doors, so the two can never drift.
 *
 * Where each answer lands:
 *  - the name becomes users.full_name_ar/en (via completeName, in the routes) and the patient profile's name;
 *  - the mobile becomes users.phone and patient_profiles.phone;
 *  - the date of birth becomes patient_profiles.date_of_birth (a DATE; the age is always computed, never stored);
 *  - the emergency contact becomes patient_profiles.emergency_contact_name / emergency_contact_phone — the same
 *    fields the settings page edits later, and the ones the emergency card reads;
 *  - the blood type becomes patient_profiles.blood_type;
 *  - height and weight become the patient's first `measurement` entries in health_entries (today's date), in the
 *    language of the screen they were typed on — the same shape as every measurement added later.
 */

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export type BloodType = (typeof BLOOD_TYPES)[number];

export const DOB_EARLIEST_YEAR = 1920;

// The same phone rule the account pages use (backend/src/routes/accountRoutes.ts).
const PHONE_RE = /^\+?[0-9][0-9\s-]{5,18}[0-9]$/;
// A name is letters (any script) with spaces, hyphens, apostrophes and dots — never digits.
const NAME_RE = /^\p{L}[\p{L}\p{M}\s'’.-]*$/u;

export interface ProfileIntake {
  firstName: string;
  familyName: string;
  phone: string;
  dateOfBirth: string; // YYYY-MM-DD
  emergencyContactName: string;
  emergencyContactPhone: string;
  bloodType: BloodType | null;
  heightCm: number | null;
  weightKg: number | null;
}

export type IntakeResult = { ok: true; value: ProfileIntake } | { ok: false; field: string; message: string };

const bad = (field: string, message: string): IntakeResult => ({ ok: false, field, message });

const namePart = (v: unknown): string => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '');

function measure(v: unknown): number | null | { bad: true } {
  if (v === undefined || v === null || v === '') return null;
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v.trim()) : NaN;
  if (!Number.isFinite(n)) return { bad: true };
  return n;
}

/** Validates a full intake (every required field must be present). Used by registration and by profile completion. */
export function parseProfileIntake(body: any): IntakeResult {
  const b = body && typeof body === 'object' ? body : {};

  const firstName = namePart(b.firstName);
  if (firstName.length < 1 || firstName.length > 60 || !NAME_RE.test(firstName)) return bad('firstName', 'Enter the first name (1 to 60 characters).');
  const familyName = namePart(b.familyName);
  if (familyName.length < 1 || familyName.length > 60 || !NAME_RE.test(familyName)) return bad('familyName', 'Enter the family name (1 to 60 characters).');
  if (`${firstName} ${familyName}`.length > 120) return bad('familyName', 'Enter the family name (1 to 60 characters).');

  const phone = typeof b.phone === 'string' ? b.phone.trim() : '';
  if (!PHONE_RE.test(phone)) return bad('phone', 'Enter a valid mobile number.');

  const dob = typeof b.dateOfBirth === 'string' ? b.dateOfBirth : '';
  const today = new Date().toISOString().slice(0, 10);
  if (!isIsoDate(dob) || Number(dob.slice(0, 4)) < DOB_EARLIEST_YEAR || dob > today) {
    return bad('dateOfBirth', 'Enter a valid date of birth.');
  }

  const emergencyContactName = namePart(b.emergencyContactName);
  if (emergencyContactName.length < 2 || emergencyContactName.length > 120 || !NAME_RE.test(emergencyContactName)) {
    return bad('emergencyContactName', 'Enter the emergency contact name (2 to 120 characters).');
  }
  const emergencyContactPhone = typeof b.emergencyContactPhone === 'string' ? b.emergencyContactPhone.trim() : '';
  if (!PHONE_RE.test(emergencyContactPhone)) return bad('emergencyContactPhone', 'Enter a valid emergency contact phone number.');

  let bloodType: BloodType | null = null;
  if (b.bloodType !== undefined && b.bloodType !== null && b.bloodType !== '') {
    if (!(BLOOD_TYPES as readonly string[]).includes(b.bloodType)) return bad('bloodType', 'Choose a blood type from the list.');
    bloodType = b.bloodType as BloodType;
  }

  const heightCm = measure(b.heightCm);
  if (typeof heightCm === 'object' && heightCm !== null) return bad('heightCm', 'Enter the height in centimetres.');
  if (heightCm !== null && (heightCm < 30 || heightCm > 300)) return bad('heightCm', 'Enter the height in centimetres (30 to 300).');

  const weightKg = measure(b.weightKg);
  if (typeof weightKg === 'object' && weightKg !== null) return bad('weightKg', 'Enter the weight in kilograms.');
  if (weightKg !== null && (weightKg < 1 || weightKg > 500)) return bad('weightKg', 'Enter the weight in kilograms (1 to 500).');

  return {
    ok: true,
    value: { firstName, familyName, phone, dateOfBirth: dob, emergencyContactName, emergencyContactPhone, bloodType, heightCm, weightKg },
  };
}

/** The full name as the person typed it: first name, then family name. Name derivation (completeName) runs on this. */
export const fullNameOf = (v: Pick<ProfileIntake, 'firstName' | 'familyName'>) => `${v.firstName} ${v.familyName}`;

/** The profile columns the intake fills, in one shape for INSERT/UPDATE statements. */
export interface ProfileColumns {
  phone: string;
  date_of_birth: string;
  blood_type: string | null;
  emergency_contact_name: string;
  emergency_contact_phone: string;
}
export const profileColumnsOf = (v: ProfileIntake): ProfileColumns => ({
  phone: v.phone,
  date_of_birth: v.dateOfBirth,
  blood_type: v.bloodType,
  emergency_contact_name: v.emergencyContactName,
  emergency_contact_phone: v.emergencyContactPhone,
});

type RunQuery = (text: string, params: unknown[]) => Promise<any>;

/**
 * Height and weight as the patient's first measurements, worded in the language of the screen they came from —
 * the titles a patient sees later on the timeline, exactly as if they had added them by hand today.
 */
export async function insertIntakeMeasurements(run: RunQuery, patientId: string, v: ProfileIntake, lang: 'ar' | 'en'): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const rows: Array<[string, number, string]> = [];
  if (v.heightCm !== null) rows.push([lang === 'ar' ? 'الطول' : 'Height', v.heightCm, 'cm']);
  if (v.weightKg !== null) rows.push([lang === 'ar' ? 'الوزن' : 'Weight', v.weightKg, 'kg']);
  for (const [title, value, unit] of rows) {
    await run(
      `INSERT INTO health_entries (patient_id, kind, title, value, unit, event_date, source, review_status, confirmed_at)
       VALUES ($1, 'measurement', $2, $3, $4, $5, 'patient', 'confirmed', NOW())`,
      [patientId, title, String(value), unit, today],
    );
  }
}

/** Removes measurements an earlier, never-confirmed registration left behind, so re-registering starts clean. */
export async function clearIntakeMeasurements(run: RunQuery, patientId: string): Promise<void> {
  await run(`DELETE FROM health_entries WHERE patient_id = $1 AND kind = 'measurement' AND title IN ('الطول', 'الوزن', 'Height', 'Weight')`, [patientId]);
}

/** A patient profile is complete when every required intake answer is on it. Optional answers never block. */
export function profileIsComplete(p: { phone?: unknown; date_of_birth?: unknown; emergency_contact_name?: unknown; emergency_contact_phone?: unknown } | null | undefined): boolean {
  if (!p) return false;
  return Boolean(p.phone && p.date_of_birth && p.emergency_contact_name && p.emergency_contact_phone);
}

/** The patient profile behind an account, with the fields the session payload reports. */
export async function patientSessionInfo(userId: string): Promise<{ patientProfileId: string | null; profileComplete: boolean }> {
  const r = await query(
    'SELECT id, phone, to_char(date_of_birth, \'YYYY-MM-DD\') AS date_of_birth, emergency_contact_name, emergency_contact_phone FROM patient_profiles WHERE user_id = $1',
    [userId],
  );
  const p = r.rows[0];
  if (!p) return { patientProfileId: null, profileComplete: true }; // not a patient account: nothing to complete
  return { patientProfileId: p.id, profileComplete: profileIsComplete(p) };
}
