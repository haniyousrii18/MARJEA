import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AppIcon, type IconName } from '../AppIcons.js';
import { formatNum } from '../format.js';
import { useA } from '../useA.js';

export interface FilterGroup {
  id: string;
  label: string;
  icon: IconName;
  /** true when this group narrows or reorders the list */
  active: boolean;
  content: React.ReactNode;
}

const CLOSE_MS = 220;

/**
 * Floating filter: one round button beside the page (the sliders icon, with a badge counting the active filters).
 * Open, a single glass panel rises from the button over a gently blurred page, holding every group as an organised
 * section; filters apply as they are chosen and «تطبيق» only closes the panel. It owns no filter state: callers pass
 * the controls as `content` and the count as `badge`. The same component serves every filtered list in the app.
 */
export const FloatingFilter: React.FC<{ label: string; groups: FilterGroup[]; badge: number; resetLabel: string; onReset: () => void }> = ({ label, groups, badge, resetLabel, onReset }) => {
  const A = useA();
  const C = A.health.common;
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const fab = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const close = () => {
    if (!open || closing) return;
    setClosing(true);
    timer.current = window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
      fab.current?.focus();
    }, CLOSE_MS);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });

  // Drawn into the app frame, not into the page: the page fades and slides in on every navigation, and a transformed ancestor
  // would make this fixed button start in the wrong place and glide to its corner.
  return createPortal(
    <div className="hp-ff" data-open={open && !closing ? true : undefined} data-closing={closing || undefined}>
      {open && <div className="hp-ff-scrim" aria-hidden="true" onClick={close} />}
      {open && (
        <div className="hp-ff-glass" role="dialog" aria-label={label}>
          <div className="hp-ff-head">
            <h2>{label}</h2>
            {badge > 0 && (
              <button type="button" className="hp-ff-clear" onClick={onReset}>
                {resetLabel}
              </button>
            )}
          </div>
          <div className="hp-ff-sections">
            {groups.map((g, i) => (
              <section key={g.id} className="hp-ff-section" style={{ '--i': i } as React.CSSProperties} aria-label={g.label}>
                <h3>
                  <AppIcon name={g.icon} size={15} />
                  {g.label}
                  {g.active && <span className="hp-ff-dot" aria-hidden="true" />}
                </h3>
                {g.content}
              </section>
            ))}
          </div>
          <div className="hp-ff-foot">
            {badge > 0 && (
              <button type="button" className="hp-ff-reset-btn" onClick={onReset}>
                {resetLabel}
              </button>
            )}
            <button type="button" className="hp-ff-apply" onClick={close}>
              {C.apply}
            </button>
          </div>
        </div>
      )}
      <button ref={fab} type="button" className="hp-ff-fab" aria-label={label} aria-haspopup="dialog" aria-expanded={open && !closing} onClick={() => (open ? close() : setOpen(true))}>
        <span className="hp-ff-ico hp-ff-ico--open" aria-hidden="true">
          <AppIcon name="settings" size={24} />
        </span>
        <span className="hp-ff-ico hp-ff-ico--close" aria-hidden="true">
          <AppIcon name="close" size={24} />
        </span>
        {badge > 0 && (
          <span className="hp-ff-badge" aria-live="polite">
            {formatNum(A.lang, badge)}
          </span>
        )}
      </button>
    </div>,
    document.querySelector('.na-app') ?? document.body,
  );
};
