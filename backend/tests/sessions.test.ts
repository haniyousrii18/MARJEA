import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { authProvider } from '../src/auth/authProvider.js';
import { describeUserAgent, lifetimeMs } from '../src/services/sessions.js';
import { clearOutbox, outbox } from '../src/services/mail/mail.js';
import { clearSmsOutbox, smsOutbox } from '../src/services/sms.js';

// Sessions & devices (Settings > Security): every sign-in records a server-side session, the list
// shows only the account's own live sessions, and ending one kills that token immediately.
// Synthetic accounts only; mail stays in the dev outbox.
const PW = 'Sup3rSecret1!';
const DESKTOP_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ANDROID_UA =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
let n = 0;
const email = () => `sessions-test-${Date.now()}-${n++}@example.test`;

async function cleanup() {
  await pool.query(`DELETE FROM patient_profiles WHERE email LIKE 'sessions-test-%@example.test'`);
  await pool.query(`DELETE FROM users WHERE email LIKE 'sessions-test-%@example.test'`);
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
      phone: `+966 50 ${String(1000000 + n).slice(1)}`,
      dateOfBirth: '1992-03-04',
      emergencyContactName: 'Omar Hassan',
      emergencyContactPhone: '+966 50 444 5566',
    });
  const codeIn = (text: string) => /\b(\d{6})\b/.exec(text)?.[1] ?? '';
  await request(app)
    .post('/api/auth/verify-code')
    .send({ email: e, emailCode: codeIn(outbox[outbox.length - 1].text), phoneCode: codeIn(smsOutbox[smsOutbox.length - 1].text) });
  return e;
}

async function login(e: string, ua = DESKTOP_UA, remember = false) {
  const res = await request(app).post('/api/auth/login').set('User-Agent', ua).send({ email: e, password: PW, remember });
  expect(res.status).toBe(200);
  return { token: res.body.data.token as string, auth: { Authorization: `Bearer ${res.body.data.token}` } };
}

const listSessions = async (auth: Record<string, string>) => {
  const res = await request(app).get('/api/account/sessions').set(auth);
  expect(res.status).toBe(200);
  return res.body.data.sessions as any[];
};

describe('user-agent naming and lifetimes', () => {
  it('names device, browser and system, with Edge/Opera winning over the Chrome they embed', () => {
    expect(describeUserAgent(DESKTOP_UA)).toEqual({ device: 'desktop', browser: 'chrome', os: 'windows' });
    expect(describeUserAgent(ANDROID_UA)).toEqual({ device: 'mobile', browser: 'chrome', os: 'android' });
    expect(
      describeUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'),
    ).toEqual({ device: 'mobile', browser: 'safari', os: 'ios' });
    expect(describeUserAgent(`${DESKTOP_UA} Edg/131.0.0.0`).browser).toBe('edge');
    expect(describeUserAgent('curl/8.0')).toEqual({ device: 'other', browser: 'other', os: 'other' });
    expect(describeUserAgent(undefined)).toEqual({ device: 'other', browser: 'other', os: 'other' });
  });

  it('reads JWT lifetime strings', () => {
    expect(lifetimeMs('24h')).toBe(86_400_000);
    expect(lifetimeMs('30d')).toBe(30 * 86_400_000);
    expect(lifetimeMs('15m')).toBe(900_000);
    expect(lifetimeMs('3600')).toBe(3_600_000);
  });
});

describe('sessions list', () => {
  it('lists each sign-in with its device, marks the current one, and honours keep-me-signed-in', async () => {
    const e = await registeredPatient();
    const first = await login(e, DESKTOP_UA);
    const second = await login(e, ANDROID_UA, true);

    const sessions = await listSessions(second.auth);
    expect(sessions).toHaveLength(2);
    expect(sessions[0]).toMatchObject({ current: true, device: 'mobile', browser: 'chrome', os: 'android', provider: 'password', remember: true });
    expect(sessions[1]).toMatchObject({ current: false, device: 'desktop', browser: 'chrome', os: 'windows', remember: false });
    for (const s of sessions) {
      expect(s.signedInAt).toBeTruthy();
      expect(s.lastSeenAt).toBeTruthy();
      expect(s).not.toHaveProperty('user_agent');
      expect(s).not.toHaveProperty('ip_address');
    }
    // The remembered session lives far longer than the plain one (30 days against 24 hours by default).
    const span = (s: any) => new Date(s.expiresAt).getTime() - new Date(s.signedInAt).getTime();
    expect(span(sessions[0])).toBeGreaterThan(span(sessions[1]) * 10);
    // The same list from the other device marks that device current instead.
    const fromFirst = await listSessions(first.auth);
    expect(fromFirst.find((s) => s.current).device).toBe('desktop');
  });

  it('never shows another account’s sessions', async () => {
    const mine = await login(await registeredPatient());
    await login(await registeredPatient(), ANDROID_UA);
    const sessions = await listSessions(mine.auth);
    expect(sessions).toHaveLength(1);
    expect(sessions[0].current).toBe(true);
  });
});

