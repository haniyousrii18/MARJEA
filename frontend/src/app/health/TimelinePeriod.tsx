import { Select } from '../Select.js';
import React, { useMemo, useState } from 'react';
import { AppIcon } from '../AppIcons.js';
import { localeOf } from '../format.js';
import { Button } from '../ui.js';
import { useA } from '../useA.js';

/**
 * The timeline's period picker: pick a whole year, a whole month, or a run of days, then open the list for that range.
 * It owns no data: it takes the dates that carry events (for the dots) and hands back a from/to pair.
 */
type Mode = 'year' | 'month' | 'day';

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;
const daysIn = (y: number, m: number) => new Date(y, m + 1, 0).getDate();
const iso = (d: Date) => ymd(d.getFullYear(), d.getMonth(), d.getDate());
const shift = (s: string, n: number) => {
  const d = new Date(`${s}T00:00:00`);
  d.setDate(d.getDate() + n);
  return iso(d);
};
const box = (s: string) => s.split('-').reverse().join('/');

export const today = () => iso(new Date());
/** The first of the month two months back, through today: what "last 3 months" means here. */
export const lastThreeMonths = () => {
  const n = new Date();
  return { from: iso(new Date(n.getFullYear(), n.getMonth() - 2, 1)), to: iso(n) };
};

const Nav: React.FC<{ onPrev: () => void; onNext: () => void; prev: string; next: string; children?: React.ReactNode }> = ({ onPrev, onNext, prev, next, children }) => (
  <div className="hp-tp-nav">
    <button type="button" className="hp-tp-step hp-tp-prev" onClick={onPrev} aria-label={prev}>
      <AppIcon name="chevron" size={16} />
    </button>
    {children}
    <button type="button" className="hp-tp-step hp-tp-next" onClick={onNext} aria-label={next}>
      <AppIcon name="chevron" size={16} />
    </button>
  </div>
);

