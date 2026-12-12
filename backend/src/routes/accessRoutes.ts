import { randomUUID } from 'crypto';
import { Router, Request, Response } from 'express';
import { authProvider } from '../auth/authProvider.js';
import { ENV } from '../config/env.js';
import { pool, query } from '../config/db.js';
import { apiLimiter } from '../services/apiLimit.js';
import { logAuditEvent } from '../services/auditService.js';
import { generateToken, hashToken, isTokenShape } from '../services/health/shareToken.js';
import { MailNotConfiguredError, mailMode, sendMail } from '../services/mail/mail.js';
import { alreadyRegisteredMail, mailLang, passwordChangedMail, resetPasswordMail, verifyCodeMail, type MailLang } from '../services/mail/templates.js';
import { isEmailAddress, isStrongPassword, normalizeEmail } from '../services/passwordPolicy.js';
import { clearIntakeMeasurements, fullNameOf, insertIntakeMeasurements, parseProfileIntake, patientSessionInfo } from '../services/profileIntake.js';
import { SmsNotConfiguredError, sendSms, smsMode } from '../services/sms.js';
import { checkCodes, issueCode, phoneTaken } from '../services/verificationCodes.js';
import { googleConfigured } from '../services/googleAuth.js';
import { clerkConfigured } from '../services/clerkAuth.js';
import { authenticate } from '../middleware/auth.js';
import { rateLimit } from '../services/rateLimit.js';
import { apiError, serverError } from '../services/validation.js';
import { completeName, hasArabic } from '../services/names/transliterate.js';

/**
 * Self-service account access, mounted next to login at /api/auth:
 *   POST /register            create an account with an email and a password; a confirmation link is mailed
 *   POST /verify-email        open that link: the address is confirmed and the account can sign in
 *   POST /resend-verification mail the confirmation link again
 *   POST /forgot-password     mail a reset link
 *   POST /reset-password      choose a new password with that link
 *
 * Rules that matter:
 *  - These endpoints never say whether an email already has an account: register, resend and forgot answer 202 the same way
 *    either way, and a person who already has an account is told by email instead.
 *  - Links hold a random 256-bit token; only its SHA-256 is stored. Each works once and expires (24 h to confirm, 1 h to reset).
 *  - A reset or password change signs out every other device (see authenticate: tokens older than password_changed_at fail).
 *  - Without a configured mail server in production the endpoints say "email is not configured" rather than pretend.
 */
export const accessRouter = Router();
accessRouter.use(apiLimiter);

const VERIFY_HOURS = 24;
const RESET_HOURS = 1;

const emailOf = (req: Request): string => (typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : 'unknown');
// The test suite signs up far more often from one address than a person would, so its ceiling is lifted.
const perIp = (windowMs: number, max: number) => rateLimit({ windowMs, max: ENV.NODE_ENV === 'test' ? max * 50 : max, code: 'RATE_LIMITED', message: 'Too many attempts. Please wait a while and try again.' });
const perEmail = (name: string, windowMs: number, max: number) => rateLimit({ windowMs, max, key: (req) => `${name}:${emailOf(req)}`, code: 'RATE_LIMITED', message: 'Too many attempts for this address. Please wait a while and try again.' });

const accepted = (res: Response) => res.status(202).json({ success: true, data: { accepted: true } });
const smsOff = (res: Response) => res.status(503).json(apiError('SMS_NOT_CONFIGURED', 'Text messages are not set up on this server, so sign-up cannot be done right now.'));
const mailOff = (res: Response) => res.status(503).json(apiError('EMAIL_NOT_CONFIGURED', 'Email is not set up on this server, so this cannot be done right now.'));

const audit = (req: Request, action: string, actorId?: string) => logAuditEvent({ actorId, action, resourceType: 'auth', ipAddress: req.ip });

/** A new link for `purpose`. Earlier unused links of the same kind stop working, so only the latest email is valid. */
async function issueToken(userId: string, purpose: 'verify_email' | 'reset_password', hours: number): Promise<string> {
  const token = generateToken();
  await query(`DELETE FROM auth_tokens WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL`, [userId, purpose]);
  await query(`INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at) VALUES ($1,$2,$3, NOW() + make_interval(hours => $4))`, [userId, purpose, hashToken(token), hours]);
  return token;
}