describe('ending sessions', () => {
  it('ending another session kills its token at once and leaves the current one working', async () => {
    const e = await registeredPatient();
    const other = await login(e, ANDROID_UA);
    const mine = await login(e, DESKTOP_UA);
    const target = (await listSessions(mine.auth)).find((s) => !s.current);

    const res = await request(app).delete(`/api/account/sessions/${target.id}`).set(mine.auth);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ ended: true, current: false });

    expect((await request(app).get('/api/account').set(other.auth)).status).toBe(401);
    expect((await request(app).get('/api/account').set(mine.auth)).status).toBe(200);
    expect(await listSessions(mine.auth)).toHaveLength(1);

    const audit = await pool.query(
      `SELECT details FROM audit_logs WHERE action = 'ACCOUNT_SESSION_ENDED' ORDER BY created_at DESC LIMIT 1`,
    );
    expect(audit.rows[0].details).toMatchObject({ sessionId: target.id, current: false });
  });

  it('end-others ends every other session and keeps this device signed in', async () => {
    const e = await registeredPatient();
    const a = await login(e, ANDROID_UA);
    const b = await login(e, ANDROID_UA);
    const mine = await login(e, DESKTOP_UA);

    const res = await request(app).post('/api/account/sessions/end-others').set(mine.auth);
    expect(res.status).toBe(200);
    expect(res.body.data.ended).toBe(2);
    expect((await request(app).get('/api/account').set(a.auth)).status).toBe(401);
    expect((await request(app).get('/api/account').set(b.auth)).status).toBe(401);
    expect((await request(app).get('/api/account').set(mine.auth)).status).toBe(200);
    expect(await listSessions(mine.auth)).toHaveLength(1);
  });

  it('cannot end another account’s session, and does not confirm it exists', async () => {
    const victim = await login(await registeredPatient(), ANDROID_UA);
    const attacker = await login(await registeredPatient(), DESKTOP_UA);
    const victimSession = (await listSessions(victim.auth))[0];

    const res = await request(app).delete(`/api/account/sessions/${victimSession.id}`).set(attacker.auth);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('SESSION_NOT_FOUND');
    expect((await request(app).get('/api/account').set(victim.auth)).status).toBe(200);
  });

  it('signing out ends the session on the server', async () => {
    const mine = await login(await registeredPatient());
    expect((await request(app).post('/api/auth/logout').set(mine.auth)).status).toBe(200);
    expect((await request(app).get('/api/account').set(mine.auth)).status).toBe(401);
  });

  it('changing the password ends every other session', async () => {
    const e = await registeredPatient();
    const other = await login(e, ANDROID_UA);
    const mine = await login(e, DESKTOP_UA);
    const res = await request(app)
      .post('/api/account/password')
      .set(mine.auth)
      .send({ currentPassword: PW, newPassword: 'An0therSecret2!' });
    expect(res.status).toBe(200);
    expect((await request(app).get('/api/account').set(other.auth)).status).toBe(401);
    expect((await request(app).get('/api/account').set(mine.auth)).status).toBe(200);
  });
});

describe('token compatibility', () => {
  it('refuses a token with no session (issued before sessions existed), forcing one fresh sign-in', async () => {
    const e = await registeredPatient();
    const user = (await pool.query('SELECT id FROM users WHERE email = $1', [e])).rows[0];
    const legacy = authProvider.generateToken({ userId: user.id, email: e, systemRole: 'user' });
    const res = await request(app).get('/api/account').set({ Authorization: `Bearer ${legacy}` });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_ENDED');
  });

  it('refuses expired and revoked sessions even while the JWT itself is still valid', async () => {
    const e = await registeredPatient();
    const expired = await login(e, ANDROID_UA);
    const revoked = await login(e, ANDROID_UA);
    const mine = await login(e, DESKTOP_UA);
    const sessions = await listSessions(mine.auth);
    const others = sessions.filter((s) => !s.current);
    await pool.query(`UPDATE user_sessions SET expires_at = NOW() - INTERVAL '1 minute' WHERE id = $1`, [others[0].id]);
    await pool.query(`UPDATE user_sessions SET revoked_at = NOW() WHERE id = $1`, [others[1].id]);

    expect((await request(app).get('/api/account').set(expired.auth)).status).toBe(401);
    expect((await request(app).get('/api/account').set(revoked.auth)).status).toBe(401);
    // Neither dead session is listed any more.
    expect(await listSessions(mine.auth)).toHaveLength(1);
  });
});
