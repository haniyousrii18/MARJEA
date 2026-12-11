import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { clearOutbox, outbox } from '../src/services/mail/mail.js';
import { clearSmsOutbox, smsOutbox } from '../src/services/sms.js';

// Settings reorganization: the account payload behind the seven tabs, health-data edits,
// notification preferences, and unlinking Google. Synthetic accounts only; mail stays in the dev outbox.
const PW = 'Sup3rSecret1!';
let n = 0;
const email = () => `settings-test-${Date.now()}-${n++}@example.test`;

async function cleanup() {
  await pool.query(
    `DELETE FROM health_entries WHERE patient_id IN (SELECT id FROM patient_profiles WHERE email LIKE 'settings-test-%@example.test')`
  );
  await pool.query(`DELETE FROM patient_profiles WHERE email LIKE 'settings-test-%@example.test'`);
  await pool.query(`DELETE FROM users WHERE email LIKE 'settings-test-%@example.test'`);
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
      phone: '+966 50 111 2233',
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
  return { email: e, auth: { Authorization: `Bearer ${login.body.data.token}` } };
}

describe('settings account payload', () => {
  it('reports verification, Google link state, last sign-in and reminder defaults', async () => {
    const { auth } = await signedInPatient();
    const res = await request(app).get('/api/account').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      emailVerified: true,
      googleLinked: false,
      hasPassword: true,
      notificationPreferences: { visitReminders: true, medicationReminders: true, measurementReminders: false, emailReminders: true },
      patient: { date_of_birth: '1992-03-04', blood_type: 'O+', height_cm: 165, weight_kg: 60 },
    });
    expect(res.body.data.lastSignInAt).toBeTruthy();
  });
});

describe('health data edits', () => {
  it('saves date of birth, blood type and emergency contact; height/weight become new measurements', async () => {
    const { auth } = await signedInPatient();
    const res = await request(app)
      .patch('/api/account/health-data')
      .set(auth)
      .send({ dateOfBirth: '1992-03-05', bloodType: 'A-', weightKg: 61.5, emergencyContactName: 'Sara Hassan', lang: 'en' });
    expect(res.status).toBe(200);
    const after = await request(app).get('/api/account').set(auth);
    expect(after.body.data.patient).toMatchObject({
      date_of_birth: '1992-03-05',
      blood_type: 'A-',
      weight_kg: 61.5,
      emergency_contact_name: 'Sara Hassan',
    });
    // Saving the same weight again adds no second measurement.
    const count = async () =>
      (
        await pool.query(
          `SELECT COUNT(*)::int AS c FROM health_entries WHERE kind = 'measurement' AND title IN ('الوزن', 'Weight')
             AND patient_id IN (SELECT id FROM patient_profiles WHERE email LIKE 'settings-test-%@example.test')`
        )
      ).rows[0].c;
    const before = await count();
    await request(app).patch('/api/account/health-data').set(auth).send({ weightKg: 61.5, lang: 'en' });
    expect(await count()).toBe(before);
  });

  it('rejects an invalid date of birth, blood type and measurements with the field named', async () => {
    const { auth } = await signedInPatient();
    for (const [body, field] of [
      [{ dateOfBirth: '2999-01-01' }, 'dateOfBirth'],
      [{ bloodType: 'X+' }, 'bloodType'],
      [{ heightCm: 10 }, 'heightCm'],
      [{ weightKg: 900 }, 'weightKg'],
      [{ emergencyContactPhone: 'abc' }, 'emergencyContactPhone'],
    ] as const) {
      const res = await request(app).patch('/api/account/health-data').set(auth).send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.details.field).toBe(field);
    }
  });
});

describe('notification preferences', () => {
  it('persists each choice and rejects non-booleans', async () => {
    const { auth } = await signedInPatient();
    const res = await request(app)
      .patch('/api/account/notification-preferences')
      .set(auth)
      .send({ visitReminders: false, measurementReminders: true });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ visitReminders: false, medicationReminders: true, measurementReminders: true, emailReminders: true });
    const after = await request(app).get('/api/account').set(auth);
    expect(after.body.data.notificationPreferences.visitReminders).toBe(false);

    const bad = await request(app).patch('/api/account/notification-preferences').set(auth).send({ visitReminders: 'yes' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.field).toBe('visitReminders');
  });
});

describe('unlinking Google', () => {
  it('refuses when nothing is linked, unlinks when a password exists, and refuses a Google-only account', async () => {
    const { email: e, auth } = await signedInPatient();
    const notLinked = await request(app).post('/api/account/google/unlink').set(auth);
    expect(notLinked.status).toBe(409);
    expect(notLinked.body.error.code).toBe('GOOGLE_NOT_LINKED');

    await pool.query(`UPDATE users SET google_sub = 'settings-test-sub' WHERE email = $1`, [e]);
    const unlinked = await request(app).post('/api/account/google/unlink').set(auth);
    expect(unlinked.status).toBe(200);
    expect((await request(app).get('/api/account').set(auth)).body.data.googleLinked).toBe(false);

    // A Google-only account (no password) must not be able to unlink itself into a lockout.
    await pool.query(`UPDATE users SET google_sub = 'settings-test-sub', password_hash = NULL WHERE email = $1`, [e]);
    const refused = await request(app).post('/api/account/google/unlink').set(auth);
    expect(refused.status).toBe(409);
    expect(refused.body.error.code).toBe('GOOGLE_UNLINK_NEEDS_PASSWORD');
  });
});
