import React, { useState } from 'react';
import { UserText } from '../translate/UserText.js';
import { useAuth } from '../../context/AuthContext.js';
import { useApiData } from '../api.js';
import { fill, formatDate, localeOf } from '../format.js';
import { AppIcon, type IconName } from '../AppIcons.js';
import { Button, Drawer, ErrorState, PageHead, Pill } from '../ui.js';
import { useA } from '../useA.js';
import { Toast, routeForRef, useToast } from './kit.js';
import { EntryForm, type Entry, type EntryKind } from './forms.js';
import { BP_TITLE, BpCard } from './BpCard.js';
import { CapabilityStrip } from './CapabilityStrip.js';
import { PriorityCards, type PriorityCard } from './PriorityCards.js';
import { openAssistantPanel } from './AssistantPanel.js';
import { REFILL_SOON_DAYS, daysUntil, isoDay, waitingSteps, type HomeFacts, type Step } from './today.js';

interface HomeData extends HomeFacts {
  upcoming: { kind: 'appointment'; id: string; date: string; time: string } | { kind: 'visit'; id: string; date: string; title: string } | null;
  activeShares: number;
}

/** The few fields of a timeline event the home page shows. */
interface TlEvent {
  ref: string;
  category: string;
  title: string;
  date: string | null;
  origin: 'record_ai' | 'patient' | 'clinician' | 'upload';
  confirmedByPatient: boolean;
  certainty: 'clear' | 'check' | 'conflict' | 'undated';
  source: { documentId: string } | null;
}

const MEDS_SHOWN = 3;
const RESULTS_SHOWN = 3;

type Editing = { kind: 'medication' | 'visit'; initial?: Entry };

const Skeleton: React.FC<{ lines?: number }> = ({ lines = 3 }) => {
  const A = useA();
  return (
    <div className="hp-td-skel" role="status" aria-live="polite" aria-label={A.common.states.loading}>
      {Array.from({ length: lines }, (_, k) => (
        <i key={k} />
      ))}
    </div>
  );
};

/** A calendar leaf: the month over a large day. The date is always written in words beside it too. */
const Leaf: React.FC<{ iso: string }> = ({ iso }) => {
  const A = useA();
  const day = new Date(`${iso}T00:00:00`);
  const part = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(localeOf(A.lang), o).format(day);
  return (
    <span className="td-leaf" aria-hidden="true">
      <span className="td-leaf-m">{part({ month: 'short' })}</span>
      <span className="td-leaf-d">{part({ day: 'numeric' })}</span>
    </span>
  );
};

const Section: React.FC<{ id: string; i: number; title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ id, i, title, action, children }) => (
  <section className="hp-td-block" aria-labelledby={id} style={{ '--i': i } as React.CSSProperties}>
    <div className="hp-section-h">
      <h2 id={id} className="hp-h2">
        {title}
      </h2>
      {action}
    </div>
    {children}
  </section>
);

const Empty: React.FC<{ title: string; body: string; action?: React.ReactNode }> = ({ title, body, action }) => (
  <div className="td-empty">
    <p className="hp-td-lead">{title}</p>
    <p className="na-muted">{body}</p>
    {action && <div className="hp-td-actions">{action}</div>}
  </div>
);

/**
 * Home. One thing to do next, the four common tasks, then the next visit, current medicines, test results and the visit
 * summary. Everything shown comes from the patient's own record; Marjea books nothing, orders no refill and sends no
 * message, so every action says what it really does.
 */