/** Sends the sign-up codes: one to the email, one by SMS to the number on the account. Throws if either cannot be sent. */
async function sendSignupCodes(userId: string, email: string, phone: string, lang: MailLang, name: string): Promise<void> {
  await sendMail(verifyCodeMail(email, lang, name, await issueCode(userId, 'email')));
  const code = await issueCode(userId, 'phone');
  await sendSms(phone, lang === 'ar' ? `رمز التحقق في مرجع: ${code}` : `Your Marjea verification code: ${code}`);
}

/** The unused, unexpired token row for a link, or null. The same answer for "wrong", "used" and "expired". */
async function findToken(raw: unknown, purpose: 'verify_email' | 'reset_password') {
  if (!isTokenShape(raw)) return null;
  const r = await query(
    `SELECT t.id, t.user_id, u.email, u.full_name_en, u.full_name_ar, u.is_active FROM auth_tokens t JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = $1 AND t.purpose = $2 AND t.used_at IS NULL AND t.expires_at > NOW()`,
    [hashToken(raw), purpose],
  );
  return r.rows[0] ?? null;
}

// POST /api/auth/register  { email, password, firstName, familyName, phone, dateOfBirth, emergencyContactName,
// emergencyContactPhone, bloodType?, heightCm?, weightKg?, lang }
// The personal details are asked once, here, and land on the patient profile (see services/profileIntake.ts).
accessRouter.post('/register', perIp(60 * 60_000, 20), perEmail('register', 60 * 60_000, 5), async (req: Request, res: Response): Promise<void> => {
  const { password } = req.body ?? {};
  const email = typeof req.body?.email === 'string' ? normalizeEmail(req.body.email) : '';
  const lang = mailLang(req.body?.lang);
  if (!isEmailAddress(email)) return void res.status(400).json(apiError('VALIDATION_ERROR', 'Enter a valid email address.', { field: 'email' }));
  if (!isStrongPassword(password)) return void res.status(400).json(apiError('WEAK_PASSWORD', 'Use at least 8 characters, including a letter, a number and a symbol.', { field: 'password' }));
  const intake = parseProfileIntake(req.body);
  if (!intake.ok) return void res.status(400).json(apiError('VALIDATION_ERROR', intake.message, { field: intake.field }));
  if (mailMode() === 'off') return void mailOff(res);
  if (smsMode() === 'off') return void smsOff(res);
  if (await phoneTaken(intake.value.phone)) return void res.status(409).json(apiError('PHONE_TAKEN', 'This mobile number is already used by another account.', { field: 'phone' }));

  const v = intake.value;
  const name = fullNameOf(v);
  // One name is typed at sign-up; the other script is written from it so the workspace shows it in either language.
  const names = completeName(hasArabic(name) ? { ar: name } : { en: name });
  try {
    const existing = await query('SELECT id, email_verified_at, auth_provider_id FROM users WHERE LOWER(email) = $1', [email]);
    const row = existing.rows[0];
    let mail;
    let toVerify: { id: string } | null = null;
    if (row && row.email_verified_at) {
      // A verified account already owns this address. Say nothing different to the caller; tell the owner by email.
      mail = alreadyRegisteredMail(email, lang);
    } else if (row && String(row.auth_provider_id).startsWith('local_signup_')) {
      // Registered earlier and never confirmed: the latest registration wins, so nobody can squat on someone else's address.
      const hash = await authProvider.hashPassword(password);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('UPDATE users SET password_hash = $2, full_name_ar = $3, full_name_en = $4, phone = $5, updated_at = NOW() WHERE id = $1', [row.id, hash, names.ar, names.en, v.phone]);
        const p = await client.query(
          `UPDATE patient_profiles SET full_name_ar = $2, full_name_en = $3, phone = $4, date_of_birth = $5, blood_type = $6,
             emergency_contact_name = $7, emergency_contact_phone = $8, updated_at = NOW() WHERE user_id = $1 RETURNING id`,
          [row.id, names.ar, names.en, v.phone, v.dateOfBirth, v.bloodType, v.emergencyContactName, v.emergencyContactPhone],
        );
        if (p.rows[0]) {
          await clearIntakeMeasurements((t, pr) => client.query(t, pr as any), p.rows[0].id);
          await insertIntakeMeasurements((t, pr) => client.query(t, pr as any), p.rows[0].id, v, lang);
        }
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
      toVerify = { id: row.id };
    } else if (row) {
      // An account made by an administrator or the seed: not ours to change.
      mail = alreadyRegisteredMail(email, lang);
    } else {
      const hash = await authProvider.hashPassword(password);
      const client = await pool.connect();
      let userId: string;
      try {
        await client.query('BEGIN');
        const u = await client.query(
          `INSERT INTO users (auth_provider_id, email, password_hash, full_name_ar, full_name_en, phone, system_role, is_active, email_verified_at)
           VALUES ($1,$2,$3,$4,$5,$6,'user',true,NULL) RETURNING id`,
          [`local_signup_${randomUUID()}`, email, hash, names.ar, names.en, v.phone],
        );
        userId = u.rows[0].id;
        const p = await client.query(
          `INSERT INTO patient_profiles (user_id, full_name_ar, full_name_en, email, phone, date_of_birth, blood_type, emergency_contact_name, emergency_contact_phone)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
          [userId, names.ar, names.en, email, v.phone, v.dateOfBirth, v.bloodType, v.emergencyContactName, v.emergencyContactPhone],
        );
        await insertIntakeMeasurements((t, pr) => client.query(t, pr as any), p.rows[0].id, v, lang);
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
      audit(req, 'AUTH_REGISTERED', userId);
      toVerify = { id: userId };
    }
    try {
      if (toVerify) await sendSignupCodes(toVerify.id, email, v.phone, lang, name);
      else await sendMail(mail!);
    } catch (err) {
      if (err instanceof MailNotConfiguredError) return void mailOff(res);
      if (err instanceof SmsNotConfiguredError) return void smsOff(res);
      console.error('[Mail/SMS] could not send the registration codes:', (err as Error)?.message);
      return void res.status(502).json(apiError('EMAIL_SEND_FAILED', 'We could not send the email right now. Please try again in a few minutes.'));
    }
    accepted(res);
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/auth/verify-email  { token }
accessRouter.post('/verify-email', perIp(15 * 60_000, 30), async (req: Request, res: Response): Promise<void> => {
  try {
    const t = await findToken(req.body?.token, 'verify_email');
    if (!t) return void res.status(400).json(apiError('LINK_INVALID', 'This link is not valid any more. Ask for a new one.'));
    await query('UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()), updated_at = NOW() WHERE id = $1', [t.user_id]);
    await query('UPDATE auth_tokens SET used_at = NOW() WHERE id = $1', [t.id]);
    audit(req, 'AUTH_EMAIL_VERIFIED', t.user_id);
    res.json({ success: true, data: { verified: true } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/auth/verify-code  { email, emailCode, phoneCode }
// Both 6-digit codes (one from the email, one from the SMS) confirm the account. The same answer for every kind of failure.
accessRouter.post('/verify-code', perIp(15 * 60_000, 30), perEmail('verifycode', 15 * 60_000, 10), async (req: Request, res: Response): Promise<void> => {
  try {
    const email = emailOf(req);
    const bad = () => res.status(400).json(apiError('CODE_INVALID', 'These codes are not right or have expired. Check them, or ask for new ones.'));
    const u = (await query(`SELECT id, phone FROM users WHERE LOWER(email) = $1 AND email_verified_at IS NULL AND is_active AND auth_provider_id LIKE 'local_signup_%'`, [email])).rows[0];
    if (!u || !(await checkCodes(u.id, req.body?.emailCode, req.body?.phoneCode))) return void bad();
    // Someone else may have confirmed this number while this sign-up waited: the first to prove it keeps it.
    if (await phoneTaken(u.phone, u.id)) return void res.status(409).json(apiError('PHONE_TAKEN', 'This mobile number is already used by another account.', { field: 'phone' }));
    await query('UPDATE users SET email_verified_at = NOW(), phone_verified_at = NOW(), updated_at = NOW() WHERE id = $1', [u.id]);
    audit(req, 'AUTH_EMAIL_VERIFIED', u.id);
    res.json({ success: true, data: { verified: true } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/auth/resend-verification  { email, lang }
accessRouter.post('/resend-verification', perIp(60 * 60_000, 20), perEmail('resend', 60 * 60_000, 3), async (req: Request, res: Response): Promise<void> => {
  const email = emailOf(req);
  const lang: MailLang = mailLang(req.body?.lang);
  if (!isEmailAddress(email)) return void res.status(400).json(apiError('VALIDATION_ERROR', 'Enter a valid email address.', { field: 'email' }));
  if (mailMode() === 'off') return void mailOff(res);
  try {
    const r = await query(`SELECT id, full_name_en, phone FROM users WHERE LOWER(email) = $1 AND email_verified_at IS NULL AND is_active AND auth_provider_id LIKE 'local_signup_%'`, [email]);
    const u = r.rows[0];
    if (u) {
      try {
        await sendSignupCodes(u.id, email, u.phone, lang, u.full_name_en);
      } catch (err) {
        console.error('[Mail] could not send the confirmation email:', (err as Error)?.message);
      }
    }
    accepted(res);
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/auth/forgot-password  { email, lang }
accessRouter.post('/forgot-password', perIp(15 * 60_000, 20), perEmail('forgot', 60 * 60_000, 3), async (req: Request, res: Response): Promise<void> => {
  const email = emailOf(req);
  const lang: MailLang = mailLang(req.body?.lang);
  if (!isEmailAddress(email)) return void res.status(400).json(apiError('VALIDATION_ERROR', 'Enter a valid email address.', { field: 'email' }));
  if (mailMode() === 'off') return void mailOff(res);
  try {
    const r = await query('SELECT id, full_name_en, full_name_ar FROM users WHERE LOWER(email) = $1 AND is_active', [email]);
    const u = r.rows[0];
    if (u) {
      try {
        const name = lang === 'ar' ? u.full_name_ar : u.full_name_en;
        await sendMail(resetPasswordMail(email, lang, name, await issueToken(u.id, 'reset_password', RESET_HOURS)));
        audit(req, 'AUTH_PASSWORD_RESET_REQUESTED', u.id);
      } catch (err) {
        console.error('[Mail] could not send the reset email:', (err as Error)?.message);
      }
    }
    accepted(res); // the same answer whether or not the address has an account
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/auth/reset-password  { token, newPassword, lang }
accessRouter.post('/reset-password', perIp(15 * 60_000, 30), async (req: Request, res: Response): Promise<void> => {
  const { newPassword } = req.body ?? {};
  if (!isStrongPassword(newPassword)) return void res.status(400).json(apiError('WEAK_PASSWORD', 'Use at least 8 characters, including a letter, a number and a symbol.', { field: 'newPassword' }));
  try {
    const t = await findToken(req.body?.token, 'reset_password');
    if (!t || !t.is_active) return void res.status(400).json(apiError('LINK_INVALID', 'This link is not valid any more. Ask for a new one.'));
    const hash = await authProvider.hashPassword(newPassword);
    // Everything or nothing: the new password, the used link and the sign-out of every earlier session.
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        'UPDATE users SET password_hash = $2, password_changed_at = NOW(), updated_at = NOW() WHERE id = $1',
        [t.user_id, hash],
      );
      await client.query(`UPDATE auth_tokens SET used_at = NOW() WHERE id = $1`, [t.id]);
      await client.query(`DELETE FROM auth_tokens WHERE user_id = $1 AND purpose = 'reset_password' AND used_at IS NULL`, [t.user_id]);
      // Every recorded session ends with the reset, so the sessions list never shows a
      // session whose token the password_changed_at check already refuses.
      await client.query(`UPDATE user_sessions SET revoked_at = NOW() WHERE user_id = $1 AND revoked_at IS NULL`, [t.user_id]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    audit(req, 'AUTH_PASSWORD_RESET_COMPLETED', t.user_id);
    const lang = mailLang(req.body?.lang);
    void sendMail(passwordChangedMail(t.email, lang, lang === 'ar' ? t.full_name_ar : t.full_name_en)).catch(() => undefined);
    res.json({ success: true, data: { reset: true } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// -------------------------------------------------------------------------------------------------------
// Profile completion: the same intake as registration, asked after a first Google sign-in (Google gives a name
// and a verified email, never a mobile, a date of birth or an emergency contact). Shown once: a profile counts
// as complete when the required answers are on it, and the app keeps the person here until they are.
// -------------------------------------------------------------------------------------------------------

// GET /api/auth/complete-profile — what is already known, so the screen can prefill it.
accessRouter.get('/complete-profile', authenticate, async (req: Request, res: Response): Promise<void> => {
  try {
    const info = await patientSessionInfo(req.user!.id);
    if (!info.patientProfileId) return void res.status(403).json(apiError('PATIENT_ONLY', 'Only a patient account has a profile to complete.'));
    const p = (
      await query(
        `SELECT full_name_ar, full_name_en, phone, to_char(date_of_birth, 'YYYY-MM-DD') AS date_of_birth, blood_type,
                emergency_contact_name, emergency_contact_phone FROM patient_profiles WHERE id = $1`,
        [info.patientProfileId],
      )
    ).rows[0];
    const measures = await query(
      `SELECT title, value FROM health_entries WHERE patient_id = $1 AND kind = 'measurement' AND deleted_at IS NULL
         AND title IN ('الطول', 'الوزن', 'Height', 'Weight') ORDER BY created_at DESC`,
      [info.patientProfileId],
    );
    const latest = (titles: string[]) => {
      const row = measures.rows.find((m) => titles.includes(m.title));
      return row ? Number(row.value) : null;
    };
    res.json({
      success: true,
      data: {
        fullNameAr: p.full_name_ar,
        fullNameEn: p.full_name_en,
        phone: p.phone,
        dateOfBirth: p.date_of_birth,
        bloodType: p.blood_type,
        emergencyContactName: p.emergency_contact_name,
        emergencyContactPhone: p.emergency_contact_phone,
        heightCm: latest(['الطول', 'Height']),
        weightKg: latest(['الوزن', 'Weight']),
        profileComplete: info.profileComplete,
      },
    });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

// POST /api/auth/complete-profile  { firstName, familyName, phone, dateOfBirth, emergencyContactName,
// emergencyContactPhone, bloodType?, heightCm?, weightKg?, lang }
accessRouter.post('/complete-profile', authenticate, async (req: Request, res: Response): Promise<void> => {
  const intake = parseProfileIntake(req.body);
  if (!intake.ok) return void res.status(400).json(apiError('VALIDATION_ERROR', intake.message, { field: intake.field }));
  const v = intake.value;
  const lang = mailLang(req.body?.lang);
  const name = fullNameOf(v);
  const names = completeName(hasArabic(name) ? { ar: name } : { en: name });
  try {
    const info = await patientSessionInfo(req.user!.id);
    if (!info.patientProfileId) return void res.status(403).json(apiError('PATIENT_ONLY', 'Only a patient account has a profile to complete.'));
    if (await phoneTaken(v.phone, req.user!.id)) return void res.status(409).json(apiError('PHONE_TAKEN', 'This mobile number is already used by another account.', { field: 'phone' }));
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('UPDATE users SET full_name_ar = $2, full_name_en = $3, phone = $4, updated_at = NOW() WHERE id = $1', [req.user!.id, names.ar, names.en, v.phone]);
      await client.query(
        `UPDATE patient_profiles SET full_name_ar = $2, full_name_en = $3, phone = $4, date_of_birth = $5, blood_type = $6,
           emergency_contact_name = $7, emergency_contact_phone = $8, updated_at = NOW() WHERE id = $1`,
        [info.patientProfileId, names.ar, names.en, v.phone, v.dateOfBirth, v.bloodType, v.emergencyContactName, v.emergencyContactPhone],
      );
      await clearIntakeMeasurements((t, pr) => client.query(t, pr as any), info.patientProfileId);
      await insertIntakeMeasurements((t, pr) => client.query(t, pr as any), info.patientProfileId, v, lang);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    audit(req, 'AUTH_PROFILE_COMPLETED', req.user!.id);
    res.json({ success: true, data: { profileComplete: true, patientProfileId: info.patientProfileId, fullNameAr: names.ar, fullNameEn: names.en } });
  } catch (err) {
    res.status(500).json(serverError(err));
  }
});

/** What the site needs to know to explain things honestly: whether email can actually be sent right now, and whether Google sign-in is configured. */
accessRouter.get('/access-status', (_req: Request, res: Response): void => {
  res.json({ success: true, data: { mail: mailMode(), google: googleConfigured() || clerkConfigured(), clerk: clerkConfigured() } });
});
