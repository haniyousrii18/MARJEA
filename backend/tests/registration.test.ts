import request from 'supertest';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { clearOutbox, outbox } from '../src/services/mail/mail.js';
import { clearSmsOutbox, smsOutbox } from '../src/services/sms.js';

// Registration with the full intake: the personal details asked once at sign-up land on the patient profile,
// and height/weight become the first measurements. Mail goes to the in-memory dev outbox.
const PW = 'Sup3rSecret1!';
const api = (path: string) => request(app).post(`/api/auth${path}`);
let n = 0;
const email = () => `reg-test-${Date.now()}-${n++}@example.test`;
const codeIn = (text: string) => /\b(\d{6})\b/.exec(text)?.[1] ?? '';

const INTAKE = {
  firstName: 'Sara',
  familyName: 'Nasser',
  phone: '+966 55 222 3344',
  dateOfBirth: '1995-07-19',
  emergencyContactName: 'Maha Nasser',
  emergencyContactPhone: '+966 55 999 0011',
  bloodType: 'AB-',
  heightCm: 168,
  weightKg: 64.5,
};

async function cleanup() {
  await pool.query(`DELETE FROM patient_profiles WHERE email LIKE 'reg-test-%@example.test'`);
  await pool.query(`DELETE FROM users WHERE email LIKE 'reg-test-%@example.test'`);
}
afterEach(cleanup);
afterAll(cleanup);

async function registerFull(e: string, extra: Record<string, unknown> = {}) {
  clearOutbox();
  clearSmsOutbox();
  const res = await api('/register').send({ email: e, password: PW, lang: 'en', ...INTAKE, ...extra });
  expect(res.status).toBe(202);
  await api('/verify-code').send({ email: e, emailCode: codeIn(outbox[outbox.length - 1].text), phoneCode: codeIn(smsOutbox[smsOutbox.length - 1].text) });
  return res;
}

describe('registration intake', () => {
  it('persists every answer on the profile and the account, and reports the profile complete at login', async () => {
    const e = email();
    await registerFull(e);

    const user = await pool.query('SELECT phone, full_name_en FROM users WHERE email = $1', [e]);
    expect(user.rows[0].phone).toBe(INTAKE.phone);
    expect(user.rows[0].full_name_en).toBe('Sara Nasser');

    const profile = await pool.query(
      `SELECT phone, to_char(date_of_birth, 'YYYY-MM-DD') AS dob, blood_type, emergency_contact_name, emergency_contact_phone
       FROM patient_profiles WHERE email = $1`,
      [e],
    );
    expect(profile.rows[0]).toEqual({
      phone: INTAKE.phone,
      dob: '1995-07-19',
      blood_type: 'AB-',
      emergency_contact_name: 'Maha Nasser',
      emergency_contact_phone: INTAKE.emergencyContactPhone,
    });

    const login = await api('/login').send({ email: e, password: PW });
    expect(login.status).toBe(200);
    expect(login.body.data.user.profileComplete).toBe(true);
  });

  it('turns height and weight into the first measurements, in the language of the screen', async () => {
    const e = email();
    await registerFull(e);
    const rows = await pool.query(
      `SELECT e.title, e.value, e.unit, e.event_date = CURRENT_DATE AS today FROM health_entries e
       JOIN patient_profiles p ON p.id = e.patient_id WHERE p.email = $1 AND e.kind = 'measurement' ORDER BY e.title`,
      [e],
    );
    expect(rows.rows).toEqual([
      { title: 'Height', value: '168', unit: 'cm', today: true },
      { title: 'Weight', value: '64.5', unit: 'kg', today: true },
    ]);
  });

  it('creates no measurements and no blood type when the optional answers are left out', async () => {
    const e = email();
    await registerFull(e, { bloodType: undefined, heightCm: undefined, weightKg: undefined });
    const profile = await pool.query('SELECT blood_type FROM patient_profiles WHERE email = $1', [e]);
    expect(profile.rows[0].blood_type).toBeNull();
    const count = await pool.query(
      `SELECT COUNT(*)::int AS n FROM health_entries e JOIN patient_profiles p ON p.id = e.patient_id WHERE p.email = $1`,
      [e],
    );
    expect(count.rows[0].n).toBe(0);
  });

  it('refuses impossible, future and too-old dates of birth, naming the field', async () => {
    for (const dateOfBirth of ['2023-02-30', '2999-01-01', '1919-12-31', '19/07/1995', '']) {
      const res = await api('/register').send({ email: email(), password: PW, lang: 'en', ...INTAKE, dateOfBirth });
      expect(res.status, dateOfBirth).toBe(400);
      expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR', details: { field: 'dateOfBirth' } });
    }
  });

  it('refuses a blood type outside the list and bad phone numbers, naming the field', async () => {
    const blood = await api('/register').send({ email: email(), password: PW, lang: 'en', ...INTAKE, bloodType: 'X+' });
    expect(blood.body.error.details.field).toBe('bloodType');
    const phone = await api('/register').send({ email: email(), password: PW, lang: 'en', ...INTAKE, phone: 'abc' });
    expect(phone.body.error.details.field).toBe('phone');
    const ec = await api('/register').send({ email: email(), password: PW, lang: 'en', ...INTAKE, emergencyContactPhone: '12' });
    expect(ec.body.error.details.field).toBe('emergencyContactPhone');
  });

  it('accepts an Arabic registration and words the first measurements in Arabic', async () => {
    const e = email();
    clearOutbox();
    const res = await api('/register').send({
      email: e,
      password: PW,
      lang: 'ar',
      firstName: 'سارة',
      familyName: 'ناصر',
      phone: INTAKE.phone,
      dateOfBirth: '1995-07-19',
      emergencyContactName: 'مها ناصر',
      emergencyContactPhone: INTAKE.emergencyContactPhone,
      heightCm: 168,
      weightKg: 64,
    });
    expect(res.status).toBe(202);
    const rows = await pool.query(
      `SELECT e.title FROM health_entries e JOIN patient_profiles p ON p.id = e.patient_id WHERE p.email = $1 ORDER BY e.title`,
      [e],
    );
    expect(rows.rows.map((r) => r.title)).toEqual(['الطول', 'الوزن']);
    const user = await pool.query('SELECT full_name_ar FROM users WHERE email = $1', [e]);
    expect(user.rows[0].full_name_ar).toBe('سارة ناصر');
  });
});