export const PatientToday: React.FC<{ navigate: (r: string) => void }> = ({ navigate }) => {
  const A = useA();
  const H = A.health.home;
  const T = A.health.tl;
  const { user } = useAuth();
  const home = useApiData<HomeData>('/api/record/home');
  const meds = useApiData<Entry[]>('/api/record/entries?kind=medication&status=active');
  const visits = useApiData<Entry[]>('/api/record/entries?kind=visit');
  const events = useApiData<{ events: TlEvent[] }>(`/api/record/events?lang=${A.lang}`);
  const [editing, setEditing] = useState<Editing | null>(null);
  const { toast, show, hide } = useToast();

  const name = user ? (A.lang === 'ar' ? user.fullNameAr : user.fullNameEn) : '';
  const first = name.trim().split(/\s+/)[0] ?? '';
  const today = new Date();
  const todayLine = new Intl.DateTimeFormat(localeOf(A.lang), { weekday: 'long', day: 'numeric', month: 'long' }).format(today);

  const when = (days: number) => (days <= 0 ? H.today : days === 1 ? H.tomorrow : fill(H.inDays, { n: days }));
  const upcoming = home.state.status === 'ready' ? home.state.data.upcoming : null;
  const visit = upcoming?.kind === 'visit' && visits.state.status === 'ready' ? visits.state.data.find((v) => v.id === upcoming.id) : undefined;

  const saved = (kind: EntryKind) => {
    setEditing(null);
    show({ text: A.health.common.saved });
    home.reload();
    events.reload();
    if (kind === 'medication') meds.reload();
    if (kind === 'visit') visits.reload();
  };

  const changeVisit = visit && (
    <Button variant="quiet" onClick={() => setEditing({ kind: 'visit', initial: visit })}>
      {H.changeDate}
    </Button>
  );

  // ------------------------------------------------------------ the next step
  const describe = (s: Step<Entry>): { icon: IconName; title: React.ReactNode; body: string; cta: string; run: () => void; leaf?: string } => {
    switch (s.kind) {
      case 'refill':
        return {
          icon: 'pill',
          title: <UserText text={s.med.title} />,
          body: s.days < 0 ? fill(H.refillPassed, { date: formatDate(A.lang, s.med.refillDate) }) : fill(H.refillDue, { when: when(s.days) }),
          cta: H.updateRefill,
          run: () => setEditing({ kind: 'medication', initial: s.med }),
        };
      case 'prepare':
        return {
          icon: 'summary',
          title: H.prepareTitle,
          body: fill(H.prepareBody, { when: when(daysUntil(s.date, today)), date: formatDate(A.lang, s.date) }),
          cta: H.prepareCta,
          run: () => navigate('patient/timeline?select=1'),
          leaf: s.date,
        };
      case 'draft':
        return { icon: 'summary', title: H.draftTitle, body: H.draftBody, cta: H.draftCta, run: () => navigate(`patient/visits/prep/${s.id}`) };
      case 'review':
        return { icon: 'documents', title: H.reviewTitle, body: fill(H.reviewBody, { n: s.n }), cta: H.reviewCta, run: () => navigate('patient/documents') };
      case 'start':
        return { icon: 'documents', title: H.startTitle, body: H.startBody, cta: H.addDocument, run: () => navigate('patient/documents?new=1') };
    }
  };

  const nextStep = () => {
    if (home.state.status === 'error') return <ErrorState error={home.state.error} onRetry={home.reload} />;
    if (meds.state.status === 'error') return <ErrorState error={meds.state.error} onRetry={meds.reload} />;
    if (home.state.status === 'loading' || meds.state.status === 'loading') return <Skeleton lines={2} />;
    const [step, ...rest] = waitingSteps(home.state.data, meds.state.data, today);
    const s = step && describe(step);
    return (
      <>
        <div className="td-next-row">
          {s?.leaf ? (
            <Leaf iso={s.leaf} />
          ) : (
            <span className="td-mark" aria-hidden="true">
              <AppIcon name={s ? s.icon : 'check'} size={28} />
            </span>
          )}
          <div className="td-next-text">
            <h2 className="td-next-title">
              {s ? s.title : H.calmTitle}
            </h2>
            <p>{s ? s.body : H.calmBody}</p>
          </div>
          {s && (
            <div className="td-next-actions">
              <Button variant="primary" onClick={s.run}>
                {s.cta}
              </Button>
              {step.kind === 'prepare' && changeVisit}
              {step.kind === 'start' && (
                <Button variant="quiet" onClick={() => setEditing({ kind: 'medication' })}>
                  {H.addMedicine}
                </Button>
              )}
            </div>
          )}
        </div>
        {rest.length > 0 && (
          <div className="td-also">
            <h3>{H.also}</h3>
            <ul className="td-list">
              {rest.map((r) => {
                const x = describe(r);
                return (
                  <li key={r.kind === 'refill' ? r.med.id : r.kind}>
                    <button type="button" className="td-line" onClick={x.run}>
                      <AppIcon name={x.icon} size={20} />
                      <span className="td-line-text">
                        <strong>{x.title}</strong>
                        <span>{x.body}</span>
                      </span>
                      <span className="td-line-go">{x.cta}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </>
    );
  };

  // ------------------------------------------------------------ the four common tasks
  const tasks: Array<{ icon: IconName; label: string; run: () => void }> = [
    { icon: 'calendar', label: H.addVisit, run: () => setEditing({ kind: 'visit' }) },
    { icon: 'message', label: H.recordSymptom, run: () => navigate('patient/symptoms?new=1') },
    { icon: 'upload', label: H.addDocument, run: () => navigate('patient/documents?new=1') },
    { icon: 'link', label: H.share, run: () => navigate('patient/sharing') },
  ];

  // ------------------------------------------------------------ next visit
  const nextVisit = () => {
    if (home.state.status === 'loading') return <Skeleton lines={2} />;
    if (home.state.status === 'error') return <ErrorState error={home.state.error} onRetry={home.reload} />;
    if (!upcoming) {
      return (
        <Empty
          title={H.noVisitTitle}
          body={H.noVisitBody}
          action={
            <Button icon="plus" onClick={() => setEditing({ kind: 'visit' })}>
              {H.addVisit}
            </Button>
          }
        />
      );
    }
    return (
      <>
        <div className="td-visit">
          <Leaf iso={upcoming.date} />
          <div>
            <p className="hp-td-lead">{upcoming.kind === 'appointment' ? fill(H.appointment, { time: upcoming.time }) : <UserText text={upcoming.title} />}</p>
            {visit?.providerName && (
              <p className="na-muted">
                <UserText text={visit.providerName} />
              </p>
            )}
            <p className="td-when">
              <strong>{when(daysUntil(upcoming.date, today))}</strong>
              <span>{formatDate(A.lang, upcoming.date)}</span>
            </p>
          </div>
        </div>
        {changeVisit && <div className="hp-td-actions">{changeVisit}</div>}
      </>
    );
  };

  // ------------------------------------------------------------ medicines
  const medicines = () => {
    if (meds.state.status === 'loading') return <Skeleton />;
    if (meds.state.status === 'error') return <ErrorState error={meds.state.error} onRetry={meds.reload} />;
    const list = meds.state.data;
    if (!list.length) {
      return (
        <Empty
          title={H.noMedsTitle}
          body={H.noMedsBody}
          action={
            <Button icon="plus" onClick={() => setEditing({ kind: 'medication' })}>
              {H.addMedicine}
            </Button>
          }
        />
      );
    }
    // soonest refill first, so a medicine that is due is never hidden under "all medicines"
    const sorted = [...list].sort((a, b) => (a.refillDate ?? '9999').localeCompare(b.refillDate ?? '9999'));
    return (
      <>
        <ul className="td-list">
          {sorted.slice(0, MEDS_SHOWN).map((m) => (
            <MedRow key={m.id} med={m} today={today} when={when} onOpen={() => setEditing({ kind: 'medication', initial: m })} />
          ))}
        </ul>
        <div className="hp-td-actions">
          <Button variant="quiet" icon="plus" onClick={() => setEditing({ kind: 'medication' })}>
            {H.addMedicine}
          </Button>
          <Button variant="quiet" onClick={() => navigate('patient/profile?tab=medication')}>
            {fill(H.allMedicines, { n: list.length })}
          </Button>
        </div>
      </>
    );
  };

  // ------------------------------------------------------------ test results
  const results = () => {
    if (events.state.status === 'loading') return <Skeleton />;
    if (events.state.status === 'error') return <ErrorState error={events.state.error} onRetry={events.reload} />;
    const now = isoDay(today);
    // blood pressure has its own chart below, so its readings are not listed twice
    const list = events.state.data.events.filter((e) => e.category === 'test' && !BP_TITLE.test(e.title) && (!e.date || e.date <= now)).slice(0, RESULTS_SHOWN);
    if (!list.length) {
      return (
        <Empty
          title={H.noResultsTitle}
          body={H.noResultsBody}
          action={
            <Button icon="upload" onClick={() => navigate('patient/documents?new=1')}>
              {H.addDocument}
            </Button>
          }
        />
      );
    }
    return (
      <ul className="td-list">
        {list.map((e) => {
          const unconfirmed = e.origin === 'record_ai' && !e.confirmedByPatient;
          const flag = e.certainty === 'check' || e.certainty === 'conflict' ? e.certainty : null;
          return (
            <li key={e.ref}>
              <button type="button" className="td-line" data-unconfirmed={unconfirmed || undefined} onClick={() => navigate(routeForRef(e.ref, e.source?.documentId))}>
                <AppIcon name="flask" size={20} />
                <span className="td-line-text">
                  <strong>
                    <UserText text={e.title} />
                  </strong>
                  <span>{[formatDate(A.lang, e.date), T.origin[e.origin]].filter(Boolean).join(' · ')}</span>
                  {flag && <Pill tone={flag === 'conflict' ? 'danger' : 'warn'}>{T.certainty[flag]}</Pill>}
                </span>
                <AppIcon name="chevron" size={16} className="hp-row-go" />
              </button>
            </li>
          );
        })}
      </ul>
    );
  };

  // ------------------------------------------------------------ visit summary and sharing
  const summary = () => {
    if (home.state.status === 'loading') return <Skeleton lines={2} />;
    if (home.state.status === 'error') return <ErrorState error={home.state.error} onRetry={home.reload} />;
    const { latestPrep: p, activeShares } = home.state.data;
    return (
      <>
        {p ? (
          <p className="td-when">
            <Pill tone={p.status === 'draft' ? 'warn' : 'ok'}>{p.status === 'draft' ? H.prepDraftTag : H.prepApprovedTag}</Pill>
            <span>{p.visitDate ? fill(H.prepForDate, { date: formatDate(A.lang, p.visitDate) }) : H.prepNoDate}</span>
          </p>
        ) : (
          <p className="na-muted">{H.prepNone}</p>
        )}
        <div className="hp-td-actions">
          <Button onClick={() => navigate(p ? `patient/visits/prep/${p.id}` : 'patient/timeline?select=1')}>{p ? H.prepOpen : H.prepareCta}</Button>
          {activeShares > 0 && (
            <Button variant="quiet" icon="link" onClick={() => navigate('patient/sharing')}>
              {fill(H.activeShares, { n: activeShares })}
            </Button>
          )}
        </div>
      </>
    );
  };

  // ------------------------------------------------------------ priority cards: only what the record already says
  const cards: PriorityCard[] = [];
  if (upcoming) {
    const p = home.state.status === 'ready' ? home.state.data.latestPrep : null;
    cards.push({
      key: 'visit',
      icon: 'calendar',
      headline: [formatDate(A.lang, upcoming.date), upcoming.kind === 'appointment' ? upcoming.time : ''].filter(Boolean).join(' · '),
      detail: visit?.providerName ? <UserText text={visit.providerName} /> : upcoming.kind === 'visit' ? <UserText text={upcoming.title} /> : undefined,
      chip: p ? (p.status === 'draft' ? H.prepDraftTag : H.prepApprovedTag) : undefined,
      onOpen: () => navigate(p ? `patient/visits/prep/${p.id}` : 'patient/visits'),
    });
  }
  const flagged = events.state.status === 'ready' ? events.state.data.events.find((e) => e.category === 'test' && (e.certainty === 'check' || e.certainty === 'conflict')) : undefined;
  if (flagged) {
    cards.push({
      key: 'result',
      icon: 'flask',
      headline: <UserText text={flagged.title} />,
      detail: formatDate(A.lang, flagged.date),
      chip: T.certainty[flagged.certainty as 'check' | 'conflict'],
      onOpen: () => navigate(routeForRef(flagged.ref, flagged.source?.documentId)),
    });
  }
  const running = meds.state.status === 'ready' ? [...meds.state.data].filter((m) => m.refillDate && daysUntil(m.refillDate, today) <= REFILL_SOON_DAYS).sort((a, b) => (a.refillDate ?? '').localeCompare(b.refillDate ?? ''))[0] : undefined;
  if (running?.refillDate) {
    const d = daysUntil(running.refillDate, today);
    cards.push({
      key: 'refill',
      icon: 'pill',
      headline: <UserText text={running.title} />,
      detail: d < 0 ? H.refillPassedTag : fill(H.refillTag, { when: when(d) }),
      onOpen: () => setEditing({ kind: 'medication', initial: running }),
    });
  }

  return (
    <div className="td">
      <PageHead title={fill(H.greeting, { name: first })} subtitle={todayLine} />
      <PriorityCards cards={cards} />

      <section className="td-next">
        {nextStep()}
      </section>

      <ul className="td-tasks" aria-label={H.quick}>
        {tasks.map((t) => (
          <li key={t.label}>
            <button type="button" className="td-task" onClick={t.run}>
              <AppIcon name={t.icon} size={22} />
              <span>{t.label}</span>
            </button>
          </li>
        ))}
      </ul>

      <div className="td-grid">
        {/* paired by size, so each row of two lines up: the two short cards, then the two lists */}
        <Section id="td-visit" i={0} title={H.visitTitle}>
          {nextVisit()}
        </Section>
        <Section id="td-prep" i={1} title={H.prepTitle}>
          {summary()}
        </Section>
        <Section id="td-meds" i={2} title={H.medsTitle}>
          {medicines()}
        </Section>
        <Section
          id="td-results"
          i={3}
          title={H.resultsTitle}
          action={
            <Button small variant="quiet" onClick={() => navigate('patient/timeline')}>
              {H.timeline}
            </Button>
          }
        >
          {results()}
        </Section>
        <BpCard navigate={navigate} />
      </div>

      <CapabilityStrip onAsk={openAssistantPanel} />

      {editing && (
        <Drawer title={editing.initial ? H.edit[editing.kind] : editing.kind === 'visit' ? H.addVisit : H.addMedicine} onClose={() => setEditing(null)}>
          <EntryForm kind={editing.kind} initial={editing.initial} onSaved={() => saved(editing.kind)} onCancel={() => setEditing(null)} />
        </Drawer>
      )}
      <Toast toast={toast} onClose={hide} />
    </div>
  );
};

const MedRow: React.FC<{ med: Entry; today: Date; when: (days: number) => string; onOpen: () => void }> = ({ med, today, when, onOpen }) => {
  const A = useA();
  const H = A.health.home;
  const days = med.refillDate ? daysUntil(med.refillDate, today) : null;
  return (
    <li>
      <button type="button" className="td-line" onClick={onOpen}>
        <AppIcon name="pill" size={20} />
        <span className="td-line-text">
          <strong>
            <UserText text={med.title} />
          </strong>
          {(med.dose || med.frequency) && (
            <span>
              {med.dose && <UserText text={med.dose} />}
              {med.dose && med.frequency && ' · '}
              {med.frequency && <UserText text={med.frequency} />}
            </span>
          )}
          {days !== null &&
            (days <= REFILL_SOON_DAYS ? (
              <Pill tone="warn">{days < 0 ? H.refillPassedTag : fill(H.refillTag, { when: when(days) })}</Pill>
            ) : (
              <span>{fill(H.refillOn, { date: formatDate(A.lang, med.refillDate) })}</span>
            ))}
          {med.reviewStatus === 'needs_review' && <Pill tone="warn">{A.health.common.reviewNeeds}</Pill>}
        </span>
        <span className="td-line-go">{A.health.common.edit}</span>
      </button>
    </li>
  );
};
