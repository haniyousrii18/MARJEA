import { createHash, randomInt, timingSafeEqual } from 'crypto';
import { query } from '../config/db.js';

/**
 * Sign-up codes: 6 digits per channel (email, phone). Stored as a hash bound to the user and channel, valid 15 minutes,
 * dead after 5 wrong tries (the person asks for new ones). Issuing a code replaces the previous one for that channel.
 */
export type Channel = 'email' | 'phone';
const MINUTES = 15;
const MAX_ATTEMPTS = 5;

const hash = (userId: string, channel: Channel, code: string) => createHash('sha256').update(`${userId}:${channel}:${code}`).digest('hex');

export async function issueCode(userId: string, channel: Channel): Promise<string> {
  const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
  await query(
    `INSERT INTO verification_codes (user_id, channel, code_hash, attempts, expires_at) VALUES ($1,$2,$3,0, NOW() + make_interval(mins => $4))
     ON CONFLICT (user_id, channel) DO UPDATE SET code_hash = EXCLUDED.code_hash, attempts = 0, expires_at = EXCLUDED.expires_at, created_at = NOW()`,
    [userId, channel, hash(userId, channel, code), MINUTES],
  );
  return code;
}

/** True only if BOTH codes are live and right. A wrong try counts against both; the codes are deleted on success. */
export async function checkCodes(userId: string, emailCode: unknown, phoneCode: unknown): Promise<boolean> {
  if (typeof emailCode !== 'string' || typeof phoneCode !== 'string' || !/^\d{6}$/.test(emailCode) || !/^\d{6}$/.test(phoneCode)) return false;
  const rows = (await query(`SELECT channel, code_hash FROM verification_codes WHERE user_id = $1 AND expires_at > NOW() AND attempts < $2`, [userId, MAX_ATTEMPTS])).rows;
  const stored = (c: Channel) => rows.find((r) => r.channel === c)?.code_hash as string | undefined;
  const same = (c: Channel, code: string) => {
    const s = stored(c);
    return !!s && timingSafeEqual(Buffer.from(s), Buffer.from(hash(userId, c, code)));
  };
  if (rows.length < 2) return false;
  if (!(same('email', emailCode) && same('phone', phoneCode))) {
    await query(`UPDATE verification_codes SET attempts = attempts + 1 WHERE user_id = $1`, [userId]);
    return false;
  }
  await query(`DELETE FROM verification_codes WHERE user_id = $1`, [userId]);
  return true;
}

/** Digits only, so "+20 100-123" and "0020 100 123" spellings of one number compare alike (the country prefix is not unified). */
export const phoneDigits = (phone: string) => phone.replace(/\D/g, '').replace(/^00/, '');

/** Does a different, confirmed account already own this number? Unconfirmed sign-ups do not hold a number. */
export async function phoneTaken(phone: string, exceptUserId?: string): Promise<boolean> {
  const r = await query(
    `SELECT 1 FROM users WHERE regexp_replace(regexp_replace(COALESCE(phone,''), '\\D', '', 'g'), '^00', '') = $1 AND email_verified_at IS NOT NULL AND ($2::uuid IS NULL OR id <> $2::uuid) LIMIT 1`,
    [phoneDigits(phone), exceptUserId ?? null],
  );
  return r.rows.length > 0;
}
