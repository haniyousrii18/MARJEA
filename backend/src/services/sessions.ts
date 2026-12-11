import type { Request } from 'express';
import { authProvider } from '../auth/authProvider.js';
import { ENV } from '../config/env.js';
import { query } from '../config/db.js';
import type { SystemRole } from '../types/index.js';

/**
 * Sign-in sessions: the server-side record behind every session token.
 *
 * A JWT by itself cannot be listed or revoked, so each sign-in (password, Google, Clerk) writes a
 * user_sessions row and the token carries its id. `authenticate` checks that row on every request,
 * so ending a session in Settings > Security invalidates that device's token at once. The row's
 * expiry mirrors the token lifetime the person chose ("keep me signed in" = the long one), so the
 * list only ever shows sessions that could still be used.
 */

export type SessionProvider = 'password' | 'google' | 'clerk';
export type DeviceKind = 'mobile' | 'tablet' | 'desktop' | 'other';
export type BrowserKind = 'chrome' | 'edge' | 'firefox' | 'safari' | 'opera' | 'other';
export type OsKind = 'android' | 'ios' | 'windows' | 'macos' | 'linux' | 'other';

/** Names the device, browser and system from a user-agent string, as codes the site localizes. */
export function describeUserAgent(ua: string | undefined | null): { device: DeviceKind; browser: BrowserKind; os: OsKind } {
  const s = ua ?? '';
  const os: OsKind = /android/i.test(s)
    ? 'android'
    : /iphone|ipad|ipod/i.test(s)
      ? 'ios'
      : /windows/i.test(s)
        ? 'windows'
        : /mac os|macintosh/i.test(s)
          ? 'macos'
          : /linux/i.test(s)
            ? 'linux'
            : 'other';
  const device: DeviceKind = /ipad|tablet/i.test(s) || (/android/i.test(s) && !/mobile/i.test(s))
    ? 'tablet'
    : /mobile|iphone|ipod|android/i.test(s)
      ? 'mobile'
      : /mozilla|chrome|safari|firefox|edge/i.test(s)
        ? 'desktop'
        : 'other';
  // Order matters: Edge and Opera user-agents also contain "Chrome", Chrome's also contains "Safari".
  const browser: BrowserKind = /edg(a|ios)?\//i.test(s)
    ? 'edge'
    : /opr\/|opera/i.test(s)
      ? 'opera'
      : /firefox|fxios/i.test(s)
        ? 'firefox'
        : /chrome|crios|chromium/i.test(s)
          ? 'chrome'
          : /safari/i.test(s)
            ? 'safari'
            : 'other';
  return { device, browser, os };
}

/** Milliseconds in a JWT lifetime string like '24h', '30d', '15m', '3600s' (a bare number is seconds). */
export function lifetimeMs(value: string): number {
  const m = /^(\d+)\s*([smhd])?$/.exec(value.trim());
  if (!m) return 24 * 60 * 60 * 1000;
  const unit = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 }[m[2] ?? 's']!;
  return Number(m[1]) * unit;
}

export const sessionLifetimeMs = (remember: boolean): number =>
  lifetimeMs(remember ? ENV.JWT_REMEMBER_EXPIRES_IN : ENV.JWT_EXPIRES_IN);

/**
 * Records a session for a sign-in that has already been proven and returns its token.
 * The session row is written first: a token whose session could not be recorded is never issued,
 * because it could not be listed or ended later.
 */
export async function issueSessionToken(
  user: { id: string; email: string; systemRole: SystemRole },
  req: Pick<Request, 'ip' | 'headers'>,
  options: { remember: boolean; provider: SessionProvider },
): Promise<string> {
  const expiresAt = new Date(Date.now() + sessionLifetimeMs(options.remember));
  const row = (
    await query(
      `INSERT INTO user_sessions (user_id, provider, user_agent, ip_address, remember, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
      [
        user.id,
        options.provider,
        typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].slice(0, 512) : null,
        req.ip ?? null,
        options.remember,
        expiresAt,
      ],
    )
  ).rows[0];
  return authProvider.generateToken(
    { userId: user.id, email: user.email, systemRole: user.systemRole, sessionId: row.id },
    { remember: options.remember },
  );
}

/** Ends one of the account's own sessions. Returns false when it is not theirs or already ended. */
export async function revokeSession(userId: string, sessionId: string): Promise<boolean> {
  const res = await query(
    `UPDATE user_sessions SET revoked_at = NOW()
      WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
    [sessionId, userId],
  );
  return (res.rowCount ?? 0) > 0;
}

/** Ends every session of the account except `keepSessionId` (null keeps none). Returns how many ended. */
export async function revokeOtherSessions(userId: string, keepSessionId: string | null): Promise<number> {
  const res = await query(
    `UPDATE user_sessions SET revoked_at = NOW()
      WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > NOW()
        AND ($2::uuid IS NULL OR id <> $2)`,
    [userId, keepSessionId],
  );
  return res.rowCount ?? 0;
}
