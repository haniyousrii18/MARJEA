import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { AppIcon, type IconName } from '../AppIcons.js';
import { cssRect, cssViewport } from '../../lib/viewport.js';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  danger?: boolean;
  icon?: IconName;
  /** draw a hairline above this item */
  divider?: boolean;
}

/** The «⋯» menu: opens on click, closes on outside click, Escape or selection, arrow keys move between items. */
export const MenuButton: React.FC<{ label: string; items: MenuItem[] }> = ({ label, items }) => {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();

  // The list is fixed-positioned from the button's box, then clamped into the viewport: it flips above the button near the
  // bottom edge and never runs under the sidebar or off either side. Scrolling or resizing closes it.
  useLayoutEffect(() => {
    const ul = list.current;
    const btn = root.current?.querySelector('button');
    if (!open || !ul || !btn) return;
    const b = cssRect(btn);
    const vp = cssViewport();
    const w = ul.offsetWidth;
    const h = ul.offsetHeight;
    const rtl = getComputedStyle(btn).direction === 'rtl';
    const sideEl = document.querySelector('.na-side');
    const side = sideEl ? cssRect(sideEl) : undefined;
    const minX = rtl ? 8 : Math.max(8, side && side.right > 0 && side.left < 8 ? side.right + 8 : 8);
    const maxX = vp.w - 8 - (rtl && side && side.left > 0 ? vp.w - side.left : 0);
    let x = rtl ? b.left : b.right - w;
    x = Math.min(Math.max(x, minX), Math.max(minX, maxX - w));
    let y = b.bottom + 4;
    if (y + h > vp.h - 8) y = Math.max(8, b.top - 4 - h);
    ul.style.left = `${x}px`;
    ul.style.top = `${y}px`;
    const shut = () => setOpen(false);
    window.addEventListener('scroll', shut, true);
    window.addEventListener('resize', shut);
    return () => {
      window.removeEventListener('scroll', shut, true);
      window.removeEventListener('resize', shut);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', away);
    root.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    return () => document.removeEventListener('mousedown', away);
  }, [open]);

  const key = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setOpen(false);
      root.current?.querySelector<HTMLElement>('button')?.focus();
      return;
    }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const els = Array.from(root.current?.querySelectorAll<HTMLElement>('[role=menuitem]') ?? []);
    const at = els.indexOf(document.activeElement as HTMLElement);
    els[(at + (e.key === 'ArrowDown' ? 1 : -1) + els.length) % els.length]?.focus();
  };

  return (
    <div className="hp-menu" ref={root} onKeyDown={key}>
      <button type="button" className="hp-menu-btn" aria-label={label} aria-haspopup="menu" aria-expanded={open} aria-controls={id} onClick={() => setOpen((o) => !o)}>
        <AppIcon name="more" size={20} />
      </button>
      {open && (
        <ul className="hp-menu-list" id={id} role="menu" ref={list}>
          {items.map((it) => (
            <li key={it.label} role="none" className={it.divider ? 'hp-menu-sep' : undefined}>
              <button
                type="button"
                role="menuitem"
                className="hp-menu-item"
                data-danger={it.danger || undefined}
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
              >
                {it.icon && <AppIcon name={it.icon} size={16} />}
                {it.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
