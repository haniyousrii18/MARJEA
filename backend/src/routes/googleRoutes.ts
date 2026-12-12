import { Router, Request, Response } from 'express';
import { issueSessionToken, type SessionProvider } from '../services/sessions.js';
import { ENV } from '../config/env.js';
import { pool, query } from '../config/db.js';
import { apiLimiter } from '../services/apiLimit.js';
import { logAuditEvent } from '../services/auditService.js';
import { clerkConfigured, verifyClerkIdentity } from '../services/clerkAuth.js';
import { exchangeGoogleCode, googleAuthUrl, googleConfigured, readState, signState, GoogleAuthError } from '../services/googleAuth.js';
import { generateToken, hashToken, isTokenShape } from '../services/health/shareToken.js';
import { completeName, hasArabic } from '../services/names/transliterate.js';
import { patientSessionInfo } from '../services/profileIntake.js';
import { normalizeEmail } from '../services/passwordPolicy.js';
import { rateLimit } from '../services/rateLimit.js';
import { apiError, serverError } from '../services/validation.js';

/**
 * Sign-in with Google, mounted at /api/auth next to login:
 *   GET  /google/start     send the browser to Google (only when configured)
 *   GET  /google/callback  Google returns here with a code; the identity is verified, the account is found or
 *                          created, and the browser is handed a one-time code in the address fragment
 *   POST /google/exchange  the site swaps that code for the same session payload email login returns
 *
 * Rules that matter:
 *  - A Google account's email is verified by definition (Google proved it during the flow), so email_verified_at
 *    is set at creation and the confirmation-mail gate never applies. There is no password (password_hash NULL);
 *    email login with any password simply fails for such an account.
 *  - An address that already has an account signs into that account: Google proved the caller owns the address,
 *    which is also what the confirmation link would have proved, so an unconfirmed address is confirmed here.
 *  - The handoff code is a random 256-bit token stored only as a SHA-256 hash, single-use, 10 minutes — the same
 *    discipline as the emailed links (auth_tokens, purpose 'oauth_handoff'). The session JWT itself never
 *    travels in a URL.
 *  - A first Google sign-in creates a patient profile with only a name and an email; the session payload reports
 *    profileComplete=false and the app holds the person on the "complete your data" screen until it is filled.
 */
export const googleRouter = Router();
googleRouter.use(apiLimiter);

const HANDOFF_MINUTES = 10;

const backToSite = (res: Response, hash: string) => res.redirect(302, `${ENV.APP_URL}/${hash}`);
const failToSite = (res: Response, code: string) => backToSite(res, `#/google-error/${code}`);

// GET /api/auth/google/start?lang=ar|en
googleRouter.get('/google/start', (req: Request, res: Response): void => {
  if (!googleConfigured()) {
    res.status(503).json(apiError('GOOGLE_NOT_CONFIGURED', 'Google sign-in is not set up on this server.'));
    return;
  }
  const lang = req.query.lang === 'ar' ? 'ar' : 'en';
  res.redirect(302, googleAuthUrl(signState(lang)));
});

/** A fresh handoff code for the account; earlier unused codes stop working, so only the latest sign-in counts. */
async function issueHandoff(userId: string): Promise<string> {
  const token = generateToken();
  await query(`DELETE FROM auth_tokens WHERE user_id = $1 AND purpose = 'oauth_handoff' AND used_at IS NULL`, [userId]);
  await query(`INSERT INTO auth_tokens (user_id, purpose, token_hash, expires_at) VALUES ($1, 'oauth_handoff', $2, NOW() + make_interval(mins => $3))`, [userId, hashToken(token), HANDOFF_MINUTES]);
  return token;
}

/**
 * Finds or creates the account for a Google-proven identity (used by the server flow and by Clerk). Returns the user id,
 * or the error code the site shows. A first sign-in creates a patient profile with only a name and an email.
 */
export async function signInGoogleIdentity(rawEmail: string, sub: string, displayName: string, ip: string | undefined): Promise<{ userId: string } | { error: string }> {
  const email = normalizeEmail(rawEmail);
  const providerId = `google_${sub}`;
  let user = (await query('SELECT id, is_active, email_verified_at FROM users WHERE google_sub = $3 OR auth_provider_id = $1 OR LOWER(email) = $2 ORDER BY (google_sub = $3) DESC LIMIT 1', [providerId, email, sub])).rows[0];
  if (user && !user.is_active) return { error: 'ACCOUNT_SUSPENDED' };
  if (!user) {
    const display = displayName || email.split('@')[0];
    const names = completeName(hasArabic(display) ? { ar: display } : { en: display });
    const client = await pool.connect();
    let userId: string;
    try {
      await client.query('BEGIN');
      const u = await client.query(
        `INSERT INTO users (auth_provider_id, google_sub, email, password_hash, full_name_ar, full_name_en, system_role, is_active, email_verified_at)
         VALUES ($1,$2,$3,NULL,$4,$5,'user',true,NOW()) RETURNING id`,
        [providerId, sub, email, names.ar, names.en],
      );
      userId = u.rows[0].id;
      await client.query(`INSERT INTO patient_profiles (user_id, full_name_ar, full_name_en, email) VALUES ($1,$2,$3,$4)`, [userId, names.ar, names.en, email]);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
    logAuditEvent({ actorId: userId, actorEmail: email, action: 'AUTH_REGISTERED_GOOGLE', resourceType: 'auth', ipAddress: ip });
    user = { id: userId };
  } else {
    // Google proved this address belongs to the caller — the very thing the confirmation link proves. The link
    // is recorded explicitly (google_sub) so Settings can show it and unlink it; signing in with Google again
    // after unlinking re-links, because Google has just proved the same verified email.
    await query('UPDATE users SET email_verified_at = COALESCE(email_verified_at, NOW()), google_sub = $2, updated_at = NOW() WHERE id = $1', [user.id, sub]);
  }
  const info = await patientSessionInfo(user.id);
  if (ENV.PATIENT_ONLY_MODE && !info.patientProfileId) return { error: 'PATIENT_ONLY_MODE' };
  return { userId: user.id };
}

/** The session payload email login returns, for an active user row. */
async function sendSession(res: Response, req: Request, user: any, provider: Exclude<SessionProvider, 'password'>): Promise<void> {
  const memRes = await query(
    `SELECT m.*, o.name_ar as organization_name_ar, o.name_en as organization_name_en, o.code as organization_code
     FROM organization_memberships m JOIN organizations o ON m.organization_id = o.id
     WHERE m.user_id = $1 AND m.status = 'active'`,
    [user.id],
  );
  const info = await patientSessionInfo(user.id);
  const token = await issueSessionToken({ id: user.id, email: user.email, systemRole: user.system_role }, req, { remember: true, provider });
  logAuditEvent({ actorId: user.id, actorEmail: user.email, actorRole: user.system_role, action: 'AUTH_LOGIN_SUCCESS', resourceType: 'auth', ipAddress: req.ip, details: { provider } });
  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        email: user.email,
        fullNameAr: user.full_name_ar,
        fullNameEn: user.full_name_en,
        systemRole: user.system_role,
        patientProfileId: info.patientProfileId,
        profileComplete: info.profileComplete,
        memberships: memRes.rows,
      },
    },
  });
}

