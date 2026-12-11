import { query } from '../config/db.js';

/**
 * The essentials an emergency card shows — and nothing else.
 *
 * Read live from the patient's own record at each opening, not frozen at issue like a visit
 * share: a card carried for years must show today's medications and allergies, and the page
 * carries a last-updated note so a reader can judge freshness. Only confirmed, live entries
 * count: a condition or medication the patient marked past, a deleted entry, or an unconfirmed
 * suggestion never appears. Deliberately absent: documents, visit history, measurements, date of
 * birth, national ID, email and the patient's own phone — whoever finds the card gets what an
 * emergency needs and no more.
 */
export interface EmergencyEssentials {
  nameAr: string;
  nameEn: string;
  bloodType: string | null;
  allergies: Array<{ nameAr: string; nameEn: string; reaction: string | null; severity: string | null }>;
  conditions: string[];
  medications: Array<{ name: string; dose: string | null; frequency: string | null }>;
  emergencyContact: { name: string | null; phone: string | null };
  /** The newest edit among the profile and the entries shown, so the page can say how fresh this is. */
  lastUpdatedAt: string | null;
}

export async function collectEmergencyEssentials(patientId: string): Promise<EmergencyEssentials | null> {
  const profile = (
    await query(
      `SELECT full_name_ar, full_name_en, blood_type, emergency_contact_name, emergency_contact_phone, updated_at
         FROM patient_profiles WHERE id = $1`,
      [patientId]
    )
  ).rows[0];
  if (!profile) return null;

  // The patient's own entries: active (or never marked past) conditions and medications, and
  // every confirmed allergy. needs_review entries are unconfirmed suggestions — never shown.
  const entries = (
    await query(
      `SELECT kind, title, dose, frequency, reaction, severity, updated_at
         FROM health_entries
        WHERE patient_id = $1 AND deleted_at IS NULL AND review_status = 'confirmed'
          AND kind IN ('condition', 'medication', 'allergy')
          AND (status IS NULL OR status = 'active')
        ORDER BY created_at ASC`,
      [patientId]
    )
  ).rows;

  // Allergies a center recorded against the profile, merged in (deduplicated by name below).
  const centerAllergies = (
    await query(
      `SELECT allergen_ar, allergen_en, reaction_ar, reaction_en, severity, created_at
         FROM patient_allergies WHERE patient_id = $1 ORDER BY created_at ASC`,
      [patientId]
    )
  ).rows;

  const allergies: EmergencyEssentials['allergies'] = [];
  const seenAllergy = new Set<string>();
  const addAllergy = (nameAr: string, nameEn: string, reaction: string | null, severity: string | null) => {
    const keys = [nameAr, nameEn].map((s) => s.trim().toLowerCase()).filter(Boolean);
    if (keys.some((k) => seenAllergy.has(k))) return;
    keys.forEach((k) => seenAllergy.add(k));
    allergies.push({ nameAr, nameEn, reaction, severity });
  };
  // Center-recorded allergies carry both languages; the patient's own carry the title as written.
  for (const a of centerAllergies) addAllergy(a.allergen_ar, a.allergen_en, a.reaction_ar || a.reaction_en, a.severity);
  for (const e of entries.filter((x) => x.kind === 'allergy')) addAllergy(e.title, e.title, e.reaction, e.severity);

  const stamps = [profile.updated_at, ...entries.map((e) => e.updated_at), ...centerAllergies.map((a) => a.created_at)]
    .filter(Boolean)
    .map((v) => new Date(v).getTime())
    .filter((t) => !Number.isNaN(t));

  return {
    nameAr: profile.full_name_ar,
    nameEn: profile.full_name_en,
    bloodType: profile.blood_type,
    allergies,
    conditions: entries.filter((e) => e.kind === 'condition').map((e) => e.title),
    medications: entries
      .filter((e) => e.kind === 'medication')
      .map((e) => ({ name: e.title, dose: e.dose, frequency: e.frequency })),
    emergencyContact: { name: profile.emergency_contact_name, phone: profile.emergency_contact_phone },
    lastUpdatedAt: stamps.length ? new Date(Math.max(...stamps)).toISOString() : null,
  };
}
