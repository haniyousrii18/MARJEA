import React from 'react';
import { AppIcon, type IconName } from '../AppIcons.js';
import { useA } from '../useA.js';

export interface PriorityCard {
  key: 'visit' | 'result' | 'refill';
  icon: IconName;
  /** the one line that matters, already formatted */
  headline: React.ReactNode;
  detail?: React.ReactNode;
  chip?: string;
  onOpen: () => void;
}

/** Up to three cards answering what needs the patient now. A card with nothing behind it is simply not passed in. */
export const PriorityCards: React.FC<{ cards: PriorityCard[] }> = ({ cards }) => {
  const P = useA().health.home.priority;
  if (cards.length === 0) return null;
  return (
    <ul className="td-prio" aria-label={P.visit}>
      {cards.map((c) => (
        <li key={c.key}>
          <button type="button" className="td-prio-card" onClick={c.onOpen}>
            <span className="td-prio-ico" aria-hidden="true">
              <AppIcon name={c.icon} size={20} />
            </span>
            <span className="td-prio-text">
              <strong>{P[c.key]}</strong>
              {c.detail && <span>{c.detail}</span>}
            </span>
            {c.chip && <span className="td-prio-chip">{c.chip}</span>}
            <span className="td-prio-head">{c.headline}</span>
          </button>
        </li>
      ))}
    </ul>
  );
};
