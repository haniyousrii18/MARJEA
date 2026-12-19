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

const CLOSE_MS = 260;
const CHIP_H = 36;
const CHIP_GAP = 14;
const PAD_B = 12;

/**
 * Floating filter, branch design (approved mockup v13): one small round button above the assistant button.
 * Pressing it fans thin curved branches out of the TOP of the button to an aligned column of pill chips, one per
 * filter group; pressing a chip opens that group's panel beside the branches (radio rows, counts, apply/clear).
 * Filters apply as they are chosen; «تطبيق» only closes. It owns no filter state: callers pass the controls as
 * `content` and the active count as `badge`. The same component serves every filtered list in the app.
 */
export const FloatingFilter: React.FC<{ label: string; groups: FilterGroup[]; badge: number; resetLabel: string; onReset: () => void }> = ({ label, groups, badge, resetLabel, onReset }) => {
  const A = useA();
  const C = A.health.common;
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const fab = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | undefined>(undefined);

  const close = () => {
    if (!open || closing) return;
    setClosing(true);
    timer.current = window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
      setPanelOpen(false);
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

  const n = groups.length;
  const colH = n * CHIP_H + (n - 1) * CHIP_GAP + PAD_B;
  const group = groups.find((g) => g.id === selected) ?? null;

  const pick = (id: string) => {
    if (selected === id && panelOpen) {
      setPanelOpen(false);
      return;
    }
    setSelected(id);
    setPanelOpen(true);
  };

  // Drawn into the app frame, not into the page: the page fades and slides in on every navigation, and a transformed ancestor
  // would make this fixed button start in the wrong place and glide to its corner.
  return createPortal(
    <div className="hp-ff" data-open={open && !closing ? true : undefined} data-closing={closing || undefined}>
      {open && <div className="hp-ff-scrim" aria-hidden="true" onClick={close} />}
      {open && (
        <div className="hp-ff-branches" role="dialog" aria-label={label} style={{ '--n': n } as React.CSSProperties}>
          <svg className="hp-ff-curves" width="58" height={colH} viewBox={`0 0 58 ${colH}`} aria-hidden="true" focusable="false">
            {groups.map((g, i) => {
              const cy = PAD_B + CHIP_H / 2 + (n - 1 - i) * (CHIP_H + CHIP_GAP);
              const y = colH - cy;
              return (
                <g key={g.id} style={{ '--i': i } as React.CSSProperties}>
                  <path className="hp-ff-curve" d={`M21 ${colH} C 21 ${y + 34}, 38 ${y + 6}, 56 ${y}`} pathLength={100} />
                  <circle className="hp-ff-branch-node" cx="56" cy={y} r="2.4" />
                </g>
              );
            })}
          </svg>
          <div className="hp-ff-chips">
            {groups.map((g, i) => (
              <button
                key={g.id}
                type="button"
                className="hp-ff-chip"
                style={{ '--i': i } as React.CSSProperties}
                data-on={selected === g.id || undefined}
                data-active={g.active || undefined}
                aria-expanded={selected === g.id && panelOpen}
                onClick={() => pick(g.id)}
              >
                {g.label}
                {g.active && selected !== g.id && <span className="hp-ff-chip-dot" aria-hidden="true" />}
              </button>
            ))}
          </div>
          {panelOpen && group && (
            <section key={group.id} className="hp-ff-panel" aria-label={group.label}>
              <h2>{group.label}</h2>
              <div className="hp-ff-panel-body">{group.content}</div>
              <div className="hp-ff-foot">
                <button type="button" className="hp-ff-apply" onClick={close}>
                  {C.apply}
                </button>
                <button type="button" className="hp-ff-reset-btn" onClick={onReset}>
                  {resetLabel}
                </button>
              </div>
            </section>
          )}
        </div>
      )}
      <button ref={fab} type="button" className="hp-ff-fab" aria-label={label} aria-haspopup="dialog" aria-expanded={open && !closing} onClick={() => (open ? close() : setOpen(true))}>
        <span className="hp-ff-ico hp-ff-ico--open" aria-hidden="true">
          <AppIcon name="settings" size={20} />
        </span>
        <span className="hp-ff-ico hp-ff-ico--close" aria-hidden="true">
          <AppIcon name="close" size={20} />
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
