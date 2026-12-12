import { FloatingFilter } from './FloatingFilter.js';
import React, { useEffect, useMemo, useState } from 'react';
import { UserText } from '../translate/UserText.js';
import { useApiData, useMutation } from '../api.js';
import { fill, formatDate, formatNum } from '../format.js';
import { useTheme } from '../../context/ThemeContext.js';
import { AppIcon, type IconName } from '../AppIcons.js';
import { Reveal } from '../../components/motion.js';
import type { PortalSummary } from '../pages/patient.js';
import { Async, Button, Drawer, EmptyState, Field, Notice, PageHead, Pill, Select } from '../ui.js';
import { useA } from '../useA.js';
import { ConfirmDialog, Toast, useToast } from './kit.js';
import { toSnapshot } from './PrepEditor.js';
import { SnapshotView } from './SnapshotView.js';
import type { Prep } from './Visits.js';
import type { VaultDoc } from './Vault.js';
import { useMsgState } from '../useMsg.js';

interface Share {
  id: string;
  label: string | null;
  state: 'active' | 'expired' | 'revoked';
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  viewCount: number;
  lastViewedAt: string | null;
  documentCount: number;
  prepId: string | null;
}

const hashParam = (name: string) => {
  const q = window.location.hash.split('?')[1];
  return q ? new URLSearchParams(q).get(name) : null;
};

const DURATIONS: Array<{ key: 'h1' | 'h6' | 'h24' | 'd3' | 'd7'; hours: number }> = [
  { key: 'h1', hours: 1 },
  { key: 'h6', hours: 6 },
  { key: 'h24', hours: 24 },
  { key: 'd3', hours: 72 },
  { key: 'd7', hours: 168 },
];

/** The QR holds only this link. The token after "#/share/" never reaches a server log because browsers do not send the fragment. */
export const shareUrl = (token: string, theme?: 'light' | 'dark') => `${window.location.origin}/#/share/${token}${theme ? `?t=${theme === 'dark' ? 'd' : 'l'}` : ''}`;

const QrImage: React.FC<{ value: string; label: string }> = ({ value, label }) => {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    void import('qrcode').then(async (mod) => {
      const url = await mod.toDataURL(value, { errorCorrectionLevel: 'M', margin: 2, width: 288, color: { dark: '#182b36', light: '#ffffff' } });
      if (alive) setSrc(url);
    });
    return () => {
      alive = false;
    };
  }, [value]);
  return src ? <img className="hp-qr" src={src} width={288} height={288} alt={label} /> : <div className="hp-qr hp-qr--wait" aria-hidden="true" />;
};

const Created: React.FC<{ token: string; expiresAt: string; shareId: string; onDone: () => void; onRevoked: () => void }> = ({ token, expiresAt, shareId, onDone, onRevoked }) => {
  const A = useA();
  const S = A.health.sharing;
  const { run, pending } = useMutation();
  const [copied, setCopied] = useState(false);
  // The clinician's page opens in the theme the patient is using right now.
  const { workspace } = useTheme();
  const url = shareUrl(token, workspace.theme);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /* the link is shown in a field, it can be copied by hand */
    }
  };
  return (
    <>
      <div className="hp-qrbox">
        <div className="hp-qr-paper">
          <img className="hp-qr-logo" src="/logo-mark.svg" alt="" width={44} height={44} />
          <QrImage value={url} label={S.scan} />
        </div>
        <div className="na-stack">
          <p>{S.scan}</p>
          {/* Under 12 hours left the expiry turns amber, still with its clock glyph and words. */}
          <Pill tone={new Date(expiresAt).getTime() - Date.now() < 12 * 3_600_000 ? 'warn' : 'info'}>
            <span className="hp-expiry">
              <AppIcon name="clock" size={14} />
              {fill(S.expiresAt, { date: formatDate(A.lang, expiresAt, true) })}
            </span>
          </Pill>
          <Notice tone="warn" icon="alert">
            {S.shownOnce}
          </Notice>
          <Field label={S.link} htmlFor="sh-link">
            <input id="sh-link" className="na-input na-ltr" readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
          </Field>
          <div className="na-row hp-noprint">
            <Button small onClick={() => void copy()}>
              {copied ? A.health.common.copied : A.health.common.copy}
            </Button>
            <Button small onClick={() => window.print()}>
              {A.health.common.print}
            </Button>
            <Button
              small
              variant="danger"
              disabled={pending}
              onClick={async () => {
                const res = await run(`/api/shares/${shareId}/revoke`, 'POST');
                if (res.ok) onRevoked();
              }}
            >
              {S.revokeNow}
            </Button>
            <Button small variant="primary" onClick={onDone}>
              {S.done}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};