export const TimelinePeriod: React.FC<{ dates: string[]; from?: string; to?: string; onApply: (from: string, to: string) => void }> = ({ dates, from: f0, to: t0, onApply }) => {
  const A = useA();
  const P = A.health.tl.period;
  const loc = `${localeOf(A.lang)}-u-nu-latn`;
  const nowD = new Date();
  const seed = t0 ? new Date(`${t0}T00:00:00`) : nowD;
  const monthRange = [ymd(seed.getFullYear(), seed.getMonth(), 1), ymd(seed.getFullYear(), seed.getMonth(), daysIn(seed.getFullYear(), seed.getMonth()))];
  // Opens on "by month" with the month on show; a range picked earlier is kept (and shown by day unless it is a whole month).
  const [mode, setMode] = useState<Mode>(f0 && t0 && !(f0 === monthRange[0] && t0 === monthRange[1]) ? 'day' : 'month');
  const [from, setFrom] = useState(f0 && t0 ? f0 : monthRange[0]);
  const [to, setTo] = useState(f0 && t0 ? t0 : monthRange[1]);
  const [anchor, setAnchor] = useState<string | null>(null);
  const [year, setYear] = useState(seed.getFullYear());
  const [month, setMonth] = useState(seed.getMonth());

  const have = useMemo(() => new Set(dates), [dates]);
  const haveMonth = useMemo(() => new Set(dates.map((d) => d.slice(0, 7))), [dates]);
  const monthName = useMemo(() => new Intl.DateTimeFormat(loc, { month: 'long' }), [loc]);
  const longDate = useMemo(() => new Intl.DateTimeFormat(loc, { dateStyle: 'long' }), [loc]);
  // Arabic weeks open on Saturday; the English page opens on Sunday.
  const weekStart = A.lang === 'ar' ? 6 : 0;
  const weekdays = useMemo(() => {
    const f = new Intl.DateTimeFormat(loc, { weekday: 'long' });
    return Array.from({ length: 7 }, (_, i) => f.format(new Date(2023, 0, 1 + ((weekStart + i) % 7))));
  }, [loc, weekStart]);

  const setRange = (a: string, b: string) => {
    setFrom(a);
    setTo(b);
    setAnchor(null);
  };
  const wholeYear = (y: number) => setRange(ymd(y, 0, 1), ymd(y, 11, 31));
  const wholeMonth = (y: number, m: number) => setRange(ymd(y, m, 1), ymd(y, m, daysIn(y, m)));

  const changeMode = (m: Mode) => {
    setMode(m);
    if (m === 'year') wholeYear(year);
    if (m === 'month') wholeMonth(year, month);
  };
  const stepYear = (d: number) => {
    setYear(year + d);
    if (mode === 'year') wholeYear(year + d);
    if (mode === 'month') wholeMonth(year + d, month);
  };
  const pickMonth = (m: number) => {
    setMonth(m);
    if (mode === 'month') wholeMonth(year, m);
  };
  const stepMonth = (d: number) => {
    const dt = new Date(year, month + d, 1);
    setYear(dt.getFullYear());
    setMonth(dt.getMonth());
  };
  const pickDay = (s: string) => {
    if (!anchor) {
      setRange(s, s);
      setAnchor(s);
    } else {
      setRange(...((anchor <= s ? [anchor, s] : [s, anchor]) as [string, string]));
    }
  };

  const now = today();
  const m3 = lastThreeMonths();
  const quick = [
    { k: 'today', label: P.quick.today, from: now, to: now },
    { k: 'd7', label: P.quick.d7, from: shift(now, -6), to: now },
    { k: 'm3', label: A.health.tl.filters.quick.m3, from: m3.from, to: now },
    { k: 'thisYear', label: P.quick.thisYear, from: `${now.slice(0, 4)}-01-01`, to: now },
  ];
  const applyQuick = (a: string, b: string) => {
    setMode('day');
    setRange(a, b);
    const e = new Date(`${b}T00:00:00`);
    setYear(e.getFullYear());
    setMonth(e.getMonth());
  };

  const blanks = (new Date(year, month, 1).getDay() - weekStart + 7) % 7;
  const cells = Array.from({ length: daysIn(year, month) }, (_, i) => i + 1);

  return (
    <section className="hp-tp" aria-labelledby="hp-tp-title">
      <div className="hp-tp-head">
        <h2 id="hp-tp-title" className="hp-tp-title">
          {P.pick}
        </h2>
        <div className="hp-tp-seg" role="tablist" aria-label={P.pick} style={{ '--k': ['year', 'month', 'day'].indexOf(mode) } as React.CSSProperties}>
          <span className="hp-tp-ind" aria-hidden="true" />
          {(['year', 'month', 'day'] as const).map((m) => (
            <button key={m} type="button" role="tab" aria-selected={mode === m} className="hp-tp-tab" onClick={() => changeMode(m)}>
              {P.by[m]}
            </button>
          ))}
        </div>
        <div className="hp-tp-quick">
          <Select
            aria-label={P.quickLabel}
            placeholder={P.quickLabel}
            value={quick.find((q) => from === q.from && to === q.to)?.k ?? ''}
            onChange={(e) => {
              const q = quick.find((x) => x.k === e.target.value);
              if (q) applyQuick(q.from, q.to);
            }}
          >
            {quick.map((q) => (
              <option key={q.k} value={q.k}>
                {q.label}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="hp-tp-year">
        <Nav onPrev={() => stepYear(-1)} onNext={() => stepYear(1)} prev={P.prevYear} next={P.nextYear}>
          <strong key={year} className="hp-tp-yearnum">{year}</strong>
        </Nav>
      </div>

      {mode !== 'year' && (
        <div className="hp-tp-months" role="group" aria-label={String(year)} key={`m${year}`}>
          {Array.from({ length: 12 }, (_, m) => (
            <button
              key={m}
              style={{ '--d': m } as React.CSSProperties}
              type="button"
              className="hp-tp-month"
              aria-pressed={month === m}
              data-dot={haveMonth.has(`${year}-${pad(m + 1)}`) || undefined}
              onClick={() => pickMonth(m)}
            >
              {monthName.format(new Date(year, m, 1))}
            </button>
          ))}
        </div>
      )}

      {mode === 'day' && (
        <div className="hp-tp-cal" key={`c${year}-${month}`}>
          <div className="hp-tp-calhead">
            <strong>{`${monthName.format(new Date(year, month, 1))} ${year}`}</strong>
            <Nav onPrev={() => stepMonth(-1)} onNext={() => stepMonth(1)} prev={P.prevMonth} next={P.nextMonth} />
          </div>
          <div className="hp-tp-grid">
            {weekdays.map((w) => (
              <span key={w} className="hp-tp-wd">
                {w}
              </span>
            ))}
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`b${i}`} aria-hidden="true" />
            ))}
            {cells.map((d) => {
              const s = ymd(year, month, d);
              const end = s === from || s === to;
              return (
                <button
                  key={s}
                  type="button"
                  className="hp-tp-day"
                  aria-pressed={end}
                  aria-label={longDate.format(new Date(year, month, d))}
                  data-in={(s >= from && s <= to) || undefined}
                  data-end={end || undefined}
                  data-dot={have.has(s) || undefined}
                  onClick={() => pickDay(s)}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="hp-tp-foot">
        <div className="hp-tp-range">
          <div className="hp-tp-box">
            <span>{A.common.filters.from}</span>
            <bdi className="na-ltr">{box(from)}</bdi>
          </div>
          <span className="hp-tp-arrow" aria-hidden="true">
            <AppIcon name="chevron" size={16} />
          </span>
          <div className="hp-tp-box">
            <span>{A.common.filters.to}</span>
            <bdi className="na-ltr">{box(to)}</bdi>
          </div>
        </div>
        <Button variant="primary" onClick={() => onApply(from, to)}>
          {P.show}
        </Button>
      </div>
    </section>
  );
};
