import fs from 'fs';
import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { issueSessionToken } from '../src/services/sessions.js';
import { clearOutbox, outbox } from '../src/services/mail/mail.js';
import { clearSmsOutbox, smsOutbox } from '../src/services/sms.js';
import { generateToken, hashToken } from '../src/services/health/shareToken.js';
import { resolveStoredPath, saveFile } from '../src/services/storageService.js';
import { as } from './helpers.js';

// Data export (PDF summary + FHIR bundle) and account deletion from Settings > Privacy & sharing.
// Synthetic accounts only; mail stays in the dev outbox.
const PW = 'Sup3rSecret1!';
let n = 0;
const email = () => `export-test-${Date.now()}-${n++}@example.test`;

async function cleanup() {
  await pool.query(`DELETE FROM patient_profiles WHERE email LIKE 'export-test-%@example.test'`);
  await pool.query(`DELETE FROM users WHERE email LIKE 'export-test-%@example.test'`);
}
beforeEach(() => { clearOutbox(); clearSmsOutbox(); });
afterEach(cleanup);
afterAll(cleanup);

async function signedInPatient() {
  const e = email();
  await request(app)
    .post('/api/auth/register')
    .send({
      email: e,
      password: PW,
      lang: 'en',
      firstName: 'Layla',
      familyName: 'Hassan',
      phone: `+966 50 111 ${String(2200 + n).slice(-4)}`,
      dateOfBirth: '1992-03-04',
      emergencyContactName: 'Omar Hassan',
      emergencyContactPhone: '+966 50 444 5566',
      bloodType: 'O+',
      heightCm: 165,
      weightKg: 60,
    });
  const codeIn = (text: string) => /\b(\d{6})\b/.exec(text)?.[1] ?? '';
  await request(app).post('/api/auth/verify-code').send({
    email: e,
    emailCode: codeIn(outbox[outbox.length - 1].text),
    phoneCode: codeIn(smsOutbox[smsOutbox.length - 1].text),
  });
  const login = await request(app).post('/api/auth/login').send({ email: e, password: PW });
  const user = (await pool.query('SELECT id FROM users WHERE email = $1', [e])).rows[0];
  const patient = (await pool.query('SELECT id FROM patient_profiles WHERE user_id = $1', [user.id])).rows[0];
  return { email: e, userId: user.id as string, patientId: patient.id as string, auth: { Authorization: `Bearer ${login.body.data.token}` } };
}

async function addEntry(patientId: string, kind: string, title: string, extra: Record<string, unknown> = {}) {
  const cols = ['patient_id', 'kind', 'title', ...Object.keys(extra)];
  const vals = [patientId, kind, title, ...Object.values(extra)];
  await pool.query(
    `INSERT INTO health_entries (${cols.join(', ')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(', ')})`,
    vals
  );
}

