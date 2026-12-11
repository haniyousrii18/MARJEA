import React, { useState } from 'react';
import { useApiData } from '../api.js';
import { fill, formatDate, localeOf } from '../format.js';
import { AppIcon, type IconName } from '../AppIcons.js';
import { Button, Dialog } from '../ui.js';
import { useA } from '../useA.js';
import type { PortalSummary } from '../pages/patient.js';

/** One number with a label, as a tile. `tone` only picks the icon colour; it says nothing about the value. */
export const StatTile: React.FC<{ icon: IconName; tone: 'violet' | 'rose' | 'amber' | 'green'; label: string; value: React.ReactNode; onClick?: () => void }> = ({ icon, tone, label, value, onClick }) => {
  const body = (
    <>
      <span className="tm-dot" data-tone={tone} aria-hidden="true">
        <AppIcon name={icon} size={20} />
      </span>
      <small>{label}</small>
      <b>{value}</b>
    </>
  );
  return onClick ? (
    <button type="button" className="tm-stat" onClick={onClick}>
      {body}
    </button>
  ) : (
    <div className="tm-stat">{body}</div>
  );
};

/** One appointment or visit on the calendar. `requirements` (tests or scans needed first) is filled in when the assistant records them. */
export interface CalEvent {
  id: string;
  date: string;
  kind: 'visit' | 'appointment';
  title: string;
  place: string | null;
  time: string | null;
  notes: string | null;
  requirements?: string[];
}

/**
 * The month as a calendar. A day with an appointment or visit is filled and opens its details; other days are plain.
 * Read-only: Marjea books nothing. Preparing for the visit is handed to the assistant.
 */
