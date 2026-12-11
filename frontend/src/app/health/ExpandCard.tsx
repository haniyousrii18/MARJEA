import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';
import { AppIcon } from '../AppIcons.js';
import { useA } from '../useA.js';
import { EASE } from '../../components/motion.js';
import { lockScroll } from '../../lib/overlay.js';

export type CardShape = 'hero' | 'flat' | 'plain';

// Corner radii per shape: [start-top, end-top, end-bottom, start-bottom]. Written as four longhands so the layout animation
// can correct each corner while the box changes size.
const RADII: Record<CardShape, [number, number, number, number]> = { hero: [36, 36, 10, 36], flat: [10, 28, 28, 28], plain: [24, 24, 24, 24] };

// a little give at the end, so the card settles instead of stopping
const SPRING = { type: 'spring', stiffness: 210, damping: 24, mass: 0.9 } as const;

/**
 * A dashboard card that opens where you are looking: it grows from its spot into a centred panel on the screen (never
 * somewhere further down the page), the page blurs back, and the details rise in one after another.
 * Back, Escape or a click outside returns it to its spot. The collapsed card and the open one share a layout id, so
 * the browser draws one box changing size rather than two boxes swapping.
 */
export const ExpandCard: React.FC<{ title?: string; label: string; shape?: CardShape; className?: string; summary: React.ReactNode; detail: React.ReactNode; heading?: React.ReactNode }> = ({ title, label, shape = 'plain', className = '', summary, detail, heading }) => {
  const A = useA();
  const lid = useId();
  const [open, setOpen] = useState(false);
  const [height, setHeight] = useState(0);
  const card = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);

  const [sTop, eTop, eBottom, sBottom] = RADII[shape];
  const corners = A.isRtl
    ? { borderTopRightRadius: sTop, borderTopLeftRadius: eTop, borderBottomLeftRadius: eBottom, borderBottomRightRadius: sBottom }
    : { borderTopLeftRadius: sTop, borderTopRightRadius: eTop, borderBottomRightRadius: eBottom, borderBottomLeftRadius: sBottom };

  const show = () => {
    setHeight(card.current?.getBoundingClientRect().height ?? 0);
    setOpen(true);
  };
  const hide = () => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    if (!open) return;
    const unlock = lockScroll();
    back.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === 'Escape' && hide();
    document.addEventListener('keydown', key);
    return () => {
      unlock();
      document.removeEventListener('keydown', key);
    };
  }, [open]);

  // a click on the card opens it, unless it landed on a control inside (those keep their own job)
  const click = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('a, button, input, select, textarea, label')) return;
    show();
  };

  const heads = (
    <>
      {title && (
        <h2 className="hp-h2" id={`${lid}-t`}>
          {title}
        </h2>
      )}
      {heading}
    </>
  );

  return (
    <>
      {open ? (
        <div className="td-xc-hold" style={{ minBlockSize: height }} aria-hidden="true" />
      ) : (
        <m.section
          ref={card}
          layoutId={lid}
          className={`hp-td-block td-xc td-xc--${shape} ${className}`}
          style={corners}
          aria-labelledby={title ? `${lid}-t` : undefined}
          whileHover={{ y: -3 }}
          transition={SPRING}
          onClick={click}
        >
          <div className="td-xc-bar">
            {heads}
            <button ref={opener} type="button" className="td-xc-open" aria-expanded="false" aria-label={`${A.health.common.open}: ${label}`} onClick={show}>
              <AppIcon name="chevron" size={16} />
            </button>
          </div>
          {summary}
        </m.section>
      )}
      {createPortal(
        <AnimatePresence>
          {open && (
            <div key="layer" className="td-xc-layer">
              <m.div className="td-xc-scrim" aria-hidden="true" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: EASE }} onClick={hide} />
              <m.section layoutId={lid} role="dialog" aria-modal="true" aria-label={label} className={`hp-td-block td-xc td-xc--open td-xc--${shape} ${className}`} style={corners} transition={SPRING}>
                <m.div className="td-xc-bar" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.14, duration: 0.45, ease: EASE }}>
                  <button ref={back} type="button" className="td-xc-back" onClick={hide}>
                    <AppIcon name="chevron" size={16} className="td-xc-back-ico" />
                    {A.health.common.back}
                  </button>
                  {title && <h2 className="hp-h2">{title}</h2>}
                </m.div>
                <m.div className="td-xc-detail" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 0.18, duration: 0.4, ease: EASE }}>
                  {detail}
                </m.div>
              </m.section>
            </div>
          )}
        </AnimatePresence>,
        // drawn into the app frame: the page wrapper animates on every visit, and a moving ancestor would drag a fixed panel with it
        document.querySelector('.na-app') ?? document.body,
      )}
    </>
  );
};
