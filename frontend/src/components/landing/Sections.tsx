import React, { useEffect, useRef, useState } from 'react';
import { useInView } from 'motion/react';
import { useLang } from '../../context/LangContext.js';
import { CODE_CELLS } from './HeroShare.js';

/* The landing page's moving parts. Each block gets `nh-in` once it is scrolled into view; the motion itself is CSS
   (styles/home.css). All people, medicines and dates shown here are illustrative. */

const vars = (v: Record<string, string | number>) => v as React.CSSProperties;

function useSeen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const seen = useInView(ref, { once: true, amount: 0.2 });
  return [ref, seen ? ' nh-in' : ''] as const;
}

const Glyph: React.FC<{ d: string; className?: string }> = ({ d, className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={d} />
  </svg>
);

const DETAIL_ICONS = [
  'M4 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 10h16M8 3v4M16 3v4',
  'M6 14l8-8a2.8 2.8 0 0 1 4 4l-8 8a2.8 2.8 0 0 1-4-4zM10 10l4 4',
  'M3 12h4l2-6 4 12 2-6h6',
  'M4 5h16v11H9l-5 4z',
];
const PAPER_ICONS = ['M4 4h16v16H4zM12 8v8M8 12h8', 'M5 20V12M10 20V6M15 20v-6M20 20V9', DETAIL_ICONS[1], 'M4 5h16v14H4zM4 16l5-6 4 4 3-3 4 5', 'M5 6h14v14H5zM5 10h14M9 3v5M15 3v5'];

/* ------------------------------------------------ details that slip away, then land on paper */
export const Recall: React.FC = () => {
  const { t } = useLang();
  const L = t.landing;
  const H = L.home;
  const [memory, setMemory] = useState(false);
  const [ref, seen] = useSeen<HTMLDivElement>();
  const cards = [
    { title: L.h1_title, desc: L.h1_desc, body: <ul className="nh-dates">{H.dates.map(([d, what]) => <li key={d}><b>{d}</b><span>{what}</span></li>)}</ul> },
    { title: L.h2_title, desc: L.h2_desc, body: <div className="nh-meds">{H.meds.map((x) => <span key={x}>{x}</span>)}<span className="nh-warn">{H.allergy}</span></div> },
    { title: L.h3_title, desc: L.h3_desc, body: <ol className="nh-symptoms">{H.symptoms.map(([d, what]) => <li key={d}><b>{d}</b> {what}</li>)}</ol> },
    { title: L.h4_title, desc: L.h4_desc, body: <ul className="nh-asks">{H.questions.map((x) => <li key={x}>{x}</li>)}</ul> },
  ];
  return (
    <div ref={ref} className={`nh-recall${seen}${memory ? ' nh-mem' : ''}`}>
      <div className="nh-switch" role="group" aria-labelledby="human-title">
        <button type="button" aria-pressed={memory} onClick={() => setMemory(true)}>{H.fromMemory}</button>
        <button type="button" aria-pressed={!memory} onClick={() => setMemory(false)}>{H.withNaseej}</button>
      </div>
      <div className="nh-cards">
        {cards.map((c, i) => (
          <article key={c.title} style={vars({ '--i': i })}>
            <div className="nh-paper">
              <p className="nh-ghost" aria-hidden={!memory}><span>{H.ghosts[i]}</span></p>
              <div className="nh-clear">{c.body}</div>
            </div>
            <div className="nh-card-head">
              <Glyph d={DETAIL_ICONS[i]} />
              <h3>{c.title}</h3>
            </div>
            <p className="nh-desc">{c.desc}</p>
          </article>
        ))}
      </div>
      <p className="nh-small">{H.samples}</p>
    </div>
  );
};

/* ------------------------------------------------ four steps: the phone stays, its screen follows the step being read */
export const Story: React.FC = () => {
  const { t, lang } = useLang();
  const L = t.landing;
  const H = L.home;
  const [step, setStep] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const steps = [[L.s1_title, L.s1_desc], [L.s2_title, L.s2_desc], [L.s3_title, L.s3_desc], [L.s4_title, L.s4_desc]];
  const num = (i: number) => (i + 1).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-GB');

  // the phone layout moves the trigger line, so follow the breakpoint rather than the width at mount
  const [narrow, setNarrow] = useState(() => window.innerWidth <= 900);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 900px)');
    const on = () => setNarrow(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  useEffect(() => {
    const items = Array.from(list.current?.children ?? []);
    // the line a step has to cross: lower on narrow windows, where the sticky phone covers the top half
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setStep(items.indexOf(e.target))),
      { rootMargin: narrow ? '-72% 0px -24% 0px' : '-50% 0px -46% 0px' },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [narrow]);

  const row = (i: number, a: string, b?: string) => (
    <div className="nh-row" style={vars({ '--i': i })} key={a}>
      <span>{a}</span>
      {b && <em>{b}</em>}
    </div>
  );
  const views = [
    <>
      <h4>{H.timeline}</h4>
      {H.records.map(([a, b], i) => row(i, a, b))}
    </>,
    <>
      <h4>{H.summary}</h4>
      {H.summaryRows.map((a, i) => row(i, a))}
      <div className="nh-fakebtn">{H.approve}</div>
    </>,
    <>
      <h4>{H.shareWhat}</h4>
      {H.included.map((a, i) => row(i, a, '✓'))}
      <div className="nh-seg">{H.durations.map((d, i) => <span key={d} className={i === 1 ? 'nh-sel' : undefined}>{d}</span>)}</div>
      <div className="nh-fakebtn">{H.makeCode}</div>
    </>,
    <>
      <h4>{L.s4_title}</h4>
      <div className="nh-code">
        <svg viewBox="0 0 21 21" fill="currentColor">
          {CODE_CELLS.map((c) => <rect key={`${c.x}-${c.y}`} x={c.x} y={c.y} width=".94" height=".94" />)}
          {[[0, 0], [14, 0], [0, 14]].map(([x, y]) => (
            <React.Fragment key={`${x}-${y}`}>
              <rect x={x + 0.5} y={y + 0.5} width="6" height="6" rx="1.4" fill="none" stroke="currentColor" />
              <rect x={x + 2} y={y + 2} width="3" height="3" rx=".7" />
            </React.Fragment>
          ))}
        </svg>
      </div>
      <p className="nh-small">{H.opensReadOnly}</p>
    </>,
  ];

  return (
    <div className="nh-story">
      <ol className="nh-steps" ref={list} style={vars({ '--p': step / 3 })}>
        {steps.map(([title, desc], i) => (
          <li key={i} className={i === step ? 'nh-on' : undefined}>
            <span className="nh-num">{num(i)}</span>
            <div>
              <h3>{title}</h3>
              <p>{desc}</p>
            </div>
          </li>
        ))}
      </ol>
      <div className="nh-phone" aria-hidden="true">
        <div className="nh-screen">
          {views.map((v, i) => <div key={i} className={`nh-view${i === step ? ' nh-on' : ''}`}>{v}</div>)}
          <span className="nh-sample">{t.landing.home.samples}</span>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------ one summary, two readers */
export const Views: React.FC = () => {
  const { t, isRtl } = useLang();
  const H = t.landing.home;
  const [who, setWho] = useState(0);
  const [turns, setTurns] = useState(0);
  const [ref, seen] = useSeen<HTMLDivElement>();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const select = (i: number) => {
    if (i === who) return;
    setWho(i);
    setTurns((n) => n + 1);
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    const to = d ? (i + (isRtl ? -d : d) + 2) % 2 : e.key === 'Home' ? 0 : e.key === 'End' ? 1 : null;
    if (to === null) return;
    e.preventDefault();
    select(to);
    tabs.current[to]?.focus();
  };
  const side = who ? [H.doctorTitle, H.doctorBody, H.doctorNext] : [H.patientTitle, H.patientBody, H.patientNext];
  const face = (back: boolean, title: string, note: string, lines: readonly string[]) => (
    <div className={`nh-face${back ? ' nh-face-back' : ''}`} aria-hidden={back !== (who === 1)}>
      <h3>{title}<small>{note}</small></h3>
      {lines.map((x, i) => <p key={x} style={vars({ '--i': i })}>{x}</p>)}
    </div>
  );
  return (
    <div ref={ref} className={`nh-views${seen}`}>
      <div className={`nh-tabs${who ? ' nh-two' : ''}`} role="tablist" aria-label={H.viewsTabs}>
        <i aria-hidden="true" />
        {[H.patient, H.doctor].map((label, i) => (
          <button
            key={label}
            ref={(el) => { tabs.current[i] = el; }}
            type="button"
            role="tab"
            id={`nh-tab-${i}`}
            aria-controls="nh-panel"
            aria-selected={who === i}
            tabIndex={who === i ? 0 : -1}
            onClick={() => select(i)}
            onKeyDown={(e) => onKey(e, i)}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="nh-duo">
        <div className={`nh-flip${who ? ' nh-turned' : ''}`}>
          <div className="nh-flip-in">
            {face(false, H.summary, H.samples, [...H.summaryRows, H.approved])}
            {face(true, H.doctorView, H.readOnly, H.sheetRows)}
          </div>
        </div>
        <div id="nh-panel" role="tabpanel" aria-labelledby={`nh-tab-${who}`} key={turns} className={turns ? 'nh-panel nh-swap' : 'nh-panel'}>
          <h3>{side[0]}</h3>
          <p>{side[1]}</p>
          <p className="nh-next">{side[2]}</p>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------ the four sharing controls, each shown working */
export const Controls: React.FC = () => {
  const { t } = useLang();
  const L = t.landing;
  const H = L.home;
  const [ref, seen] = useSeen<HTMLUListElement>();
  const demos = [
    <>
      {H.included.map((x, i) => <span key={x} className="nh-pick nh-yes" style={vars({ '--i': i })}>{x}</span>)}
      <span className="nh-pick nh-no">{H.excluded}</span>
    </>,
    <svg className="nh-ring" viewBox="0 0 110 110"><circle cx="55" cy="55" r="48" /><circle cx="55" cy="55" r="48" /></svg>,
    <div className="nh-log">
      {H.log.map(([what, when], i) => (
        <div key={when} style={vars({ '--k': i })} className={i === 2 ? 'nh-off' : undefined}><span>{what}</span><span>{when}</span></div>
      ))}
    </div>,
    <>
      <svg className="nh-eye" viewBox="0 0 130 80" fill="none" stroke="currentColor" strokeWidth="3">
        <path d="M4 40Q65-18 126 40Q65 98 4 40Z" />
        <g className="nh-iris"><circle cx="65" cy="40" r="17" /><circle cx="65" cy="40" r="6" fill="currentColor" /></g>
      </svg>
      <span>{H.readOnly}</span>
    </>,
  ];
  return (
    <ul ref={ref} className={`nh-bento${seen}`}>
      {[L.c1, L.c2, L.c3, L.c4].map((text, i) => (
        <li key={text} style={vars({ '--i': i })}>
          <div className="nh-demo" aria-hidden="true">{demos[i]}</div>
          <p>{text}</p>
        </li>
      ))}
    </ul>
  );
};

/* ------------------------------------------------ closing: the files fan out behind the next visit */
const FAN = [[-200, 34, -18], [-112, -8, -9], [0, -50, 0], [112, -8, 9], [200, 34, 18]];

export const Finale: React.FC = () => {
  const { t } = useLang();
  const H = t.landing.home;
  const [ref, seen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className={`nh-scene${seen}`} aria-hidden="true">
      {FAN.map(([x, y, r], i) => (
        <span key={i} className="nh-sheetlet" style={vars({ '--i': i, '--x': x, '--y': y, '--r': `${r}deg` })}>
          <Glyph d={PAPER_ICONS[i]} />
          <small>{H.paperNames[i]}</small>
        </span>
      ))}
      <div className="nh-cal">
        <span>{H.month}</span>
        <strong>{H.day}</strong>
        <small>{H.sampleDate}</small>
      </div>
      <em className="nh-seal">{H.ready}</em>
    </div>
  );
};
