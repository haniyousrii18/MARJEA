import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { ENV } from '../config/env.js';

/**
 * Sign-in with Google: the OAuth 2.0 authorization-code flow, run entirely on the server.
 *
 *  - The browser is sent to Google from GET /api/auth/google/start; Google returns it to the callback with a code.
 *  - The server exchanges the code for tokens (the client secret never leaves the server) and verifies the ID
 *    token with Google's tokeninfo endpoint: signature, expiry, audience (our client id), issuer, and that
 *    Google itself marks the email as verified. Only then is the identity trusted.
 *  - Off unless GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are both set — the site hides the button and the
 *    endpoints refuse, the same graceful pattern as the mail service.
 *
 * The `state` that travels to Google and back is a short-lived HMAC-signed value carrying only the page
 * language, so a forged or replayed callback cannot invent a session.
 */

export class GoogleAuthError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export const googleConfigured = (): boolean => !!ENV.GOOGLE_CLIENT_ID && !!ENV.GOOGLE_CLIENT_SECRET;

export const googleRedirectUri = (): string => ENV.GOOGLE_REDIRECT_URI || `${ENV.APP_URL}/api/auth/google/callback`;

const STATE_MINUTES = 10;

export function signState(lang: 'ar' | 'en'): string {
  const payload = Buffer.from(JSON.stringify({ lang, exp: Date.now() + STATE_MINUTES * 60_000, n: randomBytes(8).toString('hex') }), 'utf8').toString('base64url');
  const sig = createHmac('sha256', ENV.JWT_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function readState(state: unknown): { lang: 'ar' | 'en' } | null {
  if (typeof state !== 'string') return null;
  const [payload, sig] = state.split('.');
  if (!payload || !sig) return null;
  const expected = createHmac('sha256', ENV.JWT_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof data?.exp !== 'number' || data.exp < Date.now()) return null;
    return { lang: data.lang === 'ar' ? 'ar' : 'en' };
  } catch {
    return null;
  }
}

export function googleAuthUrl(state: string): string {
  const params = new URLSearchParams({
    client_id: ENV.GOOGLE_CLIENT_ID,
    redirect_uri: googleRedirectUri(),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export interface GoogleIdentity {
  sub: string;
  email: string;
  /** The person's name as Google has it (may be empty); given/family are the parts the completion screen prefills. */
  name: string;
  givenName: string;
  familyName: string;
}

/** The claim checks that make an ID token trustworthy. Pure, so the tests can exercise every refusal. */
export function validateIdClaims(claims: any, clientId: string, nowSeconds: number): GoogleIdentity {
  const fail = (why: string) => {
    throw new GoogleAuthError('GOOGLE_TOKEN_INVALID', `Google ID token refused: ${why}.`);
  };
  if (!claims || typeof claims !== 'object') fail('no claims');
  if (claims.aud !== clientId) fail('audience is not this app');
  if (claims.iss !== 'accounts.google.com' && claims.iss !== 'https://accounts.google.com') fail('unknown issuer');
  if (!(Number(claims.exp) > nowSeconds)) fail('expired');
  if (claims.email_verified !== true && claims.email_verified !== 'true') fail('email is not verified by Google');
  if (typeof claims.sub !== 'string' || !claims.sub) fail('no subject');
  if (typeof claims.email !== 'string' || !claims.email.includes('@')) fail('no email');
  return {
    sub: claims.sub,
    email: claims.email,
    name: typeof claims.name === 'string' ? claims.name : '',
    givenName: typeof claims.given_name === 'string' ? claims.given_name : '',
    familyName: typeof claims.family_name === 'string' ? claims.family_name : '',
  };
}

/** Exchanges the authorization code and returns the verified identity. Throws GoogleAuthError on any refusal. */
export async function exchangeGoogleCode(code: string): Promise<GoogleIdentity> {
  if (!googleConfigured()) throw new GoogleAuthError('GOOGLE_NOT_CONFIGURED', 'Google sign-in is not configured on this server.');
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: ENV.GOOGLE_CLIENT_ID,
      client_secret: ENV.GOOGLE_CLIENT_SECRET,
      redirect_uri: googleRedirectUri(),
      grant_type: 'authorization_code',
    }),
  });
  if (!tokenRes.ok) throw new GoogleAuthError('GOOGLE_EXCHANGE_FAILED', 'Google refused the authorization code.');
  const tokens: any = await tokenRes.json().catch(() => null);
  if (!tokens?.id_token) throw new GoogleAuthError('GOOGLE_EXCHANGE_FAILED', 'Google returned no ID token.');
  const infoRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokens.id_token)}`);
  if (!infoRes.ok) throw new GoogleAuthError('GOOGLE_TOKEN_INVALID', 'Google could not verify the ID token.');
  const claims: any = await infoRes.json().catch(() => null);
  return validateIdClaims(claims, ENV.GOOGLE_CLIENT_ID, Math.floor(Date.now() / 1000));
}
