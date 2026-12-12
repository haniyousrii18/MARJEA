import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { clearOutbox, outbox } from '../src/services/mail/mail.js';
import { clearSmsOutbox, smsOutbox } from '../src/services/sms.js';

// The emergency QR card (Settings > Privacy & sharing): issue, open with no account, revoke,
// reissue — and the public page carries essentials only. Synthetic accounts only.
const PW = 'Sup3rSecret1!';
let n = 0;
const email = () => `emergency-test-${Date.now()}-${n++}@example.test`;

async function cleanup() {
  await pool.query(`DELETE FROM patient_profiles WHERE email LIKE 'emergency-test-%@example.test'`);
  await pool.query(`DELETE FROM users WHERE email LIKE 'emergency-test-%@example.test'`);
}
beforeEach(() => {
  clearOutbox();
  clearSmsOutbox();
});
afterEach(cleanup);
afterAll(cleanup);

async function registeredPatient() {
  const e = email();
  await request(app)
    .post('/api/auth/register')
    .send({
      email: e,
      password: PW,
      lang: 'en',
      firstName: 'Layla',
      familyName: 'Hassan',
      phone: `+966 50 ${String(2000000 + n).slice(1)}`,
      dateOfBirth: '1992-03-04',
      bloodType: 'O+',
      emergencyContactName: 'Omar Hassan',
      emergencyContactPhone: '+966 50 444 5566',
    });
  const codeIn = (text: string) => /\b(\d{6})\b/.exec(text)?.[1] ?? '';
  await request(app)
    .post('/api/auth/verify-code')
    .send({ email: e, emailCode: codeIn(outbox[outbox.length - 1].text), phoneCode: codeIn(smsOutbox[smsOutbox.length - 1].text) });
  const login = await request(app).post('/api/auth/login').send({ email: e, password: PW });
  expect(login.status).toBe(200);
  const patientId = (await pool.query('SELECT id FROM patient_profiles WHERE email = $1', [e])).rows[0].id as string;
  const userId = (await pool.query('SELECT id FROM users WHERE email = $1', [e])).rows[0].id as string;
  return { email: e, patientId, userId, auth: { Authorization: `Bearer ${login.body.data.token}` } };
}

const status = async (auth: Record<string, string>) => {
  const res = await request(app).get('/api/account/emergency-card').set(auth);
  expect(res.status).toBe(200);
  return res.body.data;
};
const issue = (auth: Record<string, string>) => request(app).post('/api/account/emergency-card/issue').set(auth);
const open = (token: unknown) => request(app).post('/api/emergency-view/view').send({ token });

