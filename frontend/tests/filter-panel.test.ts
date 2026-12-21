import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appT } from '../src/app/i18n/index.js';

// The filter is one shared component on every filtered list; these pin its contract
// (small sliders button + active-count badge, branches from the top of the button to aligned
// pill chips, a panel beside the branches per group, blur scrim, Esc/outside close).
const component = readFileSync(new URL('../src/app/health/FloatingFilter.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/health.css', import.meta.url), 'utf8');
const vault = readFileSync(new URL('../src/app/health/Vault.tsx', import.meta.url), 'utf8');

describe('floating filter branches', () => {
  it('keeps the sliders icon and shows a localised badge only when filters are active', () => {
    expect(component).toContain('name="settings"');
    expect(component).toContain('badge > 0');
    expect(component).toContain('formatNum(A.lang, badge)');
  });

  it('fans one branch chip per group and opens that group panel beside them', () => {
    expect(component).toContain('hp-ff-branches');
    expect(component).toContain('hp-ff-curve');
    expect(component).toContain('hp-ff-chip');
    expect(component).toContain('hp-ff-panel');
    expect(component).toContain('C.apply');
    expect(component).toContain('onReset');
  });

  it('closes on Escape and on the scrim, with a reverse (closing) state', () => {
    expect(component).toContain("e.key === 'Escape'");
    expect(component).toContain('hp-ff-scrim');
    expect(component).toContain('data-closing');
  });

  it('blurs the page gently and draws the branches with a stagger', () => {
    expect(css).toMatch(/\.hp-ff-scrim \{[^}]*backdrop-filter: blur\(5px\)/s);
    expect(css).toContain('@keyframes hp-ff-draw');
    expect(css).toContain('.hp-ff-chip[data-on]');
  });

  it('keeps view mode in the documents page toolbar, not in the filter', () => {
    expect(vault).not.toContain("id: 'view'");
    expect(vault).toContain('hp-lib-seg');
    expect(vault.indexOf('hp-lib-seg')).toBeLessThan(vault.indexOf('<FloatingFilter'));
  });

  it('ships the apply label in both languages', () => {
    expect(appT.ar.health.common.apply).toBe('تطبيق');
    expect(appT.en.health.common.apply).toBe('Apply');
  });
});
