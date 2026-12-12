/** Sign-in with Google through Clerk. Off unless VITE_CLERK_PUBLISHABLE_KEY is set (then the button uses Clerk). */
export const CLERK_KEY: string = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '';

// clerk-js (loaded by ClerkProvider) publishes itself as window.Clerk.
const clerk = (): any => (window as any).Clerk;

async function ready(): Promise<any> {
  for (let i = 0; i < 100 && !clerk()?.loaded; i++) await new Promise((r) => setTimeout(r, 100));
  return clerk();
}

/** Sends the browser to Google through Clerk; Clerk returns to /sso-callback, which lands on #/clerk. */
export async function startClerkGoogle(): Promise<void> {
  const c = await ready();
  await c.client.signIn.authenticateWithRedirect({ strategy: 'oauth_google', redirectUrl: '/sso-callback', redirectUrlComplete: '/#/clerk' });
}

/** The Clerk session token for the person who just returned from Google (null if there is none). */
export async function clerkSessionToken(): Promise<string | null> {
  const c = await ready();
  return (await c.session?.getToken()) ?? null;
}

/** Clerk only proves the identity once; our own session takes over, so Clerk's is closed. */
export const endClerkSession = (): Promise<void> => clerk()?.signOut?.().catch(() => undefined);