const NewShare: React.FC<{ presetPrep: string | null; maxHours: number; navigate: (r: string) => void; onCreated: () => void; onClose: () => void }> = ({ presetPrep, maxHours, navigate, onCreated, onClose }) => {
  const A = useA();
  const S = A.health.sharing;
  const preps = useApiData<Prep[]>('/api/prep?limit=50');
  const docs = useApiData<VaultDoc[]>('/api/vault/documents?limit=100');
  const summary = useApiData<PortalSummary>('/api/portal/summary');
  const { run, pending } = useMutation();
  const [prepId, setPrepId] = useState<string | null>(presetPrep);
  const [docIds, setDocIds] = useState<string[] | null>(null);
  const [identity, setIdentity] = useState(true);
  const [hours, setHours] = useState(24);
  const [label, setLabel] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useMsgState();
  const [created, setCreated] = useState<{ id: string; token: string; expiresAt: string } | null>(null);

  const approved = preps.state.status === 'ready' ? preps.state.data.filter((p) => p.status === 'approved') : [];
  const prep = approved.find((p) => p.id === (prepId ?? approved[0]?.id)) ?? null;
  const allDocs = docs.state.status === 'ready' ? docs.state.data : [];

  // The documents the summary points at are pre-selected, but the person decides.
  const defaultDocs = useMemo(() => {
    const sec = prep?.content.sections.find((s) => s.key === 'documents');
    return sec?.included ? sec.items.map((i) => i.source.ref!).filter((id) => allDocs.some((d) => d.id === id)) : [];
  }, [prep, allDocs]);
  const chosenDocs = docIds ?? defaultDocs;
  const allowed = DURATIONS.filter((d) => d.hours <= maxHours);

  const identityData = summary.state.status === 'ready' ? summary.state.data.profile : null;
  const preview = prep
    ? toSnapshot(
        prep.content,
        prep.visitDate,
        identity && identityData ? { name: prep.content.lang === 'ar' ? identityData.full_name_ar || identityData.full_name_en : identityData.full_name_en || identityData.full_name_ar, dateOfBirth: identityData.date_of_birth } : null,
        allDocs.filter((d) => chosenDocs.includes(d.id)),
      )
    : null;

  const itemCount = prep ? prep.content.sections.filter((x) => x.included && x.key !== 'documents').reduce((n, x) => n + x.items.length, 0) : 0;
  const endsAt = new Date(Date.now() + hours * 3600_000);
  const durationLabel = (DURATIONS.find((d) => d.hours === hours) ?? DURATIONS[2]).key;

  const create = async () => {
    setConfirming(false);
    if (!prep) return;
    setError('');
    const res = await run<{ id: string; token: string; expiresAt: string }>('/api/shares', 'POST', {
      confirm: true,
      prep_id: prep.id,
      expires_in_hours: hours,
      document_ids: chosenDocs,
      include_identity: identity,
      label: label.trim() || undefined,
    });
    if (!res.ok) return setError((X) => (res.error.status === 0 ? X.health.common.offline : res.error.code === 'PREP_OUTDATED' ? X.health.sharing.outdated : X.health.sharing.failed));
    setCreated(res.data);
    onCreated();
  };

  if (created) {
    return <Created token={created.token} expiresAt={created.expiresAt} shareId={created.id} onDone={() => setCreated(null)} onRevoked={() => setCreated(null)} />;
  }

  return (
    <>
      <Async
        state={preps.state}
        onRetry={preps.reload}
        isEmpty={() => approved.length === 0}
        empty={<EmptyState title={S.noApproved} body={S.noApprovedBody} action={<Button variant="primary" onClick={() => navigate('patient/visits')}>{S.goPrepare}</Button>} />}
      >
        {() => (
          <div className="na-stack">
            <fieldset className="na-fieldset">
              <legend>{S.step1}</legend>
              <ul className="na-list">
                {approved.map((p) => (
                  <li key={p.id}>
                    <label className="cg-check">
                      <input type="radio" name="sh-prep" checked={prep?.id === p.id} onChange={() => { setPrepId(p.id); setDocIds(null); }} />
                      <span dir="auto">
                        <strong>{p.content.reason ? <UserText text={p.content.reason} /> : S.summary}</strong>
                        <span className="na-help">{p.visitDate ? formatDate(A.lang, p.visitDate) : formatDate(A.lang, p.updatedAt)}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>

            <fieldset className="na-fieldset">
              <legend>{S.step2}</legend>
              <p className="na-help">{S.docsHint}</p>
              {allDocs.length === 0 ? (
                <p className="na-muted">{S.docsNone}</p>
              ) : (
                <ul className="na-list">
                  {allDocs.map((d) => (
                    <li key={d.id}>
                      <label className="cg-check">
                        <input type="checkbox" checked={chosenDocs.includes(d.id)} onChange={() => setDocIds(chosenDocs.includes(d.id) ? chosenDocs.filter((x) => x !== d.id) : [...chosenDocs, d.id])} />
                        <UserText text={d.title} />
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </fieldset>

            <fieldset className="na-fieldset">
              <legend>{S.step3}</legend>
              <div className="na-form na-form--stack">
                <Field label={S.duration} htmlFor="sh-dur">
                  <Select id="sh-dur" className="na-select" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
                    {allowed.map((d) => (
                      <option key={d.key} value={d.hours}>
                        {S.durations[d.key]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <label className="cg-check">
                  <input type="checkbox" checked={identity} onChange={(e) => setIdentity(e.target.checked)} />
                  <span>
                    <strong>{S.identity}</strong>
                    <span className="na-help">{S.identityHelp}</span>
                  </span>
                </label>
                <Field label={S.label} htmlFor="sh-label" help={S.labelHelp}>
                  <input id="sh-label" className="na-input" dir="auto" maxLength={120} value={label} onChange={(e) => setLabel(e.target.value)} />
                </Field>
              </div>
            </fieldset>

            <fieldset className="na-fieldset">
              <legend>{S.step4}</legend>
              <p className="na-help">{S.previewNote}</p>
              {preview && (
                <div className="hp-preview">
                  <SnapshotView snapshot={preview} lang={A.lang} />
                </div>
              )}
            </fieldset>

            {prep && (
              <section className="hp-willshare" aria-labelledby="sh-will">
                <h3 id="sh-will" className="hp-h3">
                  {S.willTitle}
                </h3>
                <ul>
                  <li>{fill(S.willItems, { n: itemCount })}</li>
                  <li>{chosenDocs.length > 0 ? fill(S.willDocs, { n: chosenDocs.length }) : S.docsNone}</li>
                  <li>{identity ? S.willIdentityOn : S.willIdentityOff}</li>
                  <li>{fill(S.willEnds, { date: formatDate(A.lang, endsAt, true) })}</li>
                  <li>{S.willRevoke}</li>
                </ul>
              </section>
            )}
            {error && (
              <Notice tone="danger" icon="alert" live>
                {error}
              </Notice>
            )}
            <div className="na-form-actions">
              <Button variant="primary" icon="link" onClick={() => setConfirming(true)} disabled={pending || !prep}>
                {pending ? S.creating : S.create}
              </Button>
              <Button variant="quiet" onClick={onClose} disabled={pending}>
                {A.health.common.cancel}
              </Button>
            </div>
          </div>
        )}
      </Async>
      {confirming && <ConfirmDialog title={S.createTitle} body={fill(S.createBody, { docs: chosenDocs.length, duration: S.durations[durationLabel], date: formatDate(A.lang, endsAt, true) })} confirmLabel={S.createConfirm} onConfirm={() => void create()} onClose={() => setConfirming(false)} />}
    </>
  );
};

const EVENT_ICON: Record<string, IconName> = { view: 'summary', document: 'documents', denied_expired: 'lock', denied_revoked: 'lock' };

const History: React.FC<{ share: Share; onClose: () => void }> = ({ share, onClose }) => {
  const A = useA();
  const S = A.health.sharing;
  const events = useApiData<Array<{ id: string; event: string; device: string | null; deviceMark: string | null; occurredAt: string }>>(`/api/shares/${share.id}/events`);
  return (
    <Drawer title={S.history} subtitle={share.label ? <UserText text={share.label} /> : undefined} onClose={onClose}>
      <Async state={events.state} onRetry={events.reload} isEmpty={(d) => d.length === 0} empty={<EmptyState title={S.historyEmpty} />}>
        {(list) => (
          <ol className="hp-sh-log">
            {list.map((e) => {
              const denied = e.event.startsWith('denied');
              return (
                <li key={e.id} className="hp-sh-ev" data-denied={denied || undefined}>
                  <span className="hp-sh-ev-ico" aria-hidden="true">
                    <AppIcon name={EVENT_ICON[e.event] ?? 'clock'} size={18} />
                  </span>
                  <div>
                    <strong>{(S.events as Record<string, string>)[e.event] ?? e.event}</strong>
                    <span className="hp-sh-sub">
                      {formatDate(A.lang, e.occurredAt, true)} · {(S.devices as Record<string, string>)[e.device ?? 'other']}
                      {e.deviceMark ? <bdi dir="ltr"> · #{e.deviceMark}</bdi> : null}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </Async>
    </Drawer>
  );
};

/** How long an active link has left, in the largest sensible unit. */
const timeLeft = (iso: string, S: { leftMin: string; leftHours: string; leftDays: string }) => {
  const mins = Math.max(1, Math.round((new Date(iso).getTime() - Date.now()) / 60000));
  if (mins < 60) return fill(S.leftMin, { n: mins });
  if (mins < 2880) return fill(S.leftHours, { n: Math.round(mins / 60) });
  return fill(S.leftDays, { n: Math.round(mins / 1440) });
};

const ShareRow: React.FC<{ s: Share; index: number; onRevoke: (s: Share) => void; onHistory: (s: Share) => void }> = ({ s, index, onRevoke, onHistory }) => {
  const A = useA();
  const S = A.health.sharing;
  const active = s.state === 'active';
  return (
    <Reveal as="li" y={10} i={index % 4} className="hp-sh-card" data-state={s.state}>
      <span className="hp-sh-ico" aria-hidden="true">
        <AppIcon name={active ? 'link' : s.state === 'revoked' ? 'lock' : 'clock'} size={22} />
      </span>
      <div className="hp-sh-body">
        <div className="hp-sh-top">
          <strong dir="auto">{s.label ? <UserText text={s.label} /> : formatDate(A.lang, s.createdAt, true)}</strong>
        </div>
        <span className="hp-sh-sub" data-live={active || undefined} data-soon={(active && new Date(s.expiresAt).getTime() - Date.now() < 12 * 3_600_000) || undefined}>
          <AppIcon name="clock" size={14} /> {S.states[s.state]} · {timeLeft(s.expiresAt, S)} · {fill(S.expiresAt, { date: formatDate(A.lang, s.expiresAt, true) })}
        </span>
        <span className="hp-sh-sub">{fill(S.createdOn, { date: formatDate(A.lang, s.createdAt, true) })}</span>
        <span className="hp-sh-facts">
          <span>{s.viewCount > 0 ? fill(S.opens, { n: s.viewCount }) : S.neverOpened}</span>
          {s.lastViewedAt && <span>{fill(S.lastOpened, { date: formatDate(A.lang, s.lastViewedAt, true) })}</span>}
          {s.documentCount > 0 && <span>{fill(S.docsCount, { n: s.documentCount })}</span>}
        </span>
      </div>
      <div className="hp-sh-act">
        <Button small icon="clock" onClick={() => onHistory(s)}>
          {S.history}
        </Button>
        {active && (
          <Button small variant="danger" onClick={() => onRevoke(s)}>
            {S.revoke}
          </Button>
        )}
      </div>
    </Reveal>
  );
};

type LogFilter = 'all' | 'opened' | 'ended';

interface LogEvent {
  id: string;
  shareId: string;
  label: string | null;
  event: string;
  type: string;
  device: string | null;
  deviceMark: string | null;
  occurredAt: string;
}

const LOG_TONE: Record<string, string> = { view: 'ok', document: 'ok', created: 'info', expired: 'muted', revoked: 'danger', denied_expired: 'warn', denied_revoked: 'warn' };

export const PatientSharing: React.FC<{ navigate: (r: string) => void }> = ({ navigate }) => {
  const A = useA();
  const S = A.health.sharing;
  const [version, setVersion] = useState(0);
  const shares = useApiData<Share[]>(`/api/shares?v=${version}`);
  const log = useApiData<LogEvent[]>(`/api/shares/access-log?v=${version}`);
  const preps = useApiData<Prep[]>('/api/prep?limit=50');
  const summary = useApiData<PortalSummary>('/api/portal/summary');
  const [revoking, setRevoking] = useState<Share | null>(null);
  const [history, setHistory] = useState<Share | null>(null);
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const { run, pending } = useMutation();
  const { toast, show, hide } = useToast();
  const preset = hashParam('prep');
  const [creating, setCreating] = useState(!!preset);
  const [printing, setPrinting] = useState(false);

  const revoke = async (s: Share) => {
    const res = await run(`/api/shares/${s.id}/revoke`, 'POST');
    setRevoking(null);
    show(res.ok ? { text: S.revoked } : { text: A.health.common.failed, tone: 'danger' });
    setVersion((v) => v + 1);
  };

  const list = useMemo(() => (shares.state.status === 'ready' ? shares.state.data : []), [shares.state]);
  // Expired/revoked links are hidden here by design; they remain in the access log below.
  const active = useMemo(() => list.filter((x) => x.state === 'active').sort((a, b) => a.expiresAt.localeCompare(b.expiresAt)), [list]);
  const totalOpens = list.reduce((n, x) => n + x.viewCount, 0);
  const soonest = active[0];

  const prepList = preps.state.status === 'ready' ? preps.state.data : [];
  const approvedPrep = prepList.find((x) => x.status === 'approved') ?? null;
  const latestPrep = approvedPrep ?? prepList[0] ?? null;
  const identityData = summary.state.status === 'ready' ? summary.state.data.profile : null;
  const printSnapshot =
    printing && approvedPrep
      ? toSnapshot(
          approvedPrep.content,
          approvedPrep.visitDate,
          identityData
            ? { name: approvedPrep.content.lang === 'ar' ? identityData.full_name_ar || identityData.full_name_en : identityData.full_name_en || identityData.full_name_ar, dateOfBirth: identityData.date_of_birth }
            : null,
          [],
        )
      : null;

  const downloadPdf = () => {
    // Self-contained: print the approved summary; the browser's print dialog saves it as PDF.
    setPrinting(true);
    window.setTimeout(() => {
      window.print();
      setPrinting(false);
    }, 60);
  };

  const logList = log.state.status === 'ready' ? log.state.data : [];
  const shownLog = logList.filter((e) =>
    logFilter === 'all' ? true : logFilter === 'opened' ? e.event === 'view' || e.event === 'document' : ['expired', 'revoked', 'denied_expired', 'denied_revoked'].includes(e.event),
  );

  const downloadLog = () => {
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = shownLog.map((e) =>
      [new Date(e.occurredAt).toISOString(), (S.events as Record<string, string>)[e.event] ?? e.event, S.logTypeVisit, e.label ?? '', e.device ? (S.devices as Record<string, string>)[e.device] ?? e.device : ''].map(esc).join(','),
    );
    const blob = new Blob(['\uFEFF' + rows.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'marjea-access-log.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <>
      <PageHead
        title={S.title}
        subtitle={S.subtitle}
        actions={
          !creating && (
            <Button variant="primary" icon="link" onClick={() => setCreating(true)}>
              {S.createLink}
            </Button>
          )
        }
      />
      <div className="hp-sh">
        {creating && (
          <Drawer title={S.newTitle} size="lg" onClose={() => setCreating(false)}>
            <NewShare presetPrep={preset} maxHours={shares.state.status === 'ready' ? Number(shares.state.meta?.maxHours) || 168 : 168} navigate={navigate} onCreated={() => setVersion((v) => v + 1)} onClose={() => setCreating(false)} />
          </Drawer>
        )}
        <Async state={shares.state} onRetry={shares.reload}>
          {() => (
            <>
              <p className="hp-sh-status" data-on={active.length > 0 || undefined} role="status">
                <span className="hp-sh-dot" aria-hidden="true" />
                <strong>{soonest ? fill(S.statusActive, { n: formatNum(A.lang, active.length), left: timeLeft(soonest.expiresAt, S) }) : S.statusNone}</strong>
                {totalOpens > 0 && <span>{fill(S.statusOpens, { n: formatNum(A.lang, totalOpens) })}</span>}
              </p>

              <section aria-labelledby="sh-summary">
                <div className="hp-sh-sechead">
                  <h2 id="sh-summary">{S.summaryTitle}</h2>
                  {latestPrep && <Pill tone={approvedPrep ? 'ok' : 'warn'}>{approvedPrep ? S.summaryReady : S.summaryDraft}</Pill>}
                </div>
                <div className="hp-sh-panel">
                  <div className="hp-sh-body">
                    <strong dir="auto">{latestPrep?.content.reason ? <UserText text={latestPrep.content.reason} /> : S.summaryNone}</strong>
                    {latestPrep && <span className="hp-sh-sub">{fill(S.summaryUpdated, { date: formatDate(A.lang, latestPrep.updatedAt, true) })}</span>}
                  </div>
                  <div className="hp-sh-act">
                    <Button small onClick={() => navigate('patient/visits')}>
                      {S.reviewSummary}
                    </Button>
                    <Button small variant="primary" disabled={!approvedPrep} onClick={downloadPdf}>
                      {S.downloadPdf}
                    </Button>
                  </div>
                </div>
              </section>

              <section aria-labelledby="sh-active">
                <div className="hp-sh-sechead">
                  <h2 id="sh-active">{S.activeTitle}</h2>
                  <Button small variant="primary" icon="link" onClick={() => setCreating(true)}>
                    {S.createLink}
                  </Button>
                </div>
                {active.length === 0 ? (
                  <EmptyState title={S.noActive} body={S.noActiveBody} />
                ) : (
                  <ul className="hp-sh-list">
                    {active.map((x, i) => (
                      <ShareRow key={x.id} s={x} index={i} onRevoke={setRevoking} onHistory={setHistory} />
                    ))}
                  </ul>
                )}
              </section>

              <section aria-labelledby="sh-emergency">
                <div className="hp-sh-sechead">
                  <h2 id="sh-emergency">{S.emergencyTitle}</h2>
                </div>
                <div className="hp-sh-panel">
                  <div className="hp-sh-body">
                    <span className="hp-sh-sub">{S.emergencyBody}</span>
                  </div>
                  <div className="hp-sh-act">
                    <Button small onClick={() => navigate('patient/settings')}>
                      {S.emergencyManage}
                    </Button>
                  </div>
                </div>
              </section>

              <section aria-labelledby="sh-log">
                <div className="hp-sh-sechead">
                  <h2 id="sh-log">{S.logTitle}</h2>
                  <div className="na-row">
                    <Button small disabled={shownLog.length === 0} onClick={downloadLog}>
                      {S.logDownload}
                    </Button>
                    <FloatingFilter
                      label={A.health.common.filters}
                      resetLabel={A.health.common.clearAll}
                      badge={logFilter !== 'all' ? 1 : 0}
                      onReset={() => setLogFilter('all')}
                      groups={[
                        {
                          id: 'log-type',
                          label: S.logFilterLabel,
                          icon: 'list',
                          active: logFilter !== 'all',
                          content: (
                            <div className="na-chips">
                              {([['all', S.logAll], ['opened', S.logOpened], ['ended', S.logEnded]] as [LogFilter, string][]).map(([k, t]) => (
                                <button key={k} type="button" className="na-chip" aria-pressed={logFilter === k} onClick={() => setLogFilter(k)}>
                                  {t}
                                </button>
                              ))}
                            </div>
                          ),
                        },
                      ]}
                    />
                  </div>
                </div>
                <Async state={log.state} onRetry={log.reload} isEmpty={() => shownLog.length === 0} empty={<EmptyState title={S.logEmpty} />}>
                  {() => (
                    <ol className="hp-sh-log hp-sh-log--page">
                      {shownLog.map((e) => (
                        <li key={e.id} className="hp-sh-ev" data-denied={e.event.startsWith('denied') || undefined}>
                          <span className="hp-sh-ev-ico" aria-hidden="true">
                            <AppIcon name={EVENT_ICON[e.event] ?? (e.event === 'created' ? 'link' : e.event === 'revoked' ? 'lock' : 'clock')} size={18} />
                          </span>
                          <div>
                            <strong>
                              {(S.events as Record<string, string>)[e.event] ?? e.event}
                              {e.label ? (
                                <>
                                  {' — '}
                                  <UserText text={e.label} />
                                </>
                              ) : null}
                            </strong>
                            <span className="hp-sh-sub">
                              {formatDate(A.lang, e.occurredAt, true)} · {S.logTypeVisit}
                              {e.device ? ` · ${(S.devices as Record<string, string>)[e.device] ?? e.device}` : ''}
                              {e.deviceMark ? <bdi dir="ltr"> · #{e.deviceMark}</bdi> : null}
                            </span>
                          </div>
                          <span className="hp-sh-badge" data-tone={LOG_TONE[e.event] ?? 'muted'}>
                            {(S.events as Record<string, string>)[e.event] ?? e.event}
                          </span>
                        </li>
                      ))}
                    </ol>
                  )}
                </Async>
              </section>
            </>
          )}
        </Async>
      </div>
      {printSnapshot && (
        <div className="hp-sh-print" aria-hidden="true">
          <SnapshotView snapshot={printSnapshot} lang={A.lang} />
        </div>
      )}
      {revoking && <ConfirmDialog title={S.revokeTitle} body={S.revokeBody} confirmLabel={S.revokeConfirm} danger pending={pending} onConfirm={() => void revoke(revoking)} onClose={() => setRevoking(null)} />}
      {history && <History share={history} onClose={() => setHistory(null)} />}
      <Toast toast={toast} onClose={hide} />
    </>
  );
};
