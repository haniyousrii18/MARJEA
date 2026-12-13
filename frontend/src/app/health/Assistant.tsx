import React, { useCallback, useEffect, useRef, useState } from 'react';
import { UserText } from '../translate/UserText.js';
import { useApiData, useRequest } from '../api.js';
import { fill, formatDate, todayIso, addDays } from '../format.js';
import { AppIcon } from '../AppIcons.js';
import { Button, Drawer, Field, Notice, PageHead, Pill } from '../ui.js';
import { useA } from '../useA.js';
import { SymptomForm, SYMPTOM_FREQ, type SymptomValue } from './forms.js';
import { SearchCombobox } from '../search/SearchCombobox.js';
import { WovenField } from '../../components/WovenField.js';
import { MicButton, OriginPill, SeverityPicker, SpeakButton, Toast, UrgentNotice, routeForRef, useOnline, useSafetyCheck, useSpeech, useToast, type Origin } from './kit.js';
import { DatePicker } from '../DatePicker.js';

interface LibraryCitation {
  ref: string;
  slug: string;
  title: string;
  publisher: string;
  url: string;
}
interface Citation {
  ref: string;
  type: string;
  title: string;
  date: string | null;
  origin: Origin;
  documentId?: string;
}
type Reply =
  | { kind: 'urgent'; message: string }
  | { kind: 'refused'; message: string }
  | { kind: 'reply'; intent: string; message: string; citations: Citation[]; libraryCitations?: LibraryCitation[]; nextQuestion: string | null; symptomDraft: Record<string, any> | null; navigateTo: string | null };

interface Msg {
  id: number;
  role: 'user' | 'assistant';
  content: string;
  reply?: Reply;
}
interface Status {
  configured: boolean;
  provider: string | null;
}

const NAV_ROUTE: Record<string, string> = {
  home: 'patient/home',
  profile: 'patient/profile',
  timeline: 'patient/timeline',
  documents: 'patient/documents',
  visits: 'patient/visits',
  prepare: 'patient/visits?new=1',
  sharing: 'patient/sharing',
  settings: 'patient/settings',
};

