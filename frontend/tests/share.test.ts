import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BASE_MIN, CUSTOM_MIN, catOf } from '../src/app/health/Sharing.js';
import type { VaultDoc } from '../src/app/health/Vault.js';

const doc = (docType: string | null) => ({ docType }) as VaultDoc;

describe('share create dialog logic', () => {
  it('offers 15m/30m/1h/2h plus custom 3/6/12/18/24h only', () => {
    expect(BASE_MIN).toEqual([15, 30, 60, 120]);
    expect(CUSTOM_MIN).toEqual([180, 360, 720, 1080, 1440]);
  });
  it('groups documents into prescriptions, labs, imaging, other', () => {
    expect(catOf(doc('prescription'))).toBe('rx');
    expect(catOf(doc('lab_report'))).toBe('lab');
    expect(catOf(doc('imaging_report'))).toBe('imaging');
    expect(catOf(doc('referral'))).toBe('other');
    expect(catOf(doc(null))).toBe('other');
  });
});

describe('emergency card management link', () => {
  it('deep-links to the settings privacy & sharing tab, not the account tab', () => {
    const sharing = readFileSync(new URL('../src/app/health/Sharing.tsx', import.meta.url), 'utf8');
    expect(sharing).toContain("navigate('patient/settings?tab=privacy')");
    expect(sharing).not.toContain("navigate('patient/settings')");
  });
});

describe('new-feature badges', () => {
  it('shows no «جديد»/New badge anywhere in settings privacy', () => {
    for (const f of ['../src/app/health/EmergencyCard.tsx', '../src/app/health/PrivacyPanel.tsx', '../src/app/i18n/settings.ts']) {
      expect(readFileSync(new URL(f, import.meta.url), 'utf8')).not.toContain('newBadge');
    }
  });
});