describe('FHIR export', () => {
  it('returns an R4 Bundle of the patient’s own record, dated and sourced, and nothing of anyone else’s', async () => {
    const mine = await signedInPatient();
    const other = await signedInPatient();
    await addEntry(mine.patientId, 'condition', 'Hypertension', { status: 'active', start_date: '2024-01-15', source: 'patient', review_status: 'confirmed' });
    await addEntry(mine.patientId, 'medication', 'Metformin', { status: 'active', dose: '500mg', frequency: 'twice daily', start_date: '2024-02-01' });
    await addEntry(mine.patientId, 'allergy', 'Penicillin', { status: 'active', reaction: 'Rash', severity: 'severe' });
    await addEntry(mine.patientId, 'procedure', 'Appendectomy', { status: 'past', event_date: '2019-06-01' });
    await addEntry(mine.patientId, 'measurement', 'Blood pressure', { value: '120/80', unit: 'mmHg', event_date: '2026-12-01' });
    await addEntry(mine.patientId, 'visit', 'Cardiology follow-up', { event_date: '2026-11-20', provider_name: 'Dr. Sara' });
    await addEntry(other.patientId, 'condition', 'Other Patient Secret Condition', { status: 'active' });

    const res = await request(app).get('/api/account/export/fhir?lang=en').set(mine.auth);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/fhir+json');
    expect(res.headers['content-disposition']).toContain('attachment');
    expect(res.headers['cache-control']).toBe('no-store');

    const bundle = JSON.parse(res.text);
    expect(bundle.resourceType).toBe('Bundle');
    expect(bundle.type).toBe('collection');
    expect(bundle.timestamp).toBeTruthy();
    expect(bundle.total).toBe(bundle.entry.length);
    const byType = (type: string) => bundle.entry.map((e: any) => e.resource).filter((r: any) => r.resourceType === type);
    for (const type of ['Patient', 'Condition', 'MedicationStatement', 'AllergyIntolerance', 'Procedure', 'Observation', 'Encounter']) {
      expect(byType(type).length, type).toBeGreaterThan(0);
    }
    expect(res.text).not.toContain('Other Patient Secret Condition');

    const patient = byType('Patient')[0];
    expect(patient.birthDate).toBe('1992-03-04');
    expect(patient.name.map((x: any) => x.text).join(' ')).toContain('Layla');
    const condition = byType('Condition')[0];
    expect(condition.code.text).toBe('Hypertension');
    expect(condition.onsetDateTime).toBe('2024-01-15');
    expect(condition.subject.reference).toBe(`Patient/${mine.patientId}`);
    expect(condition.extension).toContainEqual(expect.objectContaining({ valueString: 'patient' }));
    expect(condition.extension).toContainEqual(expect.objectContaining({ valueString: 'confirmed' }));
    const allergy = byType('AllergyIntolerance')[0];
    expect(allergy.criticality).toBe('high');
    expect(allergy.reaction[0].manifestation[0].text).toBe('Rash');
    // Every reference resolves to an entry in the bundle.
    const urls = new Set(bundle.entry.map((e: any) => e.fullUrl));
    for (const e of bundle.entry) {
      const ref = e.resource.subject?.reference ?? e.resource.patient?.reference;
      if (ref) expect(urls.has(ref)).toBe(true);
    }
    // The export itself is audit-logged, without its contents.
    const audit = await pool.query(`SELECT details FROM audit_logs WHERE actor_id = $1 AND action = 'ACCOUNT_DATA_EXPORTED'`, [mine.userId]);
    expect(audit.rows.length).toBe(1);
    expect(JSON.stringify(audit.rows[0].details)).not.toContain('Hypertension');
  });

  it('refuses staff and signed-out callers', async () => {
    const doctor = await as.doctorNoor();
    expect((await request(app).get('/api/account/export/fhir').set({ Authorization: `Bearer ${doctor}` })).status).toBe(403);
    expect((await request(app).get('/api/account/export/pdf')).status).toBe(401);
    expect((await request(app).post('/api/account/delete').send({ password: PW })).status).toBe(401);
  });
});

describe('PDF export', () => {
  it('returns a real PDF summary in Arabic and in English', async () => {
    const mine = await signedInPatient();
    await addEntry(mine.patientId, 'condition', 'ارتفاع ضغط الدم', { status: 'active', start_date: '2024-01-15' });
    await addEntry(mine.patientId, 'medication', 'Metformin', { status: 'active', dose: '500mg' });
    for (const lang of ['ar', 'en']) {
      const res = await request(app)
        .get(`/api/account/export/pdf?lang=${lang}`)
        .set(mine.auth)
        .buffer(true)
        .parse((r, cb) => {
          const chunks: Buffer[] = [];
          r.on('data', (c: Buffer) => chunks.push(c));
          r.on('end', () => cb(null, Buffer.concat(chunks)));
        });
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain('application/pdf');
      const body = res.body as Buffer;
      expect(body.subarray(0, 5).toString()).toBe('%PDF-');
      expect(body.length).toBeGreaterThan(5000);
    }
  });
});

