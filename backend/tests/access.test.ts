import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { ENV } from '../src/config/env.js';
import { clearOutbox, mailMode, outbox } from '../src/services/mail/mail.js';
import { clearSmsOutbox, smsOutbox } from '../src/services/sms.js';
import { isEmailAddress, isStrongPassword } from '../src/services/passwordPolicy.js';

// Sign-up, email confirmation, forgot and reset password. Mail goes to the in-memory dev outbox: nothing is sent anywhere.
const PW = 'Sup3rSecret1!';
const NEW_PW = 'Another9Pass!';
const api = (path: string) => request(app).post(`/api/auth${path}`);
let n = 0;
const email = () => `access-test-${Date.now()}-${n++}@example.test`;
const tokenIn = (text: string, kind: 'verify-email' | 'reset-password') => new RegExp(`#/${kind}/([A-Za-z0-9_-]{43})`).exec(text)?.[1] ?? '';
const last = () => outbox[outbox.length - 1];
const codeIn = (text: string) => /\b(\d{6})\b/.exec(text)?.[1] ?? '';
const lastCodes = () => ({ emailCode: codeIn(last().text), phoneCode: codeIn(smsOutbox[smsOutbox.length - 1].text) });
let phoneSeq = 0;
const phone = () => `+9665${String(Date.now()).slice(-6)}${phoneSeq++ % 10}${phoneSeq % 10}`;

async function cleanup() {
  await pool.query(`DELETE FROM patient_profiles WHERE email LIKE 'access-test-%@example.test'`);
  await pool.query(`DELETE FROM users WHERE email LIKE 'access-test-%@example.test'`);
}
beforeEach(() => {
  clearOutbox();
  clearSmsOutbox();
});
afterEach(cleanup);
afterAll(cleanup);

/** A complete registration: the personal details are asked once, at sign-up, and land on the patient profile. */
const INTAKE = {
  firstName: 'Layla',
  familyName: 'Hassan',
  phone: '+966 50 111 2233',
  dateOfBirth: '1992-03-04',
  emergencyContactName: 'Omar Hassan',
  emergencyContactPhone: '+966 50 444 5566',
};
async function register(e: string, extra: Record<string, unknown> = {}) {
  return api('/register').send({ email: e, password: PW, lang: 'en', ...INTAKE, phone: phone(), ...extra });
}
async function registerAndVerify(e: string) {
  await register(e);
  await api('/verify-code').send({ email: e, ...lastCodes() });
}

describe('input rules', () => {
  it('accepts sensible emails and strong passwords only', () => {
    expect(isEmailAddress('a@b.co')).toBe(true);
    expect(isEmailAddress('a b@c.com')).toBe(false);
    expect(isEmailAddress('nope')).toBe(false);
    expect(isStrongPassword('abcdefg1!')).toBe(true);
    expect(isStrongPassword('abcdefg1')).toBe(false); // no symbol
    expect(isStrongPassword('short1!')).toBe(false);
    expect(isStrongPassword('allletters!')).toBe(false);
    expect(isStrongPassword('12345678!')).toBe(false);
    expect(isStrongPassword('a1!' + 'x'.repeat(80))).toBe(false); // longer than bcrypt reads
  });
  it('rejects bad registrations with a field and sends nothing', async () => {
    expect((await register('not-an-email')).body.error).toMatchObject({ code: 'VALIDATION_ERROR', details: { field: 'email' } });
    expect((await register(email(), { firstName: '' })).body.error.details.field).toBe('firstName');
    expect((await register(email(), { password: 'weak' })).body.error).toMatchObject({ code: 'WEAK_PASSWORD', details: { field: 'password' } });
    expect((await register(email(), { password: 'NoSymbol123' })).body.error).toMatchObject({ code: 'WEAK_PASSWORD', details: { field: 'password' } });
    expect(outbox).toHaveLength(0);
  });
});

