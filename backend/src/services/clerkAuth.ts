import { createClerkClient, verifyToken } from '@clerk/backend';
import { ENV } from '../config/env.js';

/** Sign-in with Google through Clerk. Off unless CLERK_SECRET_KEY is set. */
export const clerkConfigured = (): boolean => !!ENV.CLERK_SECRET_KEY;

/** Verifies a Clerk session token and returns the person's verified email, or null for anything not trustworthy. */
export async function verifyClerkIdentity(token: unknown): Promise<{ sub: string; email: string; name: string } | null> {
  if (typeof token !== 'string' || !token) return null;
  try {
    const { sub } = await verifyToken(token, { secretKey: ENV.CLERK_SECRET_KEY });
    const u = await createClerkClient({ secretKey: ENV.CLERK_SECRET_KEY }).users.getUser(sub);
    const email = u.emailAddresses.find((e) => e.id === u.primaryEmailAddressId);
    if (!email || email.verification?.status !== 'verified') return null;
    return { sub, email: email.emailAddress, name: [u.firstName, u.lastName].filter(Boolean).join(' ') };
  } catch {
    return null;
  }
}