export const MonthCard: React.FC<{ events: CalEvent[]; navigate: (r: string) => void }> = ({ events, navigate }) => {
  const A = useA();
  const H = A.health.home;
  const K = H.cal;
  const loc = localeOf(A.lang);
  const now = new Date();
  const [shift, setShift] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const base = new Date(now.getFullYear(), now.getMonth() + shift, 1);
  const year = base.getFullYear();
  const month = base.getMonth();
  const days = new Date(year, month + 1, 0).getDate();
  const weekStart = A.lang === 'ar' ? 6 : 0; // Saturday for Arabic, Sunday for English
  const lead = (base.getDay() - weekStart + 7) % 7;
  const names = Array.from({ length: 7 }, (_, i) => new Intl.DateTimeFormat(loc, { weekday: 'narrow' }).format(new Date(2024, 0, 7 + ((weekStart + i) % 7))));
  const num = new Intl.NumberFormat(loc);
  const iso = (d: number) => `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const byDay = new Map<string, CalEvent[]>();
  for (const e of events) byDay.set(e.date, [...(byDay.get(e.date) ?? []), e]);
  const isToday = (d: number) => now.getFullYear() === year && now.getMonth() === month && now.getDate() === d;
  const none = A.common.states.notRecorded;
  const chosen = picked ? (byDay.get(picked) ?? []) : [];
  return (
    <section className="tm-card tm-cal" aria-label={H.calendarTitle}>
      <header>
        <h3>{H.calendarTitle}</h3>
        <span className="tm-cal-nav">
          <button type="button" onClick={() => setShift((n) => n - 1)} aria-label={K.prev}>
            <AppIcon name="chevron" size={16} className="tm-cal-prev" />
          </button>
          <span>{new Intl.DateTimeFormat(loc, { month: 'long', year: 'numeric' }).format(base)}</span>
          <button type="button" onClick={() => setShift((n) => n + 1)} aria-label={K.next}>
            <AppIcon name="chevron" size={16} className="tm-cal-next" />
          </button>
        </span>
      </header>
      <div className="tm-cal-grid" role="grid">
        {names.map((n, i) => (
          <span key={`n${i}`} className="tm-cal-wd" aria-hidden="true">
            {n}
          </span>
        ))}
        {Array.from({ length: lead }, (_, i) => (
          <i key={`b${i}`} aria-hidden="true" />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const d = i + 1;
          const has = byDay.has(iso(d));
          return has ? (
            <button key={d} type="button" role="gridcell" className="tm-cal-day" data-visit data-today={isToday(d) || undefined} aria-label={`${K.hasEvents}: ${formatDate(A.lang, iso(d))}`} onClick={() => setPicked(iso(d))}>
              {num.format(d)}
            </button>
          ) : (
            <i key={d} role="gridcell" data-today={isToday(d) || undefined} aria-current={isToday(d) ? 'date' : undefined}>
              {num.format(d)}
            </i>
          );
        })}
      </div>
      {picked && (
        <Dialog title={fill(K.onDay, { date: formatDate(A.lang, picked) })} onClose={() => setPicked(null)}>
          <div className="tm-ev-list">
            {chosen.map((e) => (
              <article key={e.id} className="tm-ev">
                <h4 dir="auto">{e.title}</h4>
                <dl>
                  <div>
                    <dt>{K.type}</dt>
                    <dd>{e.kind === 'visit' ? K.kindVisit : K.kindAppointment}</dd>
                  </div>
                  <div>
                    <dt>{K.place}</dt>
                    <dd>{e.place ?? none}</dd>
                  </div>
                  <div>
                    <dt>{K.time}</dt>
                    <dd>
                      {formatDate(A.lang, e.date)}
                      {e.time ? <> · <bdi className="na-ltr">{e.time}</bdi></> : <span className="na-muted"> · {none}</span>}
                    </dd>
                  </div>
                  {e.notes && (
                    <div>
                      <dt>{K.notes}</dt>
                      <dd dir="auto">{e.notes}</dd>
                    </div>
                  )}
                </dl>
                <div className="tm-ev-req">
                  <h5>{K.required}</h5>
                  {e.requirements?.length ? (
                    <ul>
                      {e.requirements.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="na-muted">
                      {K.requiredNone} {K.requiredHint}
                    </p>
                  )}
                </div>
                <Button icon="message" onClick={() => navigate('patient/assistant')}>
                  {K.prepare}
                </Button>
              </article>
            ))}
          </div>
        </Dialog>
      )}
    </section>
  );
};

interface AccountContact {
  patient?: { phone: string | null; emergency_contact_name: string | null; emergency_contact_phone: string | null } | null;
}

/** The account holder's own profile, in brief: name, age, blood type, phone, emergency contact. Fields the API does not hold read "not recorded". */
export const ProfileCard: React.FC<{ navigate: (r: string) => void }> = ({ navigate }) => {
  const A = useA();
  const C = A.health.profile.card;
  const summary = useApiData<PortalSummary>('/api/portal/summary');
  const account = useApiData<AccountContact>('/api/account');
  const none = A.common.states.notRecorded;
  const p = summary.state.status === 'ready' ? summary.state.data.profile : null;
  const c = account.state.status === 'ready' ? account.state.data.patient : null;
  const name = p ? ((A.lang === 'ar' ? p.full_name_ar || p.full_name_en : p.full_name_en || p.full_name_ar) ?? '') : '';
  const age = p?.date_of_birth ? Math.max(0, Math.floor((Date.now() - new Date(p.date_of_birth).getTime()) / 31557600000)) : null;
  const rows: Array<{ key: string; icon: IconName; label: string; value: React.ReactNode }> = [
    { key: 'blood', icon: 'pulse', label: C.blood, value: p?.blood_type ? <bdi className="na-ltr">{p.blood_type}</bdi> : none },
    { key: 'phone', icon: 'message', label: C.phones, value: c?.phone ? <bdi className="na-ltr">{c.phone}</bdi> : none },
    { key: 'emergency', icon: 'alert', label: C.emergency, value: c?.emergency_contact_name ? c.emergency_contact_name : none },
  ];
  return (
    <section className="tm-card tm-profile" aria-label={A.health.home.profileTitle}>
      <header>
        <h3>{A.health.home.profileTitle}</h3>
      </header>
      {summary.state.status === 'loading' ? (
        <div className="hp-td-skel" role="status" aria-live="polite" aria-label={A.common.states.loading}>
          <i />
          <i />
          <i />
        </div>
      ) : (
        <>
          <div className="tm-profile-id">
            <span className="tm-av" aria-hidden="true">
              {name.trim().charAt(0)}
            </span>
            <div>
              <strong dir="auto">{name}</strong>
              <span>{[age !== null ? fill(C.age, { n: age }) : '', p?.date_of_birth ? formatDate(A.lang, p.date_of_birth) : ''].filter(Boolean).join(' · ')}</span>
            </div>
          </div>
          <dl className="tm-profile-rows">
            {rows.map((r) => (
              <div key={r.key} data-empty={r.value === none || undefined}>
                <dt>
                  <AppIcon name={r.icon} size={15} />
                  {r.label}
                </dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
          <Button variant="quiet" onClick={() => navigate('patient/profile')}>
            {A.health.home.openProfile}
          </Button>
        </>
      )}
    </section>
  );
};
