import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppIcon, type IconName } from '../AppIcons.js';
import { useA } from '../useA.js';

export interface FilterGroup {
  id: string;
  label: string;
  icon: IconName;
  /** true when this group narrows or reorders the list */
  active: boolean;
  content: React.ReactNode;
}

const PILL_H = 44;

/**
 * Floating filter: one round button beside the page. Open, it lets a pill hang from the button on a rope for each group,
 * scattered on an arc toward the middle of the page; a pill opens its own controls in a panel above the arc. It owns no
 * filter state: callers pass the controls as `content` and the count as `badge`.
 */
export const FloatingFilter: React.FC<{ label: string; groups: FilterGroup[]; badge: number; resetLabel: string; onReset: () => void }> = ({ label, groups, badge, resetLabel, onReset }) => {
  const A = useA();
  const [open, setOpen] = useState(false);
  const [group, setGroup] = useState<string | null>(null);
  const fab = useRef<HTMLButtonElement>(null);

  const close = () => {
    setOpen(false);
    setGroup(null);
    fab.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (group) setGroup(null);
        else close();
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });

  const current = groups.find((g) => g.id === group);
  const items: Array<{ id: string; label: string; icon: IconName; on: boolean; reset?: boolean }> = [
    ...groups.map((g) => ({ id: g.id, label: g.label, icon: g.icon, on: g.active })),
    ...(badge > 0 ? [{ id: '__reset', label: resetLabel, icon: 'close' as IconName, on: false, reset: true }] : []),
  ];
  // Toward the middle of the page: the pills extend right of the button in Arabic and left of it in English.
  // One tidy column rising from the button: each pill hangs from its own rope and swings a little further out in the
  // middle, so nothing overlaps and every pill stays fully on screen.
  const dir = A.isRtl ? 1 : -1;
  const n = items.length;
  const pts = items.map((_, i) => ({
    x: Math.round(dir * (30 + Math.sin(((i + 0.5) / n) * Math.PI) * 46)),
    y: 96 + i * 56,
  }));
  const top = Math.max(0, ...pts.map((p) => p.y)) + PILL_H / 2 + 14;

  // Drawn into the app frame, not into the page: the page fades and slides in on every navigation, and a transformed ancestor
  // would make this fixed button start in the wrong place and glide to its corner.
  return createPortal(
    <div className="hp-ff" data-open={open || undefined}>
      {open && <div className="hp-ff-scrim" aria-hidden="true" onClick={close} />}
      {open && (
        <div className="hp-ff-fan" role="dialog" aria-label={label} style={{ '--top': `${top}px` } as React.CSSProperties}>
          <svg className="hp-ff-ropes" width="1" height="1" aria-hidden="true">
            {pts.map((p, i) => (
              <path key={items[i].id} className="hp-ff-rope" pathLength={1} d={`M0 0 C 0 ${-p.y * 0.55} ${p.x * 0.5} ${-p.y} ${p.x} ${-p.y}`} style={{ '--i': i } as React.CSSProperties} />
            ))}
          </svg>
          {current && <div className="hp-ff-panel">{current.content}</div>}
          {items.map((it, i) => (
            <div key={it.id} className="hp-ff-node" style={{ '--x': `${pts[i].x}px`, '--y': `${-pts[i].y}px`, '--i': i } as React.CSSProperties}>
              <span className="hp-ff-bob" data-dir={dir} style={{ '--i': i } as React.CSSProperties}>
                <button
                  type="button"
                  className={`hp-ff-pill${it.reset ? ' hp-ff-reset' : ''}`}
                  aria-expanded={it.reset ? undefined : group === it.id}
                  data-on={it.on || undefined}
                  onClick={() => (it.reset ? onReset() : setGroup(group === it.id ? null : it.id))}
                >
                  <AppIcon name={it.icon} size={16} />
                  {it.label}
                </button>
              </span>
            </div>
          ))}
        </div>
      )}
      <button ref={fab} type="button" className="hp-ff-fab" aria-label={label} aria-haspopup="dialog" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}>
        <span className="hp-ff-ico hp-ff-ico--open" aria-hidden="true">
          <AppIcon name="settings" size={24} />
        </span>
        <span className="hp-ff-ico hp-ff-ico--close" aria-hidden="true">
          <AppIcon name="close" size={24} />
        </span>
        {badge > 0 && (
          <span className="hp-ff-badge" aria-live="polite">
            {badge}
          </span>
        )}
      </button>
    </div>,
    document.querySelector('.na-app') ?? document.body,
  );
};