describe('emergency card lifecycle', () => {
  it('issues once, opens with no account, and revoking kills the QR immediately', async () => {
    const p = await registeredPatient();
    expect(await status(p.auth)).toMatchObject({ active: false, issuedAt: null, viewCount: 0 });

    const issued = await issue(p.auth);
    expect(issued.status).toBe(201);
    const token = issued.body.data.token as string;
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(issued.body.data.essentials).toMatchObject({ bloodType: 'O+', emergencyContact: { name: 'Omar Hassan' } });

    const active = await status(p.auth);
    expect(active.active).toBe(true);
    expect(active.issuedAt).toBeTruthy();
    expect(active).not.toHaveProperty('token');

    // A second first-issue is refused: replacing a card is the deliberate reissue step.
    expect((await issue(p.auth)).status).toBe(409);

    const view = await open(token);
    expect(view.status).toBe(200);
    expect(view.headers['cache-control']).toContain('no-store');
    expect(view.body.data.essentials.nameEn).toContain('Layla');

    const revoked = await request(app).post('/api/account/emergency-card/revoke').set(p.auth);
    expect(revoked.body.data).toMatchObject({ active: false, revoked: true });
    expect((await status(p.auth)).active).toBe(false);

    // The dead QR and a made-up one answer identically: nothing is confirmed.
    const dead = await open(token);
    const unknown = await open('A'.repeat(43));
    const malformed = await open('not-a-token');
    for (const res of [dead, unknown, malformed]) {
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('EMERGENCY_CARD_NOT_FOUND');
      expect(JSON.stringify(res.body)).not.toContain('Layla');
    }
  });

  it('reissuing kills the old QR and the new one works', async () => {
    const p = await registeredPatient();
    const first = (await issue(p.auth)).body.data.token as string;
    expect((await open(first)).status).toBe(200);

    const reissued = await request(app).post('/api/account/emergency-card/reissue').set(p.auth);
    expect(reissued.status).toBe(201);
    const second = reissued.body.data.token as string;
    expect(second).not.toBe(first);

    expect((await open(first)).status).toBe(404);
    expect((await open(second)).status).toBe(200);

    const rows = await pool.query('SELECT revoked_at FROM emergency_cards WHERE patient_id = $1 ORDER BY issued_at', [p.patientId]);
    expect(rows.rows).toHaveLength(2);
    expect(rows.rows[0].revoked_at).toBeTruthy();
    expect(rows.rows[1].revoked_at).toBeNull();
  });

  it('stores only the hash, never the token', async () => {
    const p = await registeredPatient();
    const token = (await issue(p.auth)).body.data.token as string;
    const rows = await pool.query('SELECT token_hash FROM emergency_cards WHERE patient_id = $1', [p.patientId]);
    expect(rows.rows[0].token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(rows.rows[0].token_hash).not.toBe(token);
  });
});

describe('essentials only', () => {
  it('shows active conditions, current medications and allergies — no documents, email, ID or history', async () => {
    const p = await registeredPatient();
    const entry = (kind: string, title: string, extra: Record<string, unknown> = {}) =>
      pool.query(
        `INSERT INTO health_entries (patient_id, kind, title, status, dose, frequency, reaction, severity, review_status, confirmed_at)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())`,
        [p.patientId, kind, title, extra.status ?? 'active', extra.dose ?? null, extra.frequency ?? null, extra.reaction ?? null, extra.severity ?? null, extra.review ?? 'confirmed']
      );
    await entry('condition', 'Type 2 diabetes');
    await entry('condition', 'Old fracture', { status: 'past' });
    await entry('condition', 'Unconfirmed guess', { review: 'needs_review' });
    await entry('medication', 'Metformin', { dose: '500 mg', frequency: 'twice daily' });
    await entry('medication', 'Stopped antibiotic', { status: 'past' });
    await entry('allergy', 'Penicillin', { reaction: 'Rash', severity: 'severe' });
    // The same allergy recorded by a center too: it must appear once, with both languages.
    await pool.query(
      `INSERT INTO patient_allergies (patient_id, allergen_ar, allergen_en, reaction_ar, reaction_en, severity)
       VALUES ($1, 'بنسلين', 'Penicillin', 'طفح جلدي', 'Rash', 'severe')`,
      [p.patientId]
    );
    await pool.query(
      `INSERT INTO documents (patient_id, file_name, title, storage_path, mime_type, file_size, uploaded_by)
       VALUES ($1, 'secret-scan.pdf', 'Secret scan title', 'nowhere/secret-scan.pdf', 'application/pdf', 10, $2)`,
      [p.patientId, p.userId]
    );

    const token = (await issue(p.auth)).body.data.token as string;
    const view = await open(token);
    expect(view.status).toBe(200);
    const e = view.body.data.essentials;
    expect(Object.keys(e).sort()).toEqual(
      ['allergies', 'bloodType', 'conditions', 'emergencyContact', 'lastUpdatedAt', 'medications', 'nameAr', 'nameEn'].sort()
    );
    expect(e.conditions).toEqual(['Type 2 diabetes']);
    expect(e.medications).toEqual([{ name: 'Metformin', dose: '500 mg', frequency: 'twice daily' }]);
    expect(e.allergies).toHaveLength(1);
    expect(e.allergies[0]).toMatchObject({ nameAr: 'بنسلين', nameEn: 'Penicillin', severity: 'severe' });
    expect(e.emergencyContact).toEqual({ name: 'Omar Hassan', phone: '+966 50 444 5566' });
    expect(e.lastUpdatedAt).toBeTruthy();

    const whole = JSON.stringify(view.body);
    for (const absent of ['Secret scan', 'secret-scan', p.email, '1992-03-04', 'national', 'document']) {
      expect(whole.toLowerCase()).not.toContain(absent.toLowerCase());
    }
  });
});

describe('isolation and access log', () => {
  it('another patient cannot see or revoke the card, and the endpoints need a sign-in', async () => {
    const mine = await registeredPatient();
    const other = await registeredPatient();
    const token = (await issue(mine.auth)).body.data.token as string;

    expect((await status(other.auth)).active).toBe(false);
    const otherRevoke = await request(app).post('/api/account/emergency-card/revoke').set(other.auth);
    expect(otherRevoke.body.data).toMatchObject({ active: false, revoked: false });
    expect((await open(token)).status).toBe(200);

    expect((await request(app).get('/api/account/emergency-card')).status).toBe(401);
    expect((await request(app).post('/api/account/emergency-card/issue')).status).toBe(401);
    expect((await request(app).post('/api/account/emergency-card/revoke')).status).toBe(401);
  });

  it('records each opening for the patient and audit-logs issue, reissue and revoke', async () => {
    const p = await registeredPatient();
    const token = (await issue(p.auth)).body.data.token as string;
    await open(token);
    await open(token);

    const active = await status(p.auth);
    expect(active.viewCount).toBe(2);
    expect(active.lastViewedAt).toBeTruthy();

    await request(app).post('/api/account/emergency-card/reissue').set(p.auth);
    await open(token); // the dead QR: recorded as a denied attempt, answered neutrally
    await request(app).post('/api/account/emergency-card/revoke').set(p.auth);

    const events = await pool.query(
      `SELECT ev.event FROM emergency_card_access_events ev
         JOIN emergency_cards c ON c.id = ev.card_id WHERE c.patient_id = $1 ORDER BY ev.occurred_at, ev.id`,
      [p.patientId]
    );
    expect(events.rows.map((r) => r.event)).toEqual(['view', 'view', 'denied_revoked']);

    const audit = await pool.query(
      `SELECT action FROM audit_logs WHERE resource_type = 'emergency_card' AND actor_email = $1 ORDER BY created_at, id`,
      [p.email]
    );
    expect(audit.rows.map((r) => r.action)).toEqual(['EMERGENCY_CARD_ISSUED', 'EMERGENCY_CARD_REISSUED', 'EMERGENCY_CARD_REVOKED']);
  });
});
