import { randomUUID } from 'crypto';
import { phoneTaken } from '../services/verificationCodes.js';
import { Router, Request, Response } from 'express';
import { isStrongPassword } from '../services/passwordPolicy.js';
import { query } from '../config/db.js';
import { authProvider } from '../auth/authProvider.js';
import { authenticate } from '../middleware/auth.js';
import { requirePatient } from '../middleware/rbac.js';
import { logAuditEvent } from '../services/auditService.js';
import { apiError, isIsoDate, serverError, trimmed } from '../services/validation.js';
import { BLOOD_TYPES, DOB_EARLIEST_YEAR } from '../services/profileIntake.js';
import { onPasswordChanged, type NotificationRole } from '../services/notificationService.js';
import { completeName, hasArabic, hasLatin } from '../services/names/transliterate.js';
import { describeUserAgent, revokeOtherSessions, revokeSession } from '../services/sessions.js';

/**
 * /api/account: the signed-in person's own account settings.
 *
 * Every route acts on `req.user` only. No user id, organization id or role is ever read from the request body, so
 * one account cannot reach another and a membership's role or center cannot be changed here (a center manager or
 * platform administrator owns those). Audit entries record which fields changed, never the values.
 */
export const accountRouter = Router();
accountRouter.use(authenticate);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^\+?[0-9][0-9\s-]{5,18}[0-9]$/;
/** Letters (any script), combining marks, spaces and the punctuation names use: O'Neil, Al-Mansoor, Jr. */
const NAME_RE = /^[\p{L}\p{M}\s'’.-]+$/u;

/** After a name change, the next one is allowed this many days later. */
export const NAME_LOCK_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** When the name may next be changed, or null when it may be changed now. */
function nameLockedUntil(changedAt: Date | string | null | undefined, now = Date.now()): string | null {
  if (!changedAt) return null;
  const until = new Date(changedAt).getTime() + NAME_LOCK_DAYS * DAY_MS;
  return until > now ? new Date(until).toISOString() : null;
}

/** A name field from the request, checked: 2 to 120 characters, letters only, written in the field's own script. */
function readName(value: unknown, script: 'ar' | 'en'): { ok: true; value: string } | { ok: false } {
  const v = trimmed(value, 120);
  if (!v || v.length < 2 || !NAME_RE.test(v)) return { ok: false };
  if (script === 'ar' && (!hasArabic(v) || hasLatin(v))) return { ok: false };
  if (script === 'en' && (!hasLatin(v) || hasArabic(v))) return { ok: false };
  return { ok: true, value: v.replace(/\s+/g, ' ') };
}

const roleOf = (req: Request): string => (req.user!.system_role === 'platform_admin' ? 'platform_admin' : req.user!.patientProfileId ? 'patient' : req.user!.memberships[0]?.role ?? 'user');

const audit = (req: Request, action: string, details: Record<string, unknown>) =>
  logAuditEvent({
    actorId: req.user!.id,
    actorEmail: req.user!.email,
    actorRole: roleOf(req),
    action,
    resourceType: 'account',
    resourceId: req.user!.id,
    ipAddress: req.ip,
    details,
  });

// GET /api/account: profile, read-only affiliations, and (for a patient) their contact record.
accountRouter.get('/', async (req: Request, res: Response): Promise<void> => {
  const user = req.user!;
  try {
    const centers = user.memberships.length
      ? (
          await query(
            `SELECT o.id, o.name_ar, o.name_en, o.code, o.type, o.status, o.contact_phone, o.contact_email, o.address_ar, o.address_en,
                    m.role, m.specialty_ar, m.specialty_en, m.license_number
             FROM organization_memberships m JOIN organizations o ON o.id = m.organization_id
             WHERE m.user_id = $1 AND m.status = 'active'
             ORDER BY o.name_en`,
            [user.id]
          )
        ).rows
      : [];

    let patient: Record<string, unknown> | null = null;
    if (user.patientProfileId) {
      const p = await query(
        `SELECT phone, email, emergency_contact_name, emergency_contact_phone,
                to_char(date_of_birth, 'YYYY-MM-DD') AS date_of_birth, blood_type
           FROM patient_profiles WHERE id = $1`,
        [user.patientProfileId]
      );
      patient = p.rows[0] ?? null;
      if (patient) {
        // Height and weight are measurements in the record; settings shows (and edits) the latest of each.
        const measures = await query(
          `SELECT title, value FROM health_entries WHERE patient_id = $1 AND kind = 'measurement' AND deleted_at IS NULL
             AND title IN ('الطول', 'الوزن', 'Height', 'Weight') ORDER BY event_date DESC, created_at DESC`,
          [user.patientProfileId]
        );
        const latest = (titles: string[]) => {
          const row = measures.rows.find((m) => titles.includes(m.title));
          return row ? Number(row.value) : null;
        };
        patient = { ...patient, height_cm: latest(['الطول', 'Height']), weight_kg: latest(['الوزن', 'Weight']) };
      }
    }
    const account = (
      await query(
        `SELECT name_changed_at, email_verified_at, google_sub, password_hash IS NOT NULL AS has_password
           FROM users WHERE id = $1`,
        [user.id]
      )
    ).rows[0];
    const changed = account?.name_changed_at ?? null;
    // The latest successful sign-in on record (the audit log is append-only; no address or device is shown).
    const lastSignIn =
      (await query(`SELECT MAX(created_at) AS at FROM audit_logs WHERE actor_id = $1 AND action = 'AUTH_LOGIN_SUCCESS'`, [user.id])).rows[0]?.at ?? null;
    const prefs = (await query('SELECT visit_reminders, medication_reminders, measurement_reminders, email_reminders FROM user_notification_preferences WHERE user_id = $1', [user.id])).rows[0];

    res.json({
      success: true,
      data: {
        id: user.id,
        email: user.email,
        fullNameAr: user.full_name_ar,
        fullNameEn: user.full_name_en,
        phone: user.phone ?? null,
        systemRole: user.system_role,
        isPatient: !!user.patientProfileId,
        // Anyone may change their own name, once every NAME_LOCK_DAYS days.
        nameEditable: true,
        nameChangedAt: changed,
        nameLockedUntil: nameLockedUntil(changed),
        nameLockDays: NAME_LOCK_DAYS,
        emailVerified: !!account?.email_verified_at,
        googleLinked: !!account?.google_sub,
        hasPassword: !!account?.has_password,
        lastSignInAt: lastSignIn,
        notificationPreferences: {
          visitReminders: prefs?.visit_reminders ?? true,
          medicationReminders: prefs?.medication_reminders ?? true,
          measurementReminders: prefs?.measurement_reminders ?? false,
          emailReminders: prefs?.email_reminders ?? true,
        },
        centers,
        patient,
      },
    });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/account/name-preview  { name }  ->  { ar, en }
// The name in both scripts, as a change would save it, so the person sees (and can correct) the other version first.
accountRouter.post('/name-preview', (req: Request, res: Response): void => {
  const name = trimmed(req.body?.name, 120);
  if (!name || !NAME_RE.test(name)) {
    res.status(400).json(apiError('VALIDATION_ERROR', 'Enter a name of 2 to 120 letters.', { field: 'name' }));
    return;
  }
  res.json({ success: true, data: completeName(hasArabic(name) ? { ar: name } : { en: name }) });
});

// PATCH /api/account/profile  { fullNameAr?, fullNameEn?, phone? }
// A name may be sent in one script or both; a missing side is written from the other. Changing the name is allowed once
// every NAME_LOCK_DAYS days. Sending the current name again is not a change and does not start the wait.
accountRouter.patch('/profile', async (req: Request, res: Response): Promise<void> => {
  const user = req.user!;
  const body = req.body || {};
  const changes: Record<string, string | null> = {};
  let nameChanged = false;

  if (body.fullNameAr !== undefined || body.fullNameEn !== undefined) {
    let ar: string | undefined;
    let en: string | undefined;
    if (body.fullNameAr !== undefined) {
      const r = readName(body.fullNameAr, 'ar');
      if (!r.ok) {
        res.status(400).json(apiError('VALIDATION_ERROR', 'Enter your name in Arabic letters (2 to 120 characters).', { field: 'fullNameAr' }));
        return;
      }
      ar = r.value;
    }
    if (body.fullNameEn !== undefined) {
      const r = readName(body.fullNameEn, 'en');
      if (!r.ok) {
        res.status(400).json(apiError('VALIDATION_ERROR', 'Enter your name in English letters (2 to 120 characters).', { field: 'fullNameEn' }));
        return;
      }
      en = r.value;
    }
    const next = completeName({ ar, en });
    if (next.ar !== user.full_name_ar || next.en !== user.full_name_en) {
      changes.full_name_ar = next.ar;
      changes.full_name_en = next.en;
      nameChanged = true;
    }
  }
  if (body.phone !== undefined) {
    const raw = body.phone === null || body.phone === '' ? null : trimmed(body.phone, 20);
    if (raw !== null && !PHONE_RE.test(raw)) {
      res.status(400).json(apiError('VALIDATION_ERROR', 'Enter a valid phone number.', { field: 'phone' }));
      return;
    }
    if (raw !== null && (await phoneTaken(raw, user.id))) {
      res.status(409).json(apiError('PHONE_TAKEN', 'This mobile number is already used by another account.', { field: 'phone' }));
      return;
    }
    changes.phone = raw;
  }
  const nameSent = body.fullNameAr !== undefined || body.fullNameEn !== undefined;
  if (Object.keys(changes).length === 0 && !nameSent) {
    res.status(400).json(apiError('VALIDATION_ERROR', 'Nothing to update.'));
    return;
  }

  try {
    if (Object.keys(changes).length === 0) {
      // The current name sent again is a successful no-op: it does not start the wait.
      const changed = (await query('SELECT name_changed_at FROM users WHERE id = $1', [user.id])).rows[0]?.name_changed_at ?? null;
      res.json({ success: true, data: { fullNameAr: user.full_name_ar, fullNameEn: user.full_name_en, phone: user.phone ?? null, nameChangedAt: changed, nameLockedUntil: nameLockedUntil(changed) } });
      return;
    }
    const cols = Object.keys(changes);
    const set = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
    // The wait is checked in the same statement that writes, so two saves at once cannot both change the name.
    const upd = await query(
      `UPDATE users SET ${set}${nameChanged ? ', name_changed_at = NOW()' : ''}, updated_at = NOW()
       WHERE id = $1${nameChanged ? ` AND (name_changed_at IS NULL OR name_changed_at <= NOW() - INTERVAL '${NAME_LOCK_DAYS} days')` : ''}
       RETURNING full_name_ar, full_name_en, phone, name_changed_at`,
      [user.id, ...cols.map((c) => changes[c])]
    );
    if (upd.rowCount === 0) {
      const changed = (await query('SELECT name_changed_at FROM users WHERE id = $1', [user.id])).rows[0]?.name_changed_at ?? null;
      res.status(409).json(apiError('NAME_CHANGE_LOCKED', `Your name can be changed once every ${NAME_LOCK_DAYS} days.`, { field: 'fullNameAr', availableAt: nameLockedUntil(changed) }));
      return;
    }
    // A patient's record carries the name too (shares, visit summaries); it follows the account.
    if (nameChanged && user.patientProfileId) {
      await query('UPDATE patient_profiles SET full_name_ar = $2, full_name_en = $3, updated_at = NOW() WHERE id = $1', [user.patientProfileId, changes.full_name_ar, changes.full_name_en]);
    }
    audit(req, 'ACCOUNT_PROFILE_UPDATED', { fields: cols });
    const r = upd.rows[0];
    res.json({
      success: true,
      data: { fullNameAr: r.full_name_ar, fullNameEn: r.full_name_en, phone: r.phone, nameChangedAt: r.name_changed_at, nameLockedUntil: nameLockedUntil(r.name_changed_at) },
    });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// PATCH /api/account/patient-contact  { phone?, email?, emergencyContactName?, emergencyContactPhone? }   (patients only)
// Contact details only: identity (name, national id, date of birth) and anything clinical are not editable here.
accountRouter.patch('/patient-contact', requirePatient, async (req: Request, res: Response): Promise<void> => {
  const user = req.user!;
  const body = req.body || {};
  const changes: Record<string, string | null> = {};

  const optional = (value: unknown, max: number): string | null => (value === null || value === '' ? null : trimmed(value, max));

  if (body.phone !== undefined) {
    const v = optional(body.phone, 20);
    if (v === null || !PHONE_RE.test(v)) {
      res.status(400).json(apiError('VALIDATION_ERROR', 'Enter a valid phone number.', { field: 'phone' }));
      return;
    }
    if (await phoneTaken(v, user.id)) {
      res.status(409).json(apiError('PHONE_TAKEN', 'This mobile number is already used by another account.', { field: 'phone' }));
      return;
    }
    changes.phone = v;
  }
  if (body.email !== undefined) {
    const v = optional(body.email, 255);
    if (v !== null && !EMAIL_RE.test(v)) {
      res.status(400).json(apiError('VALIDATION_ERROR', 'Enter a valid email address.', { field: 'email' }));
      return;
    }
    changes.email = v === null ? null : v.toLowerCase();
  }
  if (body.emergencyContactName !== undefined) {
    const v = optional(body.emergencyContactName, 255);
    if (body.emergencyContactName !== '' && body.emergencyContactName !== null && v === null) {
      res.status(400).json(apiError('VALIDATION_ERROR', 'The emergency contact name is too long.', { field: 'emergencyContactName' }));
      return;
    }
    changes.emergency_contact_name = v;
  }
  if (body.emergencyContactPhone !== undefined) {
    const v = optional(body.emergencyContactPhone, 20);
    if (v !== null && !PHONE_RE.test(v)) {
      res.status(400).json(apiError('VALIDATION_ERROR', 'Enter a valid emergency contact phone number.', { field: 'emergencyContactPhone' }));
      return;
    }
    changes.emergency_contact_phone = v;
  }
  if (Object.keys(changes).length === 0) {
    res.status(400).json(apiError('VALIDATION_ERROR', 'Nothing to update.'));
    return;
  }

  try {
    const cols = Object.keys(changes);
    const set = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
    // The id comes from the authenticated account, never from the request.
    const upd = await query(
      `UPDATE patient_profiles SET ${set}, updated_at = NOW() WHERE id = $1
       RETURNING phone, email, emergency_contact_name, emergency_contact_phone`,
      [user.patientProfileId, ...cols.map((c) => changes[c])]
    );
    if (changes.phone) await query('UPDATE users SET phone = $2, updated_at = NOW() WHERE id = $1', [user.id, changes.phone]);
    audit(req, 'ACCOUNT_PATIENT_CONTACT_UPDATED', { fields: cols, patientId: user.patientProfileId });
    res.json({ success: true, data: upd.rows[0] });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/account/password  { currentPassword, newPassword }
// Changing a credential needs the current password again, so a stolen token alone cannot take over the account.
accountRouter.post('/password', async (req: Request, res: Response): Promise<void> => {
  const user = req.user!;
  const { currentPassword, newPassword } = req.body || {};
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) {
    res.status(400).json(apiError('VALIDATION_ERROR', 'Enter your current password and a new one.'));
    return;
  }
  if (!isStrongPassword(newPassword)) {
    res.status(400).json(apiError('WEAK_PASSWORD', 'Use at least 8 characters, including a letter, a number and a symbol.', { field: 'newPassword' }));
    return;
  }
  if (newPassword === currentPassword) {
    res.status(400).json(apiError('PASSWORD_UNCHANGED', 'The new password must be different from the current one.', { field: 'newPassword' }));
    return;
  }

  try {
    const row = await query('SELECT password_hash FROM users WHERE id = $1', [user.id]);
    const valid = await authProvider.verifyPassword(currentPassword, row.rows[0]?.password_hash);
    if (!valid) {
      audit(req, 'ACCOUNT_PASSWORD_CHANGE_FAILED', { reason: 'Incorrect current password' });
      res.status(403).json(apiError('CURRENT_PASSWORD_INCORRECT', 'The current password is incorrect.', { field: 'currentPassword' }));
      return;
    }
    const hash = await authProvider.hashPassword(newPassword);
    await query('UPDATE users SET password_hash = $2, updated_at = NOW() WHERE id = $1', [user.id, hash]);
    // A new password ends every other session: whoever was signed in elsewhere with the old
    // password does not stay signed in. This device's session continues.
    const ended = await revokeOtherSessions(user.id, req.sessionId ?? null);
    audit(req, 'ACCOUNT_PASSWORD_CHANGED', { otherSessionsEnded: ended });
    await onPasswordChanged(user.id, roleOf(req) as NotificationRole);
    res.json({ success: true, data: { changed: true } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// PATCH /api/account/health-data  { dateOfBirth?, bloodType?, heightCm?, weightKg?, emergencyContactName?,
// emergencyContactPhone?, lang? }   (patients only)
// The basic health details the settings page regroups. Date of birth and blood type live on the patient profile
// (the age is always computed from the date, never stored). Height and weight are measurements: saving a new
// value adds a measurement entry dated today, exactly as adding one by hand would — the old entries stay in the
// record's history. Sending the current height/weight again adds nothing.
accountRouter.patch('/health-data', requirePatient, async (req: Request, res: Response): Promise<void> => {
  const user = req.user!;
  const body = req.body || {};
  const changes: Record<string, string | null> = {};
  const bad = (field: string, message: string) => res.status(400).json(apiError('VALIDATION_ERROR', message, { field }));

  if (body.dateOfBirth !== undefined) {
    const dob = body.dateOfBirth;
    const today = new Date().toISOString().slice(0, 10);
    if (!isIsoDate(dob) || Number(dob.slice(0, 4)) < DOB_EARLIEST_YEAR || dob > today) return void bad('dateOfBirth', 'Enter a valid date of birth.');
    changes.date_of_birth = dob;
  }
  if (body.bloodType !== undefined) {
    if (body.bloodType !== null && body.bloodType !== '' && !(BLOOD_TYPES as readonly string[]).includes(body.bloodType)) {
      return void bad('bloodType', 'Choose a blood type from the list.');
    }
    changes.blood_type = body.bloodType || null;
  }
  if (body.emergencyContactName !== undefined) {
    const v = body.emergencyContactName === null || body.emergencyContactName === '' ? null : trimmed(body.emergencyContactName, 255);
    if (body.emergencyContactName !== '' && body.emergencyContactName !== null && v === null) return void bad('emergencyContactName', 'The emergency contact name is too long.');
    changes.emergency_contact_name = v;
  }
  if (body.emergencyContactPhone !== undefined) {
    const v = body.emergencyContactPhone === null || body.emergencyContactPhone === '' ? null : trimmed(body.emergencyContactPhone, 20);
    if (v !== null && !PHONE_RE.test(v)) return void bad('emergencyContactPhone', 'Enter a valid emergency contact phone number.');
    changes.emergency_contact_phone = v;
  }
  const measure = (value: unknown, min: number, max: number): number | null | false => {
    if (value === undefined) return null;
    const n = typeof value === 'number' ? value : typeof value === 'string' && value.trim() !== '' ? Number(value.trim()) : NaN;
    return Number.isFinite(n) && n >= min && n <= max ? n : false;
  };
  const heightCm = measure(body.heightCm, 30, 300);
  if (heightCm === false) return void bad('heightCm', 'Enter the height in centimetres (30 to 300).');
  const weightKg = measure(body.weightKg, 1, 500);
  if (weightKg === false) return void bad('weightKg', 'Enter the weight in kilograms (1 to 500).');
  if (Object.keys(changes).length === 0 && heightCm === null && weightKg === null) {
    return void res.status(400).json(apiError('VALIDATION_ERROR', 'Nothing to update.'));
  }

  try {
    if (Object.keys(changes).length) {
      const cols = Object.keys(changes);
      const set = cols.map((c, i) => `${c} = $${i + 2}`).join(', ');
      await query(`UPDATE patient_profiles SET ${set}, updated_at = NOW() WHERE id = $1`, [user.patientProfileId, ...cols.map((c) => changes[c])]);
    }
    const lang = body.lang === 'en' ? 'en' : 'ar';
    const today = new Date().toISOString().slice(0, 10);
    const added: string[] = [];
    for (const [titles, value, unit] of [
      [['الطول', 'Height'], heightCm, 'cm'],
      [['الوزن', 'Weight'], weightKg, 'kg'],
    ] as Array<[string[], number | null, string]>) {
      if (value === null) continue;
      const current = (
        await query(
          `SELECT value FROM health_entries WHERE patient_id = $1 AND kind = 'measurement' AND deleted_at IS NULL
             AND title = ANY($2::text[]) ORDER BY event_date DESC, created_at DESC LIMIT 1`,
          [user.patientProfileId, titles]
        )
      ).rows[0];
      if (current && Number(current.value) === value) continue;
      await query(
        `INSERT INTO health_entries (patient_id, kind, title, value, unit, event_date, source, review_status, confirmed_at)
         VALUES ($1, 'measurement', $2, $3, $4, $5, 'patient', 'confirmed', NOW())`,
        [user.patientProfileId, lang === 'ar' ? titles[0] : titles[1], String(value), unit, today]
      );
      added.push(unit === 'cm' ? 'heightCm' : 'weightKg');
    }
    audit(req, 'ACCOUNT_HEALTH_DATA_UPDATED', { fields: [...Object.keys(changes), ...added], patientId: user.patientProfileId });
    res.json({ success: true, data: { updated: true } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// PATCH /api/account/notification-preferences  { visitReminders?, medicationReminders?, measurementReminders?, emailReminders? }
// The reminder choices from Settings > Notifications. They govern the in-app reminders the server creates
// (see syncReminders) and whether a copy is emailed. Push has no preference: it does not exist yet.
accountRouter.patch('/notification-preferences', async (req: Request, res: Response): Promise<void> => {
  const user = req.user!;
  const body = req.body || {};
  const fields: Record<string, string> = {
    visitReminders: 'visit_reminders',
    medicationReminders: 'medication_reminders',
    measurementReminders: 'measurement_reminders',
    emailReminders: 'email_reminders',
  };
  const changes: Record<string, boolean> = {};
  for (const [key, column] of Object.entries(fields)) {
    if (body[key] === undefined) continue;
    if (typeof body[key] !== 'boolean') {
      res.status(400).json(apiError('VALIDATION_ERROR', `${key} must be true or false.`, { field: key }));
      return;
    }
    changes[column] = body[key];
  }
  if (Object.keys(changes).length === 0) {
    res.status(400).json(apiError('VALIDATION_ERROR', 'Nothing to update.'));
    return;
  }
  try {
    const cols = Object.keys(changes);
    const row = (
      await query(
        `INSERT INTO user_notification_preferences (user_id, ${cols.join(', ')})
         VALUES ($1, ${cols.map((_, i) => `$${i + 2}`).join(', ')})
         ON CONFLICT (user_id) DO UPDATE SET ${cols.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}, updated_at = NOW()
         RETURNING visit_reminders, medication_reminders, measurement_reminders, email_reminders`,
        [user.id, ...cols.map((c) => changes[c])]
      )
    ).rows[0];
    audit(req, 'ACCOUNT_NOTIFICATION_PREFERENCES_UPDATED', { fields: cols });
    res.json({
      success: true,
      data: {
        visitReminders: row.visit_reminders,
        medicationReminders: row.medication_reminders,
        measurementReminders: row.measurement_reminders,
        emailReminders: row.email_reminders,
      },
    });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/account/google/unlink
// Removes the linked Google account. Only when the account also has a password: a Google-only account would
// otherwise be locked out. Signing in with Google again (Google proves the same verified email) re-links it.
accountRouter.post('/google/unlink', async (req: Request, res: Response): Promise<void> => {
  const user = req.user!;
  try {
    const row = (await query('SELECT google_sub, password_hash IS NOT NULL AS has_password FROM users WHERE id = $1', [user.id])).rows[0];
    if (!row?.google_sub) {
      res.status(409).json(apiError('GOOGLE_NOT_LINKED', 'No Google account is linked to this account.'));
      return;
    }
    if (!row.has_password) {
      res.status(409).json(apiError('GOOGLE_UNLINK_NEEDS_PASSWORD', 'Set a password first, so you can still sign in after unlinking Google.'));
      return;
    }
    await query(
      `UPDATE users SET google_sub = NULL,
              auth_provider_id = CASE WHEN auth_provider_id LIKE 'google_%' THEN $2 ELSE auth_provider_id END,
              updated_at = NOW()
        WHERE id = $1`,
      [user.id, `local_${randomUUID()}`]
    );
    audit(req, 'ACCOUNT_GOOGLE_UNLINKED', {});
    res.json({ success: true, data: { googleLinked: false } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// GET /api/account/sessions
// The account's live sign-in sessions for Settings > Security, newest activity first, the current
// one marked. Device, browser and system are codes read from the user-agent recorded at sign-in;
// the site names them in its own language. The stored address is never sent to the site.
accountRouter.get('/sessions', async (req: Request, res: Response): Promise<void> => {
  try {
    const rows = (
      await query(
        `SELECT id, provider, user_agent, remember, created_at, last_seen_at, expires_at
           FROM user_sessions
          WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
          ORDER BY (id = $2) DESC, last_seen_at DESC`,
        [req.user!.id, req.sessionId ?? null]
      )
    ).rows;
    res.json({
      success: true,
      data: {
        sessions: rows.map((r) => ({
          id: r.id,
          current: r.id === req.sessionId,
          provider: r.provider,
          ...describeUserAgent(r.user_agent),
          remember: r.remember,
          signedInAt: r.created_at,
          lastSeenAt: r.last_seen_at,
          expiresAt: r.expires_at,
        })),
      },
    });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// DELETE /api/account/sessions/:id
// Ends one of the account's own sessions; that device's token stops working at once. A session
// that is not theirs (or already ended) is simply "not found" — the answer never confirms that
// another account's session exists. Ending the current session is allowed and signs this device out.
accountRouter.delete('/sessions/:id', async (req: Request, res: Response): Promise<void> => {
  const id = String(req.params.id);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    res.status(404).json(apiError('SESSION_NOT_FOUND', 'That session was not found.'));
    return;
  }
  try {
    const ended = await revokeSession(req.user!.id, id);
    if (!ended) {
      res.status(404).json(apiError('SESSION_NOT_FOUND', 'That session was not found.'));
      return;
    }
    audit(req, 'ACCOUNT_SESSION_ENDED', { sessionId: id, current: id === req.sessionId });
    res.json({ success: true, data: { ended: true, current: id === req.sessionId } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/account/sessions/end-others
// Ends every other live session at once, keeping this device signed in.
accountRouter.post('/sessions/end-others', async (req: Request, res: Response): Promise<void> => {
  try {
    const ended = await revokeOtherSessions(req.user!.id, req.sessionId ?? null);
    audit(req, 'ACCOUNT_SESSIONS_ENDED_OTHERS', { ended });
    res.json({ success: true, data: { ended } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});
