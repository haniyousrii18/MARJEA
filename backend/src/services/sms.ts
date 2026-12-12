import { ENV } from '../config/env.js';

/** Text messages, same shape as the mail service: Twilio when configured, the API console (and `smsOutbox`) in development, refused in production. */
export type SmsMode = 'twilio' | 'dev' | 'off';
export class SmsNotConfiguredError extends Error {}

export const smsMode = (): SmsMode => (ENV.TWILIO_ACCOUNT_SID && ENV.TWILIO_AUTH_TOKEN && ENV.TWILIO_FROM ? 'twilio' : ENV.NODE_ENV === 'production' ? 'off' : 'dev');

export const smsOutbox: { to: string; text: string }[] = [];
export const clearSmsOutbox = () => void (smsOutbox.length = 0);

export async function sendSms(to: string, text: string): Promise<void> {
  const mode = smsMode();
  if (mode === 'off') throw new SmsNotConfiguredError('SMS is not configured on this server.');
  if (mode === 'dev') {
    smsOutbox.push({ to, text });
    if (ENV.NODE_ENV !== 'test') console.log(`\n[SMS:dev] To: ${to}\n[SMS:dev] ${text}\n`);
    return;
  }
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${ENV.TWILIO_ACCOUNT_SID}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${ENV.TWILIO_ACCOUNT_SID}:${ENV.TWILIO_AUTH_TOKEN}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: to, From: ENV.TWILIO_FROM, Body: text }),
  });
  if (!res.ok) throw new Error(`SMS provider refused the message (${res.status}).`);
}
