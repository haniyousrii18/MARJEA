import { describe, expect, it, vi } from 'vitest';

const fake = (init: Record<string, string>) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};

describe('legacyStorage', () => {
  it('copies old naseej_* values once and keeps a value already saved under the new key', async () => {
    const local = fake({ naseej_token: 'T', naseej_lang: 'en', marjea_theme: 'dark', naseej_theme: 'light' });
    const session = fake({ naseej_user: '{"id":1}' });
    vi.stubGlobal('localStorage', local);
    vi.stubGlobal('sessionStorage', session);
    await import('../src/lib/legacyStorage');
    expect(local.getItem('marjea_token')).toBe('T');
    expect(local.getItem('marjea_lang')).toBe('en');
    expect(local.getItem('marjea_theme')).toBe('dark');
    expect(session.getItem('marjea_user')).toBe('{"id":1}');
    expect([...local.m.keys(), ...session.m.keys()].some((k) => k.startsWith('naseej_'))).toBe(false);
  });
});
