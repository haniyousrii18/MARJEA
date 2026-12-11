import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { appT } from '../src/app/i18n/index.js';

// The filter is one shared component on every filtered list; these pin its contract
// (sliders button + active-count badge, glass panel, blur scrim, Esc/outside close).
const component = readFileSync(new URL('../src/app/health/FloatingFilter.tsx', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/styles/health.css', import.meta.url), 'utf8');

describe('floating filter glass panel', () => {
  it('keeps the sliders icon and shows a localised badge only when filters are active', () => {
    expect(component).toContain('name="settings"');
    expect(component).toContain('badge > 0');
    expect(component).toContain('formatNum(A.lang, badge)');
  });

  it('opens one dialog panel with a section per group and apply/reset actions', () => {
    expect(component).toContain('role="dialog"');
    expect(component).toContain('hp-ff-section');
    expect(component).toContain('C.apply');
    expect(component).toContain('onReset');
  });

  it('closes on Escape and on the scrim, with a reverse (closing) state', () => {
    expect(component).toContain("e.key === 'Escape'");
    expect(component).toContain('hp-ff-scrim');
    expect(component).toContain('data-closing');
  });

  it('blurs the page gently behind the panel', () => {
    expect(css).toContain('.hp-ff-glass');
    expect(css).toMatch(/\.hp-ff-scrim \{[^}]*backdrop-filter: blur\(5px\)/s);
  });

  it('ships the apply label in both languages', () => {
    expect(appT.ar.health.common.apply).toBe('تطبيق');
    expect(appT.en.health.common.apply).toBe('Apply');
  });
});
