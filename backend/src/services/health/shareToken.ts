import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from 'crypto';
import { ENV } from '../../config/env.js';

/**
 * Share tokens: 256 random bits, URL-safe. Lookup uses only the SHA-256 of the token. So the owner can re-view the QR/link
 * of their one active share, the token is also kept AES-256-GCM-encrypted under a server-only key (never plaintext) and
 * cleared on revoke/expiry, so a database leak alone still gives no access. Nothing in a token encodes patient or time.
 */
export const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export const generateToken = (): string => randomBytes(32).toString('base64url');
export const hashToken = (token: string): string => createHash('sha256').update(token).digest('hex');
export const isTokenShape = (v: unknown): v is string => typeof v === 'string' && TOKEN_RE.test(v);

/** A keyed, truncated hash of the client address: it can tell "same device again", it cannot be turned back into an address. */
export const hashIp = (ip: string | undefined): string | null =>
  ip ? createHmac('sha256', `share-ip:${ENV.JWT_SECRET}`).update(ip).digest('hex').slice(0, 16) : null;

export function deviceClass(userAgent: string | undefined): 'mobile' | 'desktop' | 'other' {
  if (!userAgent) return 'other';
  if (/mobile|android|iphone|ipad/i.test(userAgent)) return 'mobile';
  if (/mozilla|chrome|safari|firefox|edge/i.test(userAgent)) return 'desktop';
  return 'other';
}

/** Lifetime in hours, within 1 hour and the configured maximum. */
export function parseLifetimeHours(v: unknown, max = ENV.SHARE_MAX_HOURS): number | null {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > max) return null;
  return v;
}

const encKey = () => createHash('sha256').update(`share-token:${ENV.SHARE_TOKEN_KEY || ENV.JWT_SECRET}`).digest();

/** Encrypt a share token for owner-only re-view. Format: v1.<iv>.<tag>.<ciphertext> (base64url). */
export function encryptToken(token: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encKey(), iv);
  const body = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
  return ['v1', iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), body.toString('base64url')].join('.');
}

/** Decrypt a stored share token; null for anything malformed or tampered with. */
export function decryptToken(stored: unknown): string | null {
  if (typeof stored !== 'string') return null;
  const [v, iv, tag, body] = stored.split('.');
  if (v !== 'v1' || !iv || !tag || !body) return null;
  try {
    const decipher = createDecipheriv('aes-256-gcm', encKey(), Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    const token = Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8');
    return isTokenShape(token) ? token : null;
  } catch {
    return null;
  }
}

/** The only lifetimes the patient may pick, in minutes (15m … 24h), capped by the configured maximum. */
export const SHARE_LIFETIMES_MIN = [15, 30, 60, 120, 180, 360, 720, 1080, 1440] as const;
export function parseLifetimeMinutes(v: unknown, maxHours = ENV.SHARE_MAX_HOURS): number | null {
  if (typeof v !== 'number' || !Number.isInteger(v)) return null;
  return (SHARE_LIFETIMES_MIN as readonly number[]).includes(v) && v <= maxHours * 60 ? v : null;
}