describe('sign-up with a real email and mobile', () => {
  it('creates an unconfirmed account and sends a code by email and by SMS; sign-in waits for both', async () => {
    const e = email();
    const res = await register(e, { phone: '+966501112233' });
    expect(res.status).toBe(202);
    expect(res.body).toEqual({ success: true, data: { accepted: true } });
    expect(outbox).toHaveLength(1);
    expect(last().to).toBe(e);
    expect(last().text).toMatch(/\b\d{6}\b/);
    expect(last().text).not.toMatch(/verify-email/); // a code, not a link
    expect(smsOutbox).toHaveLength(1);
    expect(smsOutbox[0].to).toBe('+966501112233');

    const before = await api('/login').send({ email: e, password: PW });
    expect(before.status).toBe(403);
    expect(before.body.error.code).toBe('EMAIL_NOT_VERIFIED');

    const profile = await pool.query('SELECT national_id, gender FROM patient_profiles WHERE email = $1', [e]);
    expect(profile.rows[0]).toEqual({ national_id: null, gender: null }); // never invented
  });

  it('confirms with both codes, once, and then signs in with a patient profile', async () => {
    const e = email();
    await register(e);
    const codes = lastCodes();
    expect((await api('/verify-code').send({ email: e, ...codes })).body).toEqual({ success: true, data: { verified: true } });
    expect((await api('/verify-code').send({ email: e, ...codes })).body.error.code).toBe('CODE_INVALID'); // single use
    const login = await api('/login').send({ email: e, password: PW });
    expect(login.status).toBe(200);
    expect(login.body.data.user.patientProfileId).toBeTruthy();
    const row = await pool.query('SELECT phone_verified_at FROM users WHERE email = $1', [e]);
    expect(row.rows[0].phone_verified_at).toBeTruthy();
  });

  it('stores only hashes of the codes', async () => {
    const e = email();
    await register(e);
    const { emailCode } = lastCodes();
    const rows = await pool.query(`SELECT channel, code_hash FROM verification_codes c JOIN users u ON u.id = c.user_id WHERE u.email = $1 ORDER BY channel`, [e]);
    expect(rows.rows.map((r) => r.channel)).toEqual(['email', 'phone']);
    expect(rows.rows[0].code_hash).toHaveLength(64);
    expect(rows.rows[0].code_hash).not.toContain(emailCode);
  });

  it('needs BOTH codes right: a wrong or missing one, or an expired code, confirms nothing', async () => {
    const e = email();
    await register(e);
    const { emailCode, phoneCode } = lastCodes();
    const wrong = emailCode === '000000' ? '111111' : '000000';
    expect((await api('/verify-code').send({ email: e, emailCode: wrong, phoneCode })).body.error.code).toBe('CODE_INVALID');
    expect((await api('/verify-code').send({ email: e, emailCode, phoneCode: wrong })).body.error.code).toBe('CODE_INVALID');
    expect((await api('/verify-code').send({ email: e, emailCode })).body.error.code).toBe('CODE_INVALID');
    expect((await api('/verify-code').send({ email: e, emailCode: 'abcdef', phoneCode })).body.error.code).toBe('CODE_INVALID');
    expect((await api('/login').send({ email: e, password: PW })).status).toBe(403);
    await pool.query(`UPDATE verification_codes SET expires_at = NOW() - INTERVAL '1 minute' WHERE user_id = (SELECT id FROM users WHERE email = $1)`, [e]);
    expect((await api('/verify-code').send({ email: e, emailCode, phoneCode })).body.error.code).toBe('CODE_INVALID');
  });

  it('kills the codes after five wrong tries, so they cannot be guessed', async () => {
    const e = email();
    await register(e);
    const { emailCode, phoneCode } = lastCodes();
    const wrong = emailCode === '000000' ? '111111' : '000000';
    for (let i = 0; i < 5; i++) await api('/verify-code').send({ email: e, emailCode: wrong, phoneCode });
    expect((await api('/verify-code').send({ email: e, emailCode, phoneCode })).body.error.code).toBe('CODE_INVALID'); // even the right ones
    clearOutbox();
    clearSmsOutbox();
    await api('/resend-verification').send({ email: e });
    expect((await api('/verify-code').send({ email: e, ...lastCodes() })).body.success).toBe(true); // new codes work
  });

  it('one email, one account: registering a confirmed address again changes nothing and mails the owner', async () => {
    const e = email();
    await registerAndVerify(e);
    clearOutbox();
    clearSmsOutbox();
    const again = await register(e, { password: 'Intruder99pw!' });
    expect(again.status).toBe(202);
    expect(again.body).toEqual({ success: true, data: { accepted: true } }); // same answer as a new address
    expect(last().subject).toMatch(/already have/i);
    expect(smsOutbox).toHaveLength(0);
    expect((await api('/login').send({ email: e, password: PW })).status).toBe(200);
    expect((await api('/login').send({ email: e, password: 'Intruder99pw!' })).status).toBe(401);
  });

  it('one mobile number, one account: a number confirmed elsewhere is refused, an unconfirmed one does not hold it', async () => {
    const owner = email();
    const ph = phone();
    await register(owner, { phone: ph });
    const pending = email();
    // not confirmed yet: another sign-up may still use the number
    expect((await register(pending, { phone: ph })).status).toBe(202);
    await api('/verify-code').send({ email: owner, emailCode: codeIn(outbox.find((m) => m.to === owner)!.text), phoneCode: codeIn(smsOutbox.find((m) => m.to === ph)!.text) });
    // now confirmed: refused for newcomers, even written differently
    const res = await register(email(), { phone: ph.replace('+966', '00966').replace(/(\d{3})(\d{3})/, '$1 $2') });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatchObject({ code: 'PHONE_TAKEN', details: { field: 'phone' } });
    // and the pending one cannot confirm it any more
    const lastToPending = outbox.filter((m) => m.to === pending).pop()!;
    const smsToPending = smsOutbox.filter((m) => m.to === ph).pop()!;
    const done = await api('/verify-code').send({ email: pending, emailCode: codeIn(lastToPending.text), phoneCode: codeIn(smsToPending.text) });
    expect(done.status).toBe(409);
    expect(done.body.error.code).toBe('PHONE_TAKEN');
  });

  it('an unconfirmed registration is replaced by the latest one, and only the newest codes work', async () => {
    const e = email();
    await register(e);
    const first = lastCodes();
    await register(e, { password: NEW_PW });
    const second = lastCodes();
    expect((await api('/verify-code').send({ email: e, ...first })).body.error?.code).toBe('CODE_INVALID');
    expect((await api('/verify-code').send({ email: e, ...second })).body.success).toBe(true);
    expect((await api('/login').send({ email: e, password: PW })).status).toBe(401);
    expect((await api('/login').send({ email: e, password: NEW_PW })).status).toBe(200);
  });

  it('resends the codes only to an unconfirmed account, answering the same either way', async () => {
    const unconfirmed = email();
    await register(unconfirmed);
    clearOutbox();
    clearSmsOutbox();
    const a = await api('/resend-verification').send({ email: unconfirmed });
    expect(outbox).toHaveLength(1);
    expect(smsOutbox).toHaveLength(1);
    const b = await api('/resend-verification').send({ email: email() });
    expect(outbox).toHaveLength(1);
    expect(a.status).toBe(202);
    expect(b.body).toEqual(a.body);
  });

  it('writes Arabic emails when the page was in Arabic', async () => {
    await register(email(), { lang: 'ar' });
    expect(last().subject).toMatch(/[؀-ۿ]/);
    expect(last().html).toContain('dir="rtl"');
  });

  it('refuses digits in a name and letters in a phone number', async () => {
    expect((await register(email(), { firstName: 'Layla2' })).body.error.details.field).toBe('firstName');
    expect((await register(email(), { familyName: '123' })).body.error.details.field).toBe('familyName');
    expect((await register(email(), { emergencyContactName: 'Omar 5' })).body.error.details.field).toBe('emergencyContactName');
    expect((await register(email(), { phone: 'abc-defg-hij' })).body.error.details.field).toBe('phone');
    expect(outbox).toHaveLength(0);
  });
});