// GET /api/auth/google/callback?code=&state=
googleRouter.get('/google/callback', async (req: Request, res: Response): Promise<void> => {
  if (!googleConfigured()) return void failToSite(res, 'GOOGLE_NOT_CONFIGURED');
  const state = readState(req.query.state);
  if (!state) return void failToSite(res, 'GOOGLE_FAILED');
  if (typeof req.query.code !== 'string' || !req.query.code) return void failToSite(res, 'GOOGLE_FAILED');
  try {
    const identity = await exchangeGoogleCode(req.query.code);
    const r = await signInGoogleIdentity(identity.email, identity.sub, identity.name || [identity.givenName, identity.familyName].filter(Boolean).join(' '), req.ip);
    if ('error' in r) return void failToSite(res, r.error);
    backToSite(res, `#/google/${await issueHandoff(r.userId)}`);
  } catch (err) {
    if (err instanceof GoogleAuthError) return void failToSite(res, err.code === 'GOOGLE_NOT_CONFIGURED' ? 'GOOGLE_NOT_CONFIGURED' : 'GOOGLE_FAILED');
    console.error('Google callback error:', err);
    failToSite(res, 'GOOGLE_FAILED');
  }
});

// POST /api/auth/google/exchange  { token }
googleRouter.post(
  '/google/exchange',
  rateLimit({ windowMs: 15 * 60_000, max: 30, code: 'RATE_LIMITED', message: 'Too many attempts. Please wait a while and try again.' }),
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!isTokenShape(req.body?.token)) return void res.status(400).json(apiError('LINK_INVALID', 'This sign-in link is not valid any more. Try again.'));
      const t = (
        await query(
          `SELECT t.id, t.user_id FROM auth_tokens t WHERE t.token_hash = $1 AND t.purpose = 'oauth_handoff' AND t.used_at IS NULL AND t.expires_at > NOW()`,
          [hashToken(req.body.token)],
        )
      ).rows[0];
      if (!t) return void res.status(400).json(apiError('LINK_INVALID', 'This sign-in link is not valid any more. Try again.'));
      const user = (await query('SELECT id, email, full_name_ar, full_name_en, system_role, is_active FROM users WHERE id = $1', [t.user_id])).rows[0];
      if (!user || !user.is_active) return void res.status(403).json(apiError('ACCOUNT_SUSPENDED', 'Account is deactivated. Contact platform administrator.'));
      await query('UPDATE auth_tokens SET used_at = NOW() WHERE id = $1', [t.id]);

      await sendSession(res, req, user, 'google');
    } catch (err) {
      res.status(500).json(serverError(err));
    }
  },
);

// POST /api/auth/clerk/exchange  { token }  — a Clerk session token, proven by Clerk's signature, becomes our session.
googleRouter.post(
  '/clerk/exchange',
  rateLimit({ windowMs: 15 * 60_000, max: 30, code: 'RATE_LIMITED', message: 'Too many attempts. Please wait a while and try again.' }),
  async (req: Request, res: Response): Promise<void> => {
    try {
      if (!clerkConfigured()) return void res.status(503).json(apiError('GOOGLE_NOT_CONFIGURED', 'Sign-in with Google is not set up on this server.'));
      const id = await verifyClerkIdentity(req.body?.token);
      if (!id) return void res.status(400).json(apiError('LINK_INVALID', 'This sign-in link is not valid any more. Try again.'));
      const r = await signInGoogleIdentity(id.email, id.sub, id.name, req.ip);
      if ('error' in r) return void res.status(403).json(apiError(r.error, r.error === 'ACCOUNT_SUSPENDED' ? 'Account is deactivated. Contact platform administrator.' : 'This portal is for patients only.'));
      const user = (await query('SELECT id, email, full_name_ar, full_name_en, system_role FROM users WHERE id = $1', [r.userId])).rows[0];
      await sendSession(res, req, user, 'clerk');
    } catch (err) {
      res.status(500).json(serverError(err));
    }
  },
);