/** A symptom the assistant drafted. Nothing is saved: the person opens the same form used everywhere and saves it there. */
const DraftCard: React.FC<{ draft: Record<string, any>; onReview: () => void; onDiscard: () => void; done: boolean }> = ({ draft, onReview, onDiscard, done }) => {
  const A = useA();
  const D = A.health.assistant.draft;
  const S = A.health.symptoms;
  if (done) return <Notice tone="ok" icon="check" live>{D.saved}</Notice>;
  const rows: Array<[string, string]> = [
    [S.what, draft.symptom_description],
    [S.severity, draft.severity ? S.sev[draft.severity <= 3 ? 'mild' : draft.severity <= 6 ? 'moderate' : 'severe'] : ''],
    [S.start, draft.onset_date ? formatDate(A.lang, String(draft.onset_date).slice(0, 10)) : ''],
    [S.duration, draft.duration_text],
    [S.frequency, draft.frequency ? (S.freq as Record<string, string>)[draft.frequency] : ''],
    [S.better, draft.better_factors],
    [S.worse, draft.worse_factors],
    [S.notes, draft.notes],
  ].filter(([, v]) => v) as Array<[string, string]>;
  return (
    <div className="hp-draft">
      <span className="na-label">{A.health.assistant.action.label}</span>
      <strong>{D.title}</strong>
      <dl className="na-dl">
        {rows.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt>{k}</dt>
            <dd dir="auto">{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      <p className="na-help">{D.note}</p>
      <div className="na-row">
        <Button small variant="primary" onClick={onReview}>
          {D.edit}
        </Button>
        <Button small variant="quiet" onClick={onDiscard}>
          {D.discard}
        </Button>
      </div>
    </div>
  );
};

/**
 * Every record entry the answers in this conversation cite, once each, in the order they were first cited. A view of the
 * citations already in the thread: nothing here is fetched or stored.
 */
const SourcesPanel: React.FC<{ msgs: Msg[]; navigate: (r: string) => void; saved: Set<number>; discarded: Set<number> }> = ({ msgs, navigate, saved, discarded }) => {
  const A = useA();
  const T = A.health.assistant;
  const seen = new Map<string, Extract<Reply, { kind: 'reply' }>['citations'][number]>();
  for (const m of msgs) if (m.reply?.kind === 'reply') for (const c of m.reply.citations) if (!seen.has(c.ref)) seen.set(c.ref, c);
  const cites = [...seen.values()];
  const seenLib = new Map<string, LibraryCitation>();
  for (const m of msgs) if (m.reply?.kind === 'reply') for (const c of m.reply.libraryCitations ?? []) if (!seenLib.has(c.slug)) seenLib.set(c.slug, c);
  const libCites = [...seenLib.values()];
  const acts = msgs.flatMap((m) => {
    const r = m.reply;
    if (r?.kind !== 'reply') return [];
    const out: Array<{ key: string; text: string; done: boolean }> = [];
    if (r.symptomDraft && !discarded.has(m.id)) out.push({ key: `d${m.id}`, text: T.action.saveWhat, done: saved.has(m.id) });
    if (r.navigateTo && NAV_ROUTE[r.navigateTo]) out.push({ key: `n${m.id}`, text: fill(T.action.openWhat, { where: T.where[r.navigateTo as keyof typeof T.where] ?? '' }), done: false });
    return out;
  });
  return (
    <div className="hp-as-aside">
    <section className="hp-as-actions" aria-labelledby="as-act-t">
      <h2 id="as-act-t" className="hp-h2">
        <span className="hp-as-sources-icon" aria-hidden="true">
          <AppIcon name="check" size={18} />
        </span>
        {T.actionsLog}
      </h2>
      {acts.length === 0 ? (
        <ul className="hp-as-can">
          {[T.can.answer, T.can.act, T.can.ask].map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      ) : (
        <ul className="hp-as-acts">
          {acts.map((a) => (
            <li key={a.key}>
              <span dir="auto">{a.text}</span>
              <Pill tone={a.done ? 'ok' : 'warn'}>{a.done ? T.action.done : T.action.pending}</Pill>
            </li>
          ))}
        </ul>
      )}
    </section>
    <aside className="hp-as-sources" aria-labelledby="as-sources-t">
      <h2 id="as-sources-t" className="hp-h2">
        <span className="hp-as-sources-icon" aria-hidden="true">
          <AppIcon name="documents" size={18} />
        </span>
        {T.sources}
      </h2>
      {cites.length === 0 && libCites.length === 0 ? (
        <p className="na-muted">{T.sourcesEmpty}</p>
      ) : (
        <>
        {cites.length > 0 && (
        <ol className="hp-as-source-list">
          {cites.map((c, i) => (
            <li key={c.ref}>
              <button type="button" className="hp-as-source" onClick={() => navigate(routeForRef(c.ref, c.documentId))}>
                <span className="hp-cite-n" aria-hidden="true">
                  {(i + 1).toLocaleString(A.lang === 'ar' ? 'ar-EG' : 'en-GB')}
                </span>
                <span className="hp-as-source-text">
                  <strong dir="auto">
                    <UserText text={c.title} />
                  </strong>
                  <span>
                    {c.date ? formatDate(A.lang, c.date) : A.health.tl.undated} · <OriginPill origin={c.origin} />
                  </span>
                </span>
                <AppIcon name="chevron" size={16} className="hp-row-go" />
              </button>
            </li>
          ))}
        </ol>
        )}
        {libCites.length > 0 && (
          <>
            <h3 className="na-label">{T.librarySources}</h3>
            <ol className="hp-as-source-list">
              {libCites.map((c) => (
                <li key={c.slug}>
                  <a className="hp-as-source" href={c.url} target="_blank" rel="noreferrer">
                    <span className="hp-as-source-text">
                      <strong dir="auto">{c.title}</strong>
                      <span>{c.publisher}</span>
                    </span>
                    <AppIcon name="chevron" size={16} className="hp-row-go" />
                  </a>
                </li>
              ))}
            </ol>
          </>
        )}
        </>
      )}
    </aside>
    </div>
  );
};

export const Bubble: React.FC<{ m: Msg; navigate: (r: string) => void; onDraft: (d: Record<string, any>, id: number) => void; onDiscard: (id: number) => void; savedIds: Set<number>; discarded: Set<number> }> = ({ m, navigate, onDraft, onDiscard, savedIds, discarded }) => {
  const A = useA();
  const T = A.health.assistant;
  if (m.role === 'user') {
    return (
      <li className="hp-msg hp-msg--me">
        <span className="hp-msg-who">{T.you}</span>
        <p dir="auto">{m.content}</p>
      </li>
    );
  }
  const r = m.reply;
  if (r?.kind === 'urgent') {
    return (
      <li className="hp-msg hp-msg--urgent" role="alert">
        <span className="hp-msg-who">{T.urgent}</span>
        <p dir="auto">{r.message}</p>
      </li>
    );
  }
  return (
    <li className="hp-msg">
      <span className="hp-msg-who">{T.assistant}</span>
      <p dir="auto">{m.content}</p>
      <SpeakButton id={`msg-${m.id}`} text={m.content} />
      {r?.kind === 'reply' && r.nextQuestion && !m.content.includes(r.nextQuestion) && (
        <p dir="auto">
          <strong>{r.nextQuestion}</strong>
        </p>
      )}
      {r?.kind === 'reply' && r.intent === 'not_found' && <Pill tone="warn">{T.notFound}</Pill>}
      {r?.kind === 'reply' && r.citations.length + (r.libraryCitations?.length ?? 0) > 0 && (
        <p className="hp-grounded">
          <AppIcon name="shield" size={14} aria-hidden="true" />
          {fill(T.grounded, { n: r.citations.length + (r.libraryCitations?.length ?? 0) })}
        </p>
      )}
      {r?.kind === 'reply' && r.citations.length > 0 && (
        <div className="hp-cites">
          <span className="na-label">{T.fromRecord}</span>
          <ul>
            {r.citations.map((c, i) => (
              <li key={c.ref}>
                <span className="hp-cite-n na-ltr" aria-hidden="true">
                  {(i + 1).toLocaleString(A.lang === 'ar' ? 'ar-EG' : 'en-GB')}
                </span>
                <OriginPill origin={c.origin} />
                <span dir="auto">
                  <UserText text={c.title} />
                  {c.date ? ` · ${formatDate(A.lang, c.date)}` : ''}
                </span>
                <button type="button" className="na-link" onClick={() => navigate(routeForRef(c.ref, c.documentId))}>
                  {A.health.common.open}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {r?.kind === 'reply' && (r.libraryCitations?.length ?? 0) > 0 && (
        <div className="hp-cites">
          <span className="na-label">{T.fromLibrary}</span>
          <ul>
            {r.libraryCitations!.map((c) => (
              <li key={c.slug}>
                <span dir="auto">
                  {c.title} · {c.publisher}
                </span>
                <a className="na-link" href={c.url} target="_blank" rel="noreferrer">
                  {A.health.common.open}
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
      {r?.kind === 'reply' && r.symptomDraft && !discarded.has(m.id) && <DraftCard draft={r.symptomDraft} done={savedIds.has(m.id)} onReview={() => onDraft(r.symptomDraft!, m.id)} onDiscard={() => onDiscard(m.id)} />}
      {r?.kind === 'reply' && r.navigateTo && NAV_ROUTE[r.navigateTo] && (
        <div className="hp-action">
          <span className="na-label">{T.action.label}</span>
          <p dir="auto">{fill(T.action.openWhat, { where: T.where[r.navigateTo as keyof typeof T.where] ?? '' })}</p>
          <Button small variant="primary" onClick={() => navigate(NAV_ROUTE[r.navigateTo!])}>
            {fill(T.open, { where: T.where[r.navigateTo as keyof typeof T.where] ?? '' })}
          </Button>
        </div>
      )}
      {r?.kind === 'refused' && (
        <div>
          <Button small onClick={() => navigate('patient/visits?new=1')}>
            {T.where.prepare}
          </Button>
        </div>
      )}
    </li>
  );
};

// ---------------------------------------------------------------- guided capture (works with no AI at all)

const STEPS = ['what', 'when', 'severity', 'frequency', 'better', 'worse', 'notes'] as const;
type Step = (typeof STEPS)[number];

const Guided: React.FC<{ onReview: (v: SymptomValue, voiced: boolean) => void; onCancel: () => void }> = ({ onReview, onCancel }) => {
  const A = useA();
  const G = A.health.assistant.guided;
  const S = A.health.symptoms;
  const [i, setI] = useState(0);
  const [text, setText] = useState('');
  const [voiced, setVoiced] = useState(false);
  const [a, setA] = useState<SymptomValue>({ onsetDate: todayIso() });
  const [whenOther, setWhenOther] = useState(false);
  const [done, setDone] = useState(false);
  const [urgent, setUrgent] = useState<string | null>(null);
  const safety = useSafetyCheck();
  const step: Step = STEPS[i];
  const field = useRef<HTMLTextAreaElement>(null);

  const speech = useSpeech(
    A.lang,
    useCallback((t: string) => {
      setVoiced(true);
      setText((x) => (x ? `${x} ${t}` : t));
    }, []),
  );

  useEffect(() => {
    field.current?.focus();
  }, [i]);

  const next = (patch: Partial<SymptomValue> = {}) => {
    const merged = { ...a, ...patch };
    setA(merged);
    setText('');
    setWhenOther(false);
    if (i + 1 >= STEPS.length) setDone(true);
    else setI(i + 1);
  };
  const submitText = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (step === 'what') {
      if (!t) return;
      const msg = await safety(t);
      if (msg) setUrgent(msg);
      return next({ description: t });
    }
    if (step === 'better') return next({ betterFactors: t || null });
    if (step === 'worse') return next({ worseFactors: t || null });
    if (step === 'notes') return next({ notes: t || null });
  };

  if (done) {
    return (
      <div className="na-stack">
        {urgent && <UrgentNotice message={urgent} />}
        <strong>{G.review}</strong>
        <dl className="na-dl">
          <dt>{S.what}</dt>
          <dd dir="auto"><UserText text={a.description} /></dd>
          <dt>{S.start}</dt>
          <dd>{a.onsetDate ? formatDate(A.lang, a.onsetDate) : ''}</dd>
          {a.severity && (
            <>
              <dt>{S.severity}</dt>
              <dd>{S.sev[a.severity <= 3 ? 'mild' : a.severity <= 6 ? 'moderate' : 'severe']}</dd>
            </>
          )}
          {a.frequency && (
            <>
              <dt>{S.frequency}</dt>
              <dd>{(S.freq as Record<string, string>)[a.frequency]}</dd>
            </>
          )}
          {a.betterFactors && (
            <>
              <dt>{S.better}</dt>
              <dd dir="auto">{a.betterFactors}</dd>
            </>
          )}
          {a.worseFactors && (
            <>
              <dt>{S.worse}</dt>
              <dd dir="auto">{a.worseFactors}</dd>
            </>
          )}
          {a.notes && (
            <>
              <dt>{S.notes}</dt>
              <dd dir="auto"><UserText text={a.notes} /></dd>
            </>
          )}
        </dl>
        <p className="na-help">{G.reviewNote}</p>
        <div className="na-row">
          <Button variant="primary" onClick={() => onReview(a, voiced)}>
            {A.health.assistant.draft.edit}
          </Button>
          <Button variant="quiet" onClick={onCancel}>
            {G.cancel}
          </Button>
        </div>
      </div>
    );
  }

  const isText = step === 'what' || step === 'better' || step === 'worse' || step === 'notes';
  return (
    <div className="na-stack" aria-live="polite">
      {urgent && <UrgentNotice message={urgent} />}
      <p className="na-help">{fill(G.stepOf, { n: i + 1, total: STEPS.length })}</p>
      <strong>{G.q[step]}</strong>
      {isText && (
        <form className="na-stack" onSubmit={submitText}>
          <label className="hp-visually-hidden" htmlFor="gd-text">
            {G.q[step]}
          </label>
          <textarea id="gd-text" ref={field} className="na-textarea" dir="auto" rows={2} maxLength={step === 'what' ? 1000 : 500} value={text} onChange={(e) => setText(e.target.value)} />
          <MicButton listening={speech.listening} supported={speech.supported} onStart={speech.start} onStop={speech.stop} error={speech.error} />
          <div className="na-row">
            <Button type="submit" variant="primary" disabled={step === 'what' && !text.trim()}>
              {A.health.common.next}
            </Button>
            {step !== 'what' && (
              <Button variant="quiet" onClick={() => next()}>
                {A.health.common.skip}
              </Button>
            )}
            <Button variant="quiet" onClick={onCancel}>
              {G.cancel}
            </Button>
          </div>
        </form>
      )}
      {step === 'when' && (
        <div className="na-stack">
          <div className="hp-chips" role="group" aria-label={G.q.when}>
            <button type="button" className="na-chip" onClick={() => next({ onsetDate: todayIso() })}>
              {G.whenOpts.today}
            </button>
            <button type="button" className="na-chip" onClick={() => next({ onsetDate: addDays(todayIso(), -1) })}>
              {G.whenOpts.yesterday}
            </button>
            <button type="button" className="na-chip" onClick={() => next({ onsetDate: addDays(todayIso(), -3) })}>
              {G.whenOpts.week}
            </button>
            <button type="button" className="na-chip" aria-pressed={whenOther} onClick={() => setWhenOther(true)}>
              {G.whenOpts.other}
            </button>
          </div>
          {whenOther && (
            <Field label={G.pickDate} htmlFor="gd-date">
              <DatePicker id="gd-date" max={todayIso()} value="" autoFocus onChange={(e) => e.target.value && next({ onsetDate: e.target.value })} />
            </Field>
          )}
        </div>
      )}
      {step === 'severity' && (
        <SeverityPicker value={null} onChange={(n) => next({ severity: n })} labels={S.sev} name="gd-sev" legend={G.q.severity} />
      )}
      {step === 'frequency' && (
        <div className="hp-chips" role="group" aria-label={G.q.frequency}>
          {SYMPTOM_FREQ.map((f) => (
            <button key={f} type="button" className="na-chip" onClick={() => next({ frequency: f })}>
              {S.freq[f]}
            </button>
          ))}
          <button type="button" className="na-chip" onClick={() => next()}>
            {A.health.common.skip}
          </button>
        </div>
      )}
      {(step === 'when' || step === 'severity' || step === 'frequency') && (
        <div>
          <Button variant="quiet" onClick={onCancel}>
            {G.cancel}
          </Button>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------- record search (no AI)

const Search: React.FC<{ navigate: (r: string) => void }> = ({ navigate }) => {
  const A = useA();
  const T = A.health.assistant.search;
  return (
    <div className="na-stack">
      <SearchCombobox label={T.title} placeholder={T.placeholder} limit={20} onSelect={(hit) => navigate(routeForRef(hit.ref, hit.documentId))} />
      <p className="na-help">{T.hint}</p>
    </div>
  );
};

// ---------------------------------------------------------------- page

let nextId = 1;

/**
 * The conversation engine behind both surfaces (the page and the floating panel): status, thread, send, retry
 * and the symptom-draft state. It calls only /api/assistant/status and /chat. The assistant is always on:
 * there is no enable step and no off switch.
 */
export function useAssistantChat() {
  const A = useA();
  const T = A.health.assistant;
  const status = useApiData<Status>('/api/assistant/status');
  const request = useRequest();
  const online = useOnline();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<{ code: string } | null>(null);
  const [editing, setEditing] = useState<{ id: number | null; value: SymptomValue; origin: 'assistant' | 'form' | 'voice' } | null>(null);
  const [saved, setSaved] = useState<Set<number>>(new Set());
  const [discarded, setDiscarded] = useState<Set<number>>(new Set());
  const { toast, show, hide } = useToast();
  const st = status.state.status === 'ready' ? status.state.data : null;
  const configured = !!st?.configured;
  const ready = configured;

  const send = async (text: string, history = msgs) => {
    const clean = text.trim();
    if (!clean || sending) return;
    const mine: Msg = { id: nextId++, role: 'user', content: clean };
    const thread = [...history, mine];
    setMsgs(thread);
    setInput('');
    setError(null);
    setSending(true);
    const payload = thread.slice(-12).map((m) => ({ role: m.role, content: m.content }));
    const res = await request<Reply>('/api/assistant/chat', { method: 'POST', body: { messages: payload, lang: A.lang } });
    setSending(false);
    if (!res.ok) {
      const code = res.error.status === 0 ? 'NETWORK' : res.error.code;
      return setError({ code });
    }
    const r = res.data;
    setMsgs((m) => [...m, { id: nextId++, role: 'assistant', content: r.kind === 'reply' ? r.message : r.message, reply: r }]);
  };

  const retry = () => {
    // Re-send the last question: drop it from the thread first so it is not repeated twice.
    const last = [...msgs].reverse().find((m) => m.role === 'user');
    if (!last) return;
    const history = msgs.slice(0, msgs.lastIndexOf(last));
    setMsgs(history);
    void send(last.content, history);
  };

  const draftToValue = (d: Record<string, any>): SymptomValue => ({
    description: d.symptom_description,
    severity: d.severity ?? null,
    onsetDate: d.onset_date ?? null,
    durationText: d.duration_text ?? null,
    frequency: d.frequency ?? null,
    betterFactors: d.better_factors ?? null,
    worseFactors: d.worse_factors ?? null,
    notes: d.notes ?? null,
  });

  return { status, online, msgs, input, setInput, sending, error, editing, setEditing, saved, setSaved, discarded, setDiscarded, toast, show, hide, configured, ready, send, retry, draftToValue };
}

export const PatientAssistant: React.FC<{ navigate: (r: string) => void }> = ({ navigate }) => {
  const A = useA();
  const T = A.health.assistant;
  const { status, online, msgs, input, setInput, sending, error, editing, setEditing, saved, setSaved, discarded, setDiscarded, toast, show, hide, configured, ready, send, retry, draftToValue } = useAssistantChat();
  const [mode, setMode] = useState<'ask' | 'symptom' | 'search'>('ask');
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  const speech = useSpeech(
    A.lang,
    useCallback((t: string) => setInput((x) => (x ? `${x} ${t}` : t)), []),
  );

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [msgs.length, sending]);

  const quick = [T.quick.lastTest, T.quick.meds, T.quick.symptom, T.quick.prepare];

  return (
    <>
      <PageHead title={T.title} subtitle={T.subtitle} />
      <div className="hp-stack">
        {status.state.status === 'ready' && !configured && (
          <Notice tone="info" icon="alert">
            <strong>{T.notConnectedTitle}</strong>
            <br />
            {T.notConnectedBody}
          </Notice>
        )}
        {status.state.status === 'error' && (
          <Notice tone="danger" icon="alert" live>
            {A.health.common.failed}{' '}
            <button type="button" className="na-link" onClick={status.reload}>
              {A.health.common.retry}
            </button>
          </Notice>
        )}
        {mode === 'ask' && (
          <div className="hp-as-layout">
          <section className="hp-panel hp-panel--ask" id="as-panel-ask">
            <WovenField variant="waves" className="hp-ask-weave" intensity={0.7} />
            <p className="hp-scope">
              <AppIcon name="shield" size={16} className="hp-scope-icon" />
              {T.scope}
            </p>
            <ol className="hp-thread" aria-live="polite" aria-label={T.title}>
              {msgs.length === 0 && (
                <li className="hp-msg">
                  <span className="hp-msg-who">{T.assistant}</span>
                  <p>{T.welcome}</p>
                </li>
              )}
              {msgs.map((m) => (
                <Bubble
                  key={m.id}
                  m={m}
                  navigate={navigate}
                  savedIds={saved}
                  discarded={discarded}
                  onDraft={(d, id) => setEditing({ id, value: draftToValue(d), origin: 'assistant' })}
                  onDiscard={(id) => setDiscarded((x) => new Set(x).add(id))}
                />
              ))}
              {sending && (
                <li className="hp-msg hp-msg--typing" role="status">
                  <span className="hp-msg-who">{T.assistant}</span>
                  <p className="na-muted">
                    <span className="hp-typing" aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </span>
                    {T.thinking}
                  </p>
                </li>
              )}
            </ol>
            <div ref={end} />

            {error && (
              <Notice tone="danger" icon="alert" live>
                {(T.errors as Record<string, string>)[error.code] ?? T.errors.default}{' '}
                {error.code !== 'AI_NOT_CONFIGURED' && (
                  <button type="button" className="na-link" onClick={retry}>
                    {A.health.common.retry}
                  </button>
                )}
              </Notice>
            )}
            {!online && (
              <Notice tone="warn" icon="alert" live>
                {T.errors.NETWORK}
              </Notice>
            )}

            {ready ? (
              <div className="hp-chips" role="group" aria-label={T.suggestions}>
                {quick.map((q) => (
                  <button key={q} type="button" className="na-chip" disabled={sending} onClick={() => void send(q)}>
                    {q}
                  </button>
                ))}
              </div>
            ) : (
              // the assistant is the only entry point; these two work without AI, so they stay reachable when it is not connected
              <div className="hp-chips" role="group">
                <button type="button" className="na-chip" onClick={() => setMode('symptom')}>
                  {T.modes.symptom}
                </button>
                <button type="button" className="na-chip" onClick={() => setMode('search')}>
                  {T.modes.search}
                </button>
              </div>
            )}

            <form
              className="hp-composer"
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
            >
              <label className="hp-visually-hidden" htmlFor="as-input">
                {T.placeholder}
              </label>
              <textarea
                id="as-input"
                ref={box}
                className="na-textarea"
                dir="auto"
                rows={2}
                maxLength={2000}
                placeholder={ready ? T.placeholder : T.notConnectedTitle}
                value={input}
                disabled={!ready}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
              />
              <div className="hp-composer-row">
                {ready ? <MicButton listening={speech.listening} supported={speech.supported} onStart={speech.start} onStop={speech.stop} error={speech.error} /> : <span />}
                <Button type="submit" variant="primary" disabled={!ready || sending || !input.trim()}>
                  {T.send}
                </Button>
              </div>
            </form>
          </section>
          <SourcesPanel msgs={msgs} navigate={navigate} saved={saved} discarded={discarded} />
          </div>
        )}

        {mode === 'symptom' && (
          <section className="hp-panel" id="as-panel-symptom">
            <Guided
              onCancel={() => setMode('ask')}
              onReview={(value, voiced) => {
                setMode('ask');
                setEditing({ id: null, value, origin: voiced ? 'voice' : 'form' });
              }}
            />
          </section>
        )}

        {mode === 'search' && (
          <section className="hp-panel" id="as-panel-search">
            <Search navigate={navigate} />
            <Button variant="quiet" onClick={() => setMode('ask')}>
              {T.guided.cancel}
            </Button>
          </section>
        )}
      </div>

      {editing && (
        <Drawer title={A.health.symptoms.newTitle} subtitle={T.draft.note} onClose={() => setEditing(null)}>
          <SymptomForm
            initial={editing.value}
            origin={editing.origin}
            onCancel={() => setEditing(null)}
            onSaved={() => {
              if (editing.id !== null) setSaved((s) => new Set(s).add(editing.id!));
              setEditing(null);
              show({ text: A.health.symptoms.saved });
            }}
          />
        </Drawer>
      )}
      <Toast toast={toast} onClose={hide} />
    </>
  );
};