describe('account deletion', () => {
  it('refuses a wrong password and leaves the account untouched', async () => {
    const mine = await signedInPatient();
    const res = await request(app).post('/api/account/delete').set(mine.auth).send({ password: 'WrongPass1!' });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CURRENT_PASSWORD_INCORRECT');
    expect((await request(app).get('/api/account').set(mine.auth)).status).toBe(200);
  });

  it('deletes account, record, document files and shares; other patients are untouched; audit keeps no identity', async () => {
    const mine = await signedInPatient();
    const other = await signedInPatient();
    await addEntry(mine.patientId, 'condition', 'Hypertension', { status: 'active' });
    await addEntry(other.patientId, 'condition', 'Other Condition', { status: 'active' });
    const storagePath = await saveFile(Buffer.from('%PDF-1.4 synthetic'), '.pdf');
    await pool.query(
      `INSERT INTO documents (patient_id, file_name, storage_path, mime_type, file_size, uploaded_by, doc_type, title)
       VALUES ($1, 'lab.pdf', $2, 'application/pdf', 18, $3, 'lab_report', 'Lab report')`,
      [mine.patientId, storagePath, mine.userId]
    );
    const token = generateToken();
    await pool.query(
      `INSERT INTO record_shares (patient_id, token_hash, label, snapshot, expires_at)
       VALUES ($1, $2, 'Visit', '{"v":1}'::jsonb, NOW() + INTERVAL '1 day')`,
      [mine.patientId, hashToken(token)]
    );
    expect((await request(app).post('/api/share-view/view').send({ token })).status).toBe(200);
    const fileOnDisk = resolveStoredPath(storagePath)!;
    expect(fs.existsSync(fileOnDisk)).toBe(true);

    const res = await request(app).post('/api/account/delete').set(mine.auth).send({ password: PW });
    expect(res.status).toBe(200);

    // Signed out everywhere: the old token and a fresh login both fail.
    expect((await request(app).get('/api/account').set(mine.auth)).status).toBe(401);
    expect((await request(app).post('/api/auth/login').send({ email: mine.email, password: PW })).status).not.toBe(200);
    // The share link is dead immediately.
    expect((await request(app).post('/api/share-view/view').send({ token })).status).toBe(404);
    // Rows and file are gone.
    for (const [table, where, value] of [
      ['users', 'id', mine.userId],
      ['patient_profiles', 'id', mine.patientId],
      ['health_entries', 'patient_id', mine.patientId],
      ['documents', 'patient_id', mine.patientId],
      ['record_shares', 'patient_id', mine.patientId],
    ] as const) {
      const rows = await pool.query(`SELECT COUNT(*)::int AS c FROM ${table} WHERE ${where} = $1`, [value]);
      expect(rows.rows[0].c, table).toBe(0);
    }
    expect(fs.existsSync(fileOnDisk)).toBe(false);
    // The other patient is untouched.
    expect((await request(app).get('/api/account').set(other.auth)).status).toBe(200);
    const otherEntries = await pool.query('SELECT COUNT(*)::int AS c FROM health_entries WHERE patient_id = $1', [other.patientId]);
    expect(otherEntries.rows[0].c).toBeGreaterThan(0);
    // Audit: a deletion was recorded with counts only, and no audit row still carries the deleted email.
    const deleted = await pool.query(`SELECT actor_id, actor_email, details FROM audit_logs WHERE action = 'ACCOUNT_DELETED' ORDER BY created_at DESC LIMIT 1`);
    expect(deleted.rows[0].actor_id).toBeNull();
    expect(deleted.rows[0].actor_email).toBeNull();
    expect(JSON.stringify(deleted.rows[0].details)).not.toContain(mine.email);
    const leaked = await pool.query('SELECT COUNT(*)::int AS c FROM audit_logs WHERE actor_email = $1', [mine.email]);
    expect(leaked.rows[0].c).toBe(0);
  });

  it('a Google-only account confirms by typing its email', async () => {
    const e = email();
    const user = (
      await pool.query(
        `INSERT INTO users (auth_provider_id, google_sub, email, password_hash, full_name_ar, full_name_en, system_role, is_active, email_verified_at)
         VALUES ($1, $2, $3, NULL, 'ليلى حسن', 'Layla Hassan', 'user', true, NOW()) RETURNING id`,
        [`google_${Date.now()}`, `sub-${Date.now()}`, e]
      )
    ).rows[0];
    await pool.query(
      `INSERT INTO patient_profiles (user_id, national_id, full_name_ar, full_name_en, date_of_birth, gender, phone, email)
       VALUES ($1, $2, 'ليلى حسن', 'Layla Hassan', '1992-03-04', 'female', '+966501112233', $3)`,
      [user.id, `9${Date.now()}`.slice(0, 10), e]
    );
    // A real session, as a Google sign-in would issue: tokens without a session are refused.
    const token = await issueSessionToken({ id: user.id, email: e, systemRole: 'user' }, { ip: '127.0.0.1', headers: {} }, { remember: true, provider: 'google' });
    const auth = { Authorization: `Bearer ${token}` };

    const wrong = await request(app).post('/api/account/delete').set(auth).send({ confirmEmail: 'someone-else@example.test' });
    expect(wrong.status).toBe(403);
    expect(wrong.body.error.code).toBe('CONFIRMATION_MISMATCH');
    expect((await request(app).get('/api/account').set(auth)).status).toBe(200);

    const res = await request(app).post('/api/account/delete').set(auth).send({ confirmEmail: e });
    expect(res.status).toBe(200);
    expect((await pool.query('SELECT COUNT(*)::int AS c FROM users WHERE id = $1', [user.id])).rows[0].c).toBe(0);
  });
});
