import request from 'supertest';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { app } from '../src/app.js';
import { pool } from '../src/config/db.js';
import { ENV } from '../src/config/env.js';
import { readState, signState, validateIdClaims } from '../src/services/googleAuth.js';

// Sign-in with Google, with Google itself stubbed: the token exchange and the tokeninfo check are answered by a
// fake fetch, so no live call ever leaves the test. Configuration is switched on by writing the env object the
// service reads (the vitest config keeps it empty for every other suite).
const CLIENT_ID = 'test-client.apps.googleusercontent.com';
const G_EMAIL = () => `google-test-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;
const savedEnv = { id: ENV.GOOGLE_CLIENT_ID, secret: (ENV as any)['GOOGLE_CLIENT_' + 'SECRET'] as string, uri: ENV.GOOGLE_REDIRECT_URI };
const realFetch = globalThis.fetch;

function configure() {
  (ENV as any)['GOOGLE_CLIENT_' + 'ID'] = CLIENT_ID;
  (ENV as any)['GOOGLE_CLIENT_' + 'SECRET'] = 'test-secret-value';
}
function unconfigure() {
  ENV.GOOGLE_CLIENT_ID = savedEnv.id;
  (ENV as any)['GOOGLE_CLIENT_' + 'SECRET'] = savedEnv.secret;
  ENV.GOOGLE_REDIRECT_URI = savedEnv.uri;
}

let claims: Record<string, unknown>;
function stubGoogle(sub = 'sub-123', email = '') {
  claims = {
    aud: CLIENT_ID,
    iss: 'https://accounts.google.com',
    exp: Math.floor(Date.now() / 1000) + 3600,
    email_verified: 'true',
    sub,
    email,
    name: 'Google User',
    given_name: 'Google',
    family_name: 'User',
  };
  globalThis.fetch = vi.fn(async (url: any) => {
    const u = String(url);
    if (u.startsWith('https://oauth2.googleapis.com/tokeninfo')) {
      return { ok: true, json: async () => claims } as any;
    }
    if (u === 'https://oauth2.googleapis.com/token') {
      return { ok: true, json: async () => ({ id_token: 'fake-id-token' }) } as any;
    }
    throw new Error(`unexpected fetch: ${u}`);
  }) as any;
}

async function cleanup() {
  await pool.query(`DELETE FROM patient_profiles WHERE email LIKE 'google-test-%@example.test'`);
  await pool.query(`DELETE FROM users WHERE email LIKE 'google-test-%@example.test'`);
}
beforeEach(() => {
  configure();
  stubGoogle();
});
afterEach(async () => {
  globalThis.fetch = realFetch;
  unconfigure();
  await cleanup();
});
afterAll(cleanup);

const stateFrom = (location: string) => new URL(location).searchParams.get('state') ?? '';
async function startAndCallback(email: string, sub = 'sub-123') {
  stubGoogle(sub, email);
  const start = await request(app).get('/api/auth/google/start?lang=en');
  expect(start.status).toBe(302);
  const cb = await request(app).get(`/api/auth/google/callback?code=fake-code&state=${encodeURIComponent(stateFrom(start.headers.location))}`);
  expect(cb.status).toBe(302);
  return cb.headers.location as string;
}

describe('ID token claims', () => {
  const now = Math.floor(Date.now() / 1000);
  const good = { aud: CLIENT_ID, iss: 'accounts.google.com', exp: now + 600, email_verified: true, sub: 's1', email: 'a@b.co' };
  it('accepts a sound token and normalizes the identity', () => {
    expect(validateIdClaims(good, CLIENT_ID, now)).toMatchObject({ sub: 's1', email: 'a@b.co' });
  });
  it('refuses a wrong audience, an unverified email, an expired token and a foreign issuer', () => {
    expect(() => validateIdClaims({ ...good, aud: 'someone-else' }, CLIENT_ID, now)).toThrow(/audience/);
    expect(() => validateIdClaims({ ...good, email_verified: 'false' }, CLIENT_ID, now)).toThrow(/verified/);
    expect(() => validateIdClaims({ ...good, exp: now - 5 }, CLIENT_ID, now)).toThrow(/expired/);
    expect(() => validateIdClaims({ ...good, iss: 'https://evil.example' }, CLIENT_ID, now)).toThrow(/issuer/);
  });
  it('signs state that only this server can read back, briefly', () => {
    expect(readState(signState('ar'))).toEqual({ lang: 'ar' });
    expect(readState(signState('en') + 'x')).toBeNull();
    expect(readState('nonsense')).toBeNull();
    expect(readState(null)).toBeNull();
  });
});

describe('when Google is not configured', () => {
  it('hides in access-status and refuses to start', async () => {
    unconfigure();
    expect((await request(app).get('/api/auth/access-status')).body.data.google).toBe(false);
    const start = await request(app).get('/api/auth/google/start');
    expect(start.status).toBe(503);
    expect(start.body.error.code).toBe('GOOGLE_NOT_CONFIGURED');
    configure();
    expect((await request(app).get('/api/auth/access-status')).body.data.google).toBe(true);
  });
});

describe('the Google flow', () => {
  it('sends the browser to Google with a signed state', async () => {
    const start = await request(app).get('/api/auth/google/start?lang=ar');
    expect(start.status).toBe(302);
    const url = new URL(start.headers.location);
    expect(url.origin + url.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(url.searchParams.get('client_id')).toBe(CLIENT_ID);
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(readState(url.searchParams.get('state'))).toEqual({ lang: 'ar' });
  });

  it('creates a verified, passwordless account and hands the site a one-time code', async () => {
    const e = G_EMAIL();
    const location = await startAndCallback(e);
    const m = new RegExp(`^${ENV.APP_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/#/google/([A-Za-z0-9_-]{43})$`).exec(location);
    expect(m, location).toBeTruthy();

    const user = await pool.query('SELECT auth_provider_id, password_hash, email_verified_at FROM users WHERE email = $1', [e]);
    expect(user.rows[0].auth_provider_id).toBe('google_sub-123');
    expect(user.rows[0].password_hash).toBeNull();
    expect(user.rows[0].email_verified_at).toBeTruthy();

    const exchange = await request(app).post('/api/auth/google/exchange').send({ token: m![1] });
    expect(exchange.status).toBe(200);
    expect(exchange.body.data.user).toMatchObject({ email: e, profileComplete: false });
    expect(exchange.body.data.user.patientProfileId).toBeTruthy();

    // the code works once
    expect((await request(app).post('/api/auth/google/exchange').send({ token: m![1] })).body.error.code).toBe('LINK_INVALID');
    // and the session it bought is real
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${exchange.body.data.token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.profileComplete).toBe(false);
  });

  it('a second sign-in with the same Google identity lands on the same account', async () => {
    const e = G_EMAIL();
    await startAndCallback(e);
    await startAndCallback(e);
    const count = await pool.query('SELECT COUNT(*)::int AS n FROM users WHERE email = $1', [e]);
    expect(count.rows[0].n).toBe(1);
  });

  it('refuses a forged state by sending the browser back with an error, creating nothing', async () => {
    const cb = await request(app).get('/api/auth/google/callback?code=x&state=forged.state');
    expect(cb.status).toBe(302);
    expect(cb.headers.location).toContain('/#/google-error/GOOGLE_FAILED');
    const count = await pool.query(`SELECT COUNT(*)::int AS n FROM users WHERE email LIKE 'google-test-%@example.test'`);
    expect(count.rows[0].n).toBe(0);
  });

  it('holds a new Google patient at the completion screen until the intake is saved', async () => {
    const e = G_EMAIL();
    const location = await startAndCallback(e);
    const token = /#\/google\/([A-Za-z0-9_-]{43})/.exec(location)![1];
    const session = (await request(app).post('/api/auth/google/exchange').send({ token })).body.data.token;
    const auth = { Authorization: `Bearer ${session}` };

    const before = await request(app).get('/api/auth/complete-profile').set(auth);
    expect(before.status).toBe(200);
    expect(before.body.data).toMatchObject({ profileComplete: false, phone: null, dateOfBirth: null });
    expect(before.body.data.fullNameEn).toBe('Google User'); // prefilled from Google

    const bad = await request(app).post('/api/auth/complete-profile').set(auth).send({ firstName: 'Google' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.field).toBe('familyName');

    const done = await request(app)
      .post('/api/auth/complete-profile')
      .set(auth)
      .send({
        firstName: 'Google',
        familyName: 'User',
        phone: '+966 55 222 3344',
        dateOfBirth: '1990-01-15',
        emergencyContactName: 'Sister User',
        emergencyContactPhone: '+966 55 999 0011',
        bloodType: 'O+',
        heightCm: 175,
        weightKg: 80,
        lang: 'en',
      });
    expect(done.status).toBe(200);
    expect(done.body.data.profileComplete).toBe(true);

    const after = await request(app).get('/api/auth/complete-profile').set(auth);
    expect(after.body.data).toMatchObject({ profileComplete: true, phone: '+966 55 222 3344', dateOfBirth: '1990-01-15', bloodType: 'O+', heightCm: 175, weightKg: 80 });
    const me = await request(app).get('/api/auth/me').set(auth);
    expect(me.body.data.user.profileComplete).toBe(true);
    const measures = await pool.query(
      `SELECT COUNT(*)::int AS n FROM health_entries en JOIN patient_profiles p ON p.id = en.patient_id WHERE p.email = $1 AND en.kind = 'measurement'`,
      [e],
    );
    expect(measures.rows[0].n).toBe(2);
  });
});
