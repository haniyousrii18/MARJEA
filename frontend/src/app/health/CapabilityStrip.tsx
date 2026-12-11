import React from 'react';
import { AppIcon, type IconName } from '../AppIcons.js';
import { useA } from '../useA.js';

/** The home row of assistant prompts. No behaviour of its own: each chip hands its label to `onAsk`. */
export const CapabilityStrip: React.FC<{ onAsk: (prompt: string) => void }> = ({ onAsk }) => {
  const S = useA().health.home.strip;
  const chips: Array<{ icon: IconName; label: string }> = [
    { icon: 'message', label: S.question },
    { icon: 'summary', label: S.summarize },
    { icon: 'flask', label: S.compare },
    { icon: 'alert', label: S.missing },
  ];
  return (
    <section className="td-strip" aria-labelledby="td-strip-h">
      <h2 id="td-strip-h" className="hp-h2">
        {S.title}
      </h2>
      <ul>
        {chips.map((c) => (
          <li key={c.label}>
            <button type="button" className="td-chip" onClick={() => onAsk(c.label)}>
              <AppIcon name={c.icon} size={16} />
              <span>{c.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};