describe('forgot and reset password', () => {
  it('answers the same for a known and an unknown address, and mails only the known one', async () => {
    const known = email();
    await registerAndVerify(known);
    clearOutbox();
    const a = await api('/forgot-password').send({ email: known, lang: 'en' });
    expect(outbox).toHaveLength(1);
    expect(last().text).toMatch(/#\/reset-password\/[A-Za-z0-9_-]{43}/);
    const b = await api('/forgot-password').send({ email: email(), lang: 'en' });
    expect(outbox).toHaveLength(1);
    expect(a.status).toBe(202);
    expect(b.status).toBe(202);
    expect(b.body).toEqual(a.body);
  });

  it('chooses a new password with the link, once, and signs out sessions that were open', async () => {
    const e = email();
    await registerAndVerify(e);
    const old = (await api('/login').send({ email: e, password: PW })).body.data.token;
    await new Promise((r) => setTimeout(r, 1100)); // tokens are dated to the second

    clearOutbox();
    await api('/forgot-password').send({ email: e, lang: 'en' });
    const token = tokenIn(last().text, 'reset-password');

    expect((await api('/reset-password').send({ token, newPassword: 'weak' })).body.error.code).toBe('WEAK_PASSWORD');
    const done = await api('/reset-password').send({ token, newPassword: NEW_PW, lang: 'en' });
    expect(done.body).toEqual({ success: true, data: { reset: true } });
    expect((await api('/reset-password').send({ token, newPassword: 'Third3Password!' })).body.error.code).toBe('LINK_INVALID'); // once

    expect((await api('/login').send({ email: e, password: PW })).status).toBe(401);
    expect((await api('/login').send({ email: e, password: NEW_PW })).status).toBe(200);
    expect((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${old}`)).status).toBe(401); // the earlier session is gone
    expect(outbox.some((m) => /password was changed/i.test(m.subject))).toBe(true); // and the owner is told
  });

  it('a reset link does not skip the mobile check: an unconfirmed account still waits for its codes', async () => {
    const e = email();
    await register(e);
    clearOutbox();
    await api('/forgot-password').send({ email: e });
    await api('/reset-password').send({ token: tokenIn(last().text, 'reset-password'), newPassword: NEW_PW });
    expect((await api('/login').send({ email: e, password: NEW_PW })).status).toBe(403);
  });

  it('a newer reset email cancels the older link; an expired link is refused', async () => {
    const e = email();
    await registerAndVerify(e);
    clearOutbox();
    await api('/forgot-password').send({ email: e });
    const older = tokenIn(last().text, 'reset-password');
    await api('/forgot-password').send({ email: e });
    const newer = tokenIn(last().text, 'reset-password');
    expect((await api('/reset-password').send({ token: older, newPassword: NEW_PW })).body.error.code).toBe('LINK_INVALID');
    await pool.query(`UPDATE auth_tokens SET expires_at = NOW() - INTERVAL '1 second' WHERE user_id = (SELECT id FROM users WHERE email = $1)`, [e]);
    expect((await api('/reset-password').send({ token: newer, newPassword: NEW_PW })).body.error.code).toBe('LINK_INVALID');
  });

  it('limits how often one address can be asked about', async () => {
    const e = email();
    const codes = [];
    for (let i = 0; i < 4; i++) codes.push((await api('/forgot-password').send({ email: e })).status);
    expect(codes).toEqual([202, 202, 202, 429]);
  });
});

describe('when email is not configured', () => {
  const saved = { env: ENV.NODE_ENV, host: ENV.SMTP_HOST };
  afterEach(() => {
    ENV.NODE_ENV = saved.env;
    ENV.SMTP_HOST = saved.host;
  });
  it('says so plainly instead of pretending, in production without SMTP', async () => {
    ENV.NODE_ENV = 'production';
    ENV.SMTP_HOST = '';
    expect(mailMode()).toBe('off');
    for (const [path, body] of [['/register', { email: email(), password: PW, ...INTAKE }], ['/forgot-password', { email: email() }], ['/resend-verification', { email: email() }]] as const) {
      const res = await api(path).send(body);
      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe('EMAIL_NOT_CONFIGURED');
    }
    const created = await pool.query(`SELECT 1 FROM users WHERE email LIKE 'access-test-%@example.test'`);
    expect(created.rowCount).toBe(0);
  });
  it('names the text-message setup when only SMS is missing (SMTP set, production)', async () => {
    ENV.NODE_ENV = 'production';
    ENV.SMTP_HOST = 'smtp.example.test';
    const res = await api('/register').send({ email: email(), password: PW, ...INTAKE });
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SMS_NOT_CONFIGURED');
  });
  it('reports the mode, and uses SMTP only when it is configured', async () => {
    ENV.SMTP_HOST = '';
    expect((await request(app).get('/api/auth/access-status')).body.data.mail).toBe('dev');
    ENV.SMTP_HOST = 'smtp.example.test';
    expect(mailMode()).toBe('smtp');
  });
});

describe('existing accounts are untouched', () => {
  it('the seeded demo patient still signs in without confirming anything', async () => {
    expect((await api('/login').send({ email: 'patient@marjea.health', password: 'Password123!' })).status).toBe(200);
  });
});
