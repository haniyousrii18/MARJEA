import React, { useEffect, useRef } from 'react';
import { useLang } from '../../context/LangContext.js';

/* The landing hero drawing: the patient's papers flow into one temporary code, and the doctor's phone reads it.
   Drawn on a 400 x 470 canvas. The public site always plays its motion (DESIGN.md §9). */

/** An illustrative code on a 21 x 21 grid, deliberately not scannable. Also used by the phone in the steps section. */
export const CODE_CELLS = (() => {
  let seed = 5;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const cells: Array<{ x: number; y: number; delay: number; src: number }> = [];
  for (let y = 0; y < 21; y++)
    for (let x = 0; x < 21; x++) {
      if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12) || rnd() > 0.48) continue;
      cells.push({ x, y, delay: rnd(), src: Math.floor(rnd() * 5) });
    }
  return cells;
})();

const ease = (v: number) => {
  const k = Math.max(0, Math.min(1, v));
  return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export const HeroShare: React.FC = () => {
  const { t, isRtl } = useLang();
  const H = t.landing.home;
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0;
    let visible = true;
    const start = performance.now();

    const token = (name: string) => getComputedStyle(canvas).getPropertyValue(name).trim();
    const box = (x: number, y: number, w: number, h: number, r: number | number[], fill?: string | null, stroke?: string, line = 1) => {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
    };

    const draw = (time: number) => {
      const font = getComputedStyle(canvas).fontFamily;
      const c = {
        primary: token('--primary'), surface: token('--surface'), raised: token('--surface-muted'), line: token('--border'),
        text: token('--text-primary'), muted: token('--text-secondary'), paper: token('--paper'), ink: token('--paper-ink'),
        paperLine: token('--paper-line'), accent: token('--paper-accent'), faint: token('--paper-accent-wash'),
      };
      // the story reads from the start side (code, then phone), so the two swap places in English
      const X = (x: number) => (isRtl ? x : 400 - x);
      const txt = (s: string, x: number, y: number, px: number, color: string, bold = false, align: CanvasTextAlign = 'center') => {
        ctx.font = `${bold ? 'bold ' : ''}${px}px ${font}`;
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.fillText(s, x, y);
      };
      const paper = (kind: number, x: number, y: number, rot: number, alpha: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(rot);
        ctx.scale(0.8, 0.8);
        ctx.globalAlpha = alpha;
        ctx.shadowColor = 'rgba(0,0,0,.28)';
        ctx.shadowBlur = 14;
        ctx.shadowOffsetY = 6;
        box(-40, -50, 80, 102, 9, c.paper);
        ctx.shadowColor = 'transparent';
        box(-40, -50, 80, 102, 9, null, c.paperLine, 1.2);
        ctx.fillStyle = ctx.strokeStyle = c.accent;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        if (kind === 0) {
          ctx.fillRect(-27, -38, 5, 15);
          ctx.fillRect(-32, -33, 15, 5);
          ctx.fillStyle = c.paperLine;
          for (let i = 0; i < 4; i++) ctx.fillRect(-29, -14 + i * 9, i === 3 ? 34 : 58, 4);
        } else if (kind === 1) {
          [18, 30, 12, 24].forEach((h, i) => ctx.fillRect(-27 + i * 15, 10 - h, 9, h));
          ctx.fillStyle = c.paperLine;
          ctx.fillRect(-29, 16, 58, 4);
        } else if (kind === 2) {
          ctx.save();
          ctx.translate(0, -12);
          ctx.rotate(-0.7);
          box(-21, -9, 42, 18, 9, null, c.accent, 3);
          box(-21, -9, 21, 18, [9, 0, 0, 9], c.accent);
          ctx.restore();
          ctx.fillStyle = c.paperLine;
          ctx.fillRect(-29, 10, 58, 4);
          ctx.fillRect(-29, 19, 40, 4);
        } else if (kind === 3) {
          box(-29, -34, 58, 52, 6, c.ink);
          ctx.strokeStyle = ctx.fillStyle = c.faint;
          ctx.beginPath();
          ctx.moveTo(-22, 8); ctx.lineTo(-8, -10); ctx.lineTo(3, 3); ctx.lineTo(11, -6); ctx.lineTo(22, 10);
          ctx.stroke();
          ctx.beginPath(); ctx.arc(13, -21, 5, 0, 7); ctx.fill();
        } else {
          box(-27, -34, 54, 50, 7, null, c.accent, 3);
          ctx.fillRect(-27, -26, 54, 8);
          for (let i = 0; i < 6; i++) {
            ctx.fillStyle = i === 4 ? c.accent : c.paperLine;
            ctx.fillRect(-18 + (i % 3) * 15, -10 + Math.floor(i / 3) * 12, 7, 7);
          }
        }
        txt(H.docs[kind], 0, 42, 13.5, c.ink, true);
        ctx.restore();
      };

      ctx.clearRect(0, 0, 400, 470);
      const docX = [0, 1, 2, 3, 4].map((i) => X(348 - i * 74));
      const q = X(288);
      ctx.lineWidth = 2;
      ctx.strokeStyle = c.line;
      docX.forEach((x, i) => {
        ctx.globalAlpha = ease((time - 1.2) / 0.5);
        ctx.beginPath(); ctx.moveTo(x, 104); ctx.bezierCurveTo(x, 142, q, 112, q, 162); ctx.stroke();
        ctx.globalAlpha = 1;
        if (time > 1.6) {
          const u = (time * 0.55 + i * 0.2) % 1;
          const n = 1 - u;
          ctx.fillStyle = c.primary;
          ctx.beginPath();
          ctx.arc(n * n * n * x + 3 * n * n * u * x + 3 * n * u * u * q + u * u * u * q, n * n * n * 104 + 3 * n * n * u * 142 + 3 * n * u * u * 112 + u * u * u * 162, 3.5, 0, 7);
          ctx.fill();
        }
      });
      docX.forEach((x, i) => {
        const k = ease((time - i * 0.15) / 0.8);
        paper(i, x, 62 + Math.sin(time * 1.5 + i) * 3 - (1 - k) * 60, (i - 2) * 0.05 * (isRtl ? 1 : -1), k);
      });

      const k = ease((time - 1.5) / 1.6);
      if (k) {
        const size = 134, m = size / 21, x0 = q - size / 2, y0 = 238 - size / 2;
        ctx.globalAlpha = ease(k * 1.4 - 0.4);
        box(x0 - m * 1.6, y0 - m * 1.6, size + m * 3.2, size + m * 3.2, m * 2, c.paper, c.paperLine);
        ctx.globalAlpha = 1;
        const ink = k > 0.75 ? c.ink : c.primary;
        CODE_CELLS.forEach((p) => {
          const e = ease(k * 1.6 - p.delay * 0.6);
          if (!e) return;
          ctx.fillStyle = e < 0.98 ? c.primary : ink;
          ctx.fillRect(mix(docX[p.src], x0 + p.x * m, e), mix(104, y0 + p.y * m, e), m * 0.94, m * 0.94);
        });
        ctx.globalAlpha = ease(k * 2 - 1);
        [[0, 0], [14, 0], [0, 14]].forEach(([fx, fy]) => {
          box(x0 + fx * m + m / 2, y0 + fy * m + m / 2, 6 * m, 6 * m, m * 1.4, null, ink, m);
          box(x0 + (fx + 2) * m, y0 + (fy + 2) * m, 3 * m, 3 * m, m * 0.7, ink);
        });
        ctx.globalAlpha = 1;
      }

      const link = ease((time - 3) / 0.7);
      if (link) {
        ctx.setLineDash([5, 7]);
        ctx.lineDashOffset = time * 24;
        ctx.strokeStyle = c.primary;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(X(209), 238); ctx.lineTo(X(209 - 42 * link), 238); ctx.stroke();
        ctx.setLineDash([]);
        ctx.shadowColor = c.primary;
        ctx.shadowBlur = 16;
        ctx.fillStyle = c.accent;
        ctx.fillRect(q - 75, 171 + ((Math.sin(time * 2.2) + 1) / 2) * 134, 150, 3);
        ctx.shadowBlur = 0;
      }

      const p = ease((time - 3.3) / 1.2);
      if (p) {
        ctx.save();
        ctx.globalAlpha = p;
        ctx.translate(X(86), 280 + (1 - p) * 40);
        box(-70, -112, 140, 226, 24, c.surface, c.primary, 2);
        box(-18, -104, 36, 6, 3, c.line);
        txt(H.doctorView, 0, -76, 14, c.text, true);
        txt(H.readOnly, 0, -58, 11.5, c.primary);
        H.doctorRows.forEach((row, i) => {
          ctx.globalAlpha = ease(p * 2.4 - i * 0.35 - 0.6) * p;
          const y = -44 + i * 35;
          const cx = isRtl ? -46 : 46;
          box(-61, y, 122, 29, 9, c.raised);
          txt(row, isRtl ? 54 : -54, y + 19, 12, c.text, false, isRtl ? 'right' : 'left');
          ctx.fillStyle = c.primary;
          ctx.beginPath(); ctx.arc(cx, y + 14.5, 7, 0, 7); ctx.fill();
          ctx.strokeStyle = c.surface;
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.moveTo(cx - 3.2, y + 14.5); ctx.lineTo(cx - 0.8, y + 17); ctx.lineTo(cx + 3.6, y + 12); ctx.stroke();
        });
        ctx.restore();
      }

      ctx.globalAlpha = ease((time - 4.5) / 0.6);
      box(48, 408, 304, 56, 15, c.surface, c.primary);
      txt(H.shareTitle, 200, 432, 15.5, c.text, true);
      txt(H.shareSub, 200, 452, 12, c.muted);
      ctx.globalAlpha = 1;
    };

    const loop = (now: number) => {
      draw(Math.max(0, now - start) / 1000);
      if (visible) raf = requestAnimationFrame(loop);
    };
    const run = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    };
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = canvas.clientWidth * ratio;
      canvas.height = canvas.clientHeight * ratio;
      const s = (canvas.clientWidth / 400) * ratio;
      ctx.setTransform(s, 0, 0, s, 0, 0);
      run();
    };
    const size = new ResizeObserver(resize);
    size.observe(canvas);
    const seen = new IntersectionObserver((e) => {
      visible = e[0].isIntersecting;
      if (visible) run();
    });
    seen.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      size.disconnect();
      seen.disconnect();
    };
  }, [H, isRtl]);

  return <canvas ref={ref} className="nh-stage" role="img" aria-label={H.shareAlt} />;
};
