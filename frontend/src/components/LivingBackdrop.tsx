import React from 'react';
import { useTheme } from '../context/ThemeContext.js';
import { WovenField } from './WovenField.js';

/** The moving background of the landing page and the workspace: two slow lights, a constellation and silk strands, only in empty space. */
export const LivingBackdrop: React.FC<{ interactive?: boolean }> = ({ interactive }) => {
  // thin teal lines wash out on a pale page, so the light theme draws them much stronger
  const light = useTheme().resolved === 'light';
  return (
    <div className="living-bg" aria-hidden="true">
      <WovenField variant="field" intensity={light ? 3 : 0.8} interactive={interactive} avoidContent />
      <WovenField variant="waves" intensity={light ? 2 : 0.8} className="living-bg-waves" avoidContent />
    </div>
  );
};
