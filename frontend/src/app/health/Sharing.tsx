import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { UserText } from '../translate/UserText.js';
import { useApiData, useMutation } from '../api.js';
import { fill, formatDate, formatNum } from '../format.js';
import { useTheme } from '../../context/ThemeContext.js';
import { AppIcon, type IconName } from '../AppIcons.js';
import { Reveal } from '../../components/motion.js';
import type { PortalSummary } from '../pages/patient.js';
import { Async, Button, EmptyState, Notice, PageHead, Pill } from '../ui.js';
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
  /** Present only while the link is active, for its owner: the QR/link stay re-viewable until it ends. */
  token: string | null;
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

/** The QR holds only this link. The token after "#/share/" never reaches a server log because browsers do not send the fragment. */
export const shareUrl = (token: string, theme?: 'light' | 'dark') => `${window.location.origin}/#/share/${token}${theme ? `?t=${theme === 'dark' ? 'd' : 'l'}` : ''}`;

const QrImage: React.FC<{ value: string; label: string; size?: number }> = ({ value, label, size = 288 }) => {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let alive = true;
    void import('qrcode').then(async (mod) => {
      const url = await mod.toDataURL(value, { errorCorrectionLevel: 'M', margin: 2, width: size, color: { dark: '#182b36', light: '#ffffff' } });
      if (alive) setSrc(url);
    });
    return () => {
      alive = false;
    };
  }, [value, size]);
  return src ? <img className="hp-qr" src={src} width={size} height={size} alt={label} /> : <div className="hp-qr hp-qr--wait" aria-hidden="true" />;
};

/** How long an active link has left, in the largest sensible unit. */
const timeLeft = (iso: string, S: { leftMin: string; leftHours: string; leftDays: string }) => {
  const mins = Math.max(1, Math.round((new Date(iso).getTime() - Date.now()) / 60000));
  if (mins < 60) return fill(S.leftMin, { n: mins });
  if (mins < 2880) return fill(S.leftHours, { n: Math.round(mins / 60) });
  return fill(S.leftDays, { n: Math.round(mins / 1440) });
};

const copyText = async (text: string) => {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
};

/* ------------------------------------------------------------------ glass modal */

const GlassModal: React.FC<{ title: string; subtitle?: string; onClose: () => void; children: React.ReactNode }> = ({ title, subtitle, onClose, children }) => {
  const A = useA();
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', key);
    box.current?.querySelector<HTMLElement>('button, input')?.focus();
    return () => document.removeEventListener('keydown', key);
  }, [onClose]);
  return createPortal(
    <div className="hp-shm-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="hp-shm" role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <button type="button" className="hp-shm-x" aria-label={A.health.common.close} onClick={onClose}>
          <AppIcon name="close" size={16} />
        </button>
        <h2 className="hp-shm-title">{title}</h2>
        {subtitle && <p className="hp-shm-sub">{subtitle}</p>}
        {children}
      </div>
    </div>,
    document.body,
  );
};

/* ------------------------------------------------------------------ create dialog */

export const BASE_MIN = [15, 30, 60, 120];
export const CUSTOM_MIN = [180, 360, 720, 1080, 1440];

type CatKey = 'rx' | 'lab' | 'imaging' | 'other';
export const catOf = (d: VaultDoc): CatKey => (d.docType === 'prescription' ? 'rx' : d.docType === 'lab_report' ? 'lab' : d.docType === 'imaging_report' ? 'imaging' : 'other');
const CAT_ICON: Record<CatKey, IconName> = { rx: 'pill', lab: 'flask', imaging: 'pulse', other: 'documents' };

const NewShare: React.FC<{ presetPrep: string | null; navigate: (r: string) => void; onCreated: () => void; onClose: () => void }> = ({ presetPrep, navigate, onCreated, onClose }) => {
  const A = useA();
  const S = A.health.sharing;
  const { workspace } = useTheme();
  const preps = useApiData<Prep[]>('/api/prep?limit=50');
  // Every document, newest first (the vault list is already newest-first); categories scroll inside themselves.
  const docs = useApiData<VaultDoc[]>('/api/vault/documents?limit=100');
  const { run, pending } = useMutation();
  const [prepId, setPrepId] = useState<string | null>(presetPrep);
  const [docIds, setDocIds] = useState<string[] | null>(null);
  const [minutes, setMinutes] = useState(60);
  const [customOpen, setCustomOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [openCat, setOpenCat] = useState<CatKey | null>(null);
  const [search, setSearch] = useState<Partial<Record<CatKey, string>>>({});
  const [error, setError] = useMsgState();
  const [created, setCreated] = useState<{ id: string; token: string; label: string | null; expiresAt: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const approved = preps.state.status === 'ready' ? preps.state.data.filter((p) => p.status === 'approved') : [];
  const prep = approved.find((p) => p.id === (prepId ?? approved[0]?.id)) ?? null;
  const allDocs = useMemo(() => {
    const list = docs.state.status === 'ready' ? [...docs.state.data] : [];
    return list.sort((a, b) => (b.documentDate ?? b.createdAt).localeCompare(a.documentDate ?? a.createdAt));
  }, [docs.state]);

  // The documents the summary points at are pre-selected, but the person decides.
  const defaultDocs = useMemo(() => {
    const sec = prep?.content.sections.find((s) => s.key === 'documents');
    return sec?.included ? sec.items.map((i) => i.source.ref!).filter((id) => allDocs.some((d) => d.id === id)) : [];
  }, [prep, allDocs]);
  const chosenDocs = docIds ?? defaultDocs;
  const toggleDoc = (id: string) => setDocIds(chosenDocs.includes(id) ? chosenDocs.filter((x) => x !== id) : [...chosenDocs, id]);

  const durLabel = (m: number) =>
    m === 15 ? S.dur15 : m === 30 ? S.dur30 : m === 60 ? S.dur60 : m === 120 ? S.dur120 : fill(S.durH, { n: formatNum(A.lang, m / 60) });
  const isCustom = CUSTOM_MIN.includes(minutes);

  const create = async () => {
    if (!prep) return;
    setError('');
    const res = await run<{ id: string; token: string; label: string | null; expiresAt: string }>('/api/shares', 'POST', {
      confirm: true,
      prep_id: prep.id,
      expires_in_minutes: minutes,
      document_ids: chosenDocs,
      label: label.trim() || undefined,
    });
    if (!res.ok)
      return setError((X) =>
        res.error.status === 0 ? X.health.common.offline : res.error.code === 'PREP_OUTDATED' ? X.health.sharing.outdated : res.error.code === 'SHARE_ACTIVE_EXISTS' ? X.health.sharing.alreadyActive : X.health.sharing.failed,
      );
    setCreated(res.data);
    onCreated();
  };

  if (created) {
    const url = shareUrl(created.token, workspace.theme);
    return (
      <GlassModal title={S.successTitle} subtitle={S.successSub} onClose={onClose}>
        <div className="hp-shm-success">
          <div className="hp-qr-paper hp-shm-qr">
            <QrImage value={url} label={S.scan} size={248} />
          </div>
          <div className="hp-shm-badges">
            <span className="hp-sh-badge" data-tone="ok">
              {created.label ? <UserText text={created.label} /> : S.linkVisit} — {S.states.active}
            </span>
            <span className="hp-sh-badge" data-tone="warn">
              {fill(S.expiresAt, { date: formatDate(A.lang, created.expiresAt, true) })}
            </span>
          </div>
          <div className="hp-shm-copyrow">
            <span className="na-ltr" dir="ltr">
              {window.location.host}/#/share/{created.token.slice(0, 4)}…{created.token.slice(-2)}
            </span>
            <button
              type="button"
              className="hp-shm-copybtn"
              onClick={async () => setCopied(await copyText(url))}
            >
              {copied ? A.health.common.copied : S.copyLink}
            </button>
          </div>
          <p className="hp-shm-note">{S.staysNote}</p>
          <Button variant="primary" className="hp-shm-wide" onClick={onClose}>
            {S.done}
          </Button>
        </div>
      </GlassModal>
    );
  }

  const cats: Array<{ key: CatKey; name: string; docs: VaultDoc[] }> = (['rx', 'lab', 'imaging', 'other'] as CatKey[])
    .map((key) => ({
      key,
      name: key === 'rx' ? S.catRx : key === 'lab' ? S.catLab : key === 'imaging' ? S.catImaging : S.catOther,
      docs: allDocs.filter((d) => catOf(d) === key),
    }))
    .filter((c) => c.key !== 'other' || c.docs.length > 0);

  return (
    <GlassModal title={S.newTitle} subtitle={S.createSub} onClose={onClose}>
      <Async
        state={preps.state}
        onRetry={preps.reload}
        isEmpty={() => approved.length === 0}
        empty={<EmptyState title={S.noApproved} body={S.noApprovedBody} action={<Button variant="primary" onClick={() => navigate('patient/visits')}>{S.goPrepare}</Button>} />}
      >
        {() => (
          <div className="hp-shm-form">
            <div className="hp-shm-sec" style={{ animationDelay: '0ms' }}>
              <div className="hp-shm-summary">
                <span className="hp-sh-ico" aria-hidden="true">
                  <AppIcon name="stethoscope" size={22} />
                </span>
                <div className="hp-sh-body">
                  {approved.length > 1 ? (
                    <select className="na-select" aria-label={S.summary} value={prep?.id ?? ''} onChange={(e) => { setPrepId(e.target.value); setDocIds(null); }}>
                      {approved.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.content.reason || S.summary} — {formatDate(A.lang, p.updatedAt)}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <strong dir="auto">{prep?.content.reason ? <UserText text={prep.content.reason} /> : S.summary}</strong>
                  )}
                  {prep && <span className="hp-sh-sub">{fill(S.summaryApprovedRow, { date: formatDate(A.lang, prep.updatedAt) })}</span>}
                </div>
                <span className="hp-sh-badge" data-tone="ok">
                  {S.approvedBadge}
                </span>
              </div>
            </div>

            <div className="hp-shm-sec" style={{ animationDelay: '40ms' }}>
              <span className="hp-shm-label">{S.duration}</span>
              <div className="hp-shm-caps" role="radiogroup" aria-label={S.duration}>
                {BASE_MIN.map((m) => (
                  <button key={m} type="button" role="radio" aria-checked={minutes === m} className="hp-shm-cap" data-on={minutes === m || undefined} onClick={() => { setMinutes(m); setCustomOpen(false); }}>
                    {durLabel(m)}
                  </button>
                ))}
                <button
                  type="button"
                  role="radio"
                  aria-checked={isCustom}
                  aria-expanded={customOpen}
                  className="hp-shm-cap"
                  data-on={isCustom || undefined}
                  onClick={() => setCustomOpen((v) => !v)}
                >
                  {isCustom ? fill(S.durCustomChosen, { label: durLabel(minutes) }) : S.durCustom} <span aria-hidden="true">⌄</span>
                </button>
              </div>
              {customOpen && (
                <div className="hp-shm-custom">
                  <span className="hp-shm-custom-label">{S.customPick}</span>
                  <div className="hp-shm-caps hp-shm-caps--one">
                    {CUSTOM_MIN.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className="hp-shm-cap"
                        data-on={minutes === m || undefined}
                        onClick={() => {
                          setMinutes(m);
                          setCustomOpen(false);
                        }}
                      >
                        {durLabel(m)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="hp-shm-sec" style={{ animationDelay: '80ms' }}>
              <span className="hp-shm-label">{S.docsAttached}</span>
              <div className="hp-shm-cats">
                {cats.map((c) => {
                  const open = openCat === c.key;
                  const q = (search[c.key] ?? '').trim();
                  const shown = q ? c.docs.filter((d) => d.title.toLowerCase().includes(q.toLowerCase()) || (d.providerName ?? '').toLowerCase().includes(q.toLowerCase())) : c.docs;
                  const sel = c.docs.filter((d) => chosenDocs.includes(d.id)).length;
                  return (
                    <div key={c.key} className="hp-shm-cat" data-open={open || undefined}>
                      <button type="button" className="hp-shm-cathead" aria-expanded={open} onClick={() => setOpenCat(open ? null : c.key)}>
                        <span className="hp-sh-ico" aria-hidden="true">
                          <AppIcon name={CAT_ICON[c.key]} size={20} />
                        </span>
                        <span className="hp-sh-body">
                          <strong>{c.name}</strong>
                          <span className="hp-sh-sub">{fill(S.catCount, { n: formatNum(A.lang, c.docs.length) })}</span>
                        </span>
                        {sel > 0 && <span className="hp-shm-selcount">{fill(S.selectedCount, { n: formatNum(A.lang, sel) })}</span>}
                        <span className="hp-shm-chev" aria-hidden="true">
                          <AppIcon name="chevron" size={16} />
                        </span>
                      </button>
                      {open && (
                        <div className="hp-shm-catbody">
                          <div className="hp-shm-search">
                            <AppIcon name="search" size={15} />
                            <input
                              type="search"
                              value={search[c.key] ?? ''}
                              placeholder={fill(S.searchIn, { cat: c.name })}
                              aria-label={fill(S.searchIn, { cat: c.name })}
                              onChange={(e) => setSearch((v) => ({ ...v, [c.key]: e.target.value }))}
                            />
                            {q && (
                              <button type="button" aria-label={A.health.common.searchClear} onClick={() => setSearch((v) => ({ ...v, [c.key]: '' }))}>
                                <AppIcon name="close" size={14} />
                              </button>
                            )}
                          </div>
                          {q && <p className="hp-shm-results">{fill(S.searchResults, { n: formatNum(A.lang, shown.length), q, total: formatNum(A.lang, c.docs.length) })}</p>}
                          {shown.length === 0 ? (
                            <p className="hp-shm-results">{q ? fill(S.noSearchResults, { q }) : S.docsNone}</p>
                          ) : (
                            <ul className="hp-shm-doclist">
                              {shown.map((d) => {
                                const on = chosenDocs.includes(d.id);
                                return (
                                  <li key={d.id}>
                                    <button type="button" className="hp-shm-doc" data-on={on || undefined} aria-pressed={on} onClick={() => toggleDoc(d.id)}>
                                      <span className="hp-shm-check" aria-hidden="true">
                                        {on && <AppIcon name="check" size={13} />}
                                      </span>
                                      <span className="hp-sh-body">
                                        <span dir="auto">
                                          <UserText text={d.title} />
                                        </span>
                                        <span className="hp-sh-sub">
                                          {d.documentDate ? formatDate(A.lang, d.documentDate) : formatDate(A.lang, d.createdAt)}
                                          {d.providerName ? ` · ${d.providerName}` : ''}
                                        </span>
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ul>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="hp-shm-sec" style={{ animationDelay: '120ms' }}>
              <label className="hp-shm-label" htmlFor="sh-label">
                {S.label}
              </label>
              <input id="sh-label" className="na-input" dir="auto" maxLength={120} placeholder={S.labelPlaceholder} value={label} onChange={(e) => setLabel(e.target.value)} />
            </div>

            {error && (
              <Notice tone="danger" icon="alert" live>
                {error}
              </Notice>
            )}
            <div className="hp-shm-actions">
              <Button variant="primary" className="hp-shm-wide" disabled={pending || !prep} onClick={() => void create()}>
                {pending ? S.creating : S.createBtn}
              </Button>
              <Button variant="quiet" disabled={pending} onClick={onClose}>
                {A.health.common.cancel}
              </Button>
            </div>
          </div>
        )}
      </Async>
    </GlassModal>
  );
};

/* ------------------------------------------------------------------ active card */

const ActiveCard: React.FC<{ s: Share; onRevoke: (s: Share) => void }> = ({ s, onRevoke }) => {
  const A = useA();
  const S = A.health.sharing;
  const { workspace } = useTheme();
  const [copied, setCopied] = useState(false);
  const url = s.token ? shareUrl(s.token, workspace.theme) : null;
  return (
    <Reveal as="div" y={10} className="hp-sh-activecard">
      {url && (
        <div className="hp-qr-paper hp-sh-activeqr">
          <QrImage value={url} label={S.scan} size={144} />
        </div>
      )}
      <div className="hp-sh-body">
        <div className="hp-sh-top">
          <strong dir="auto">
            {S.linkVisit}
            {s.label ? (
              <>
                {' — '}
                <UserText text={s.label} />
              </>
            ) : null}
          </strong>
          <span className="hp-sh-badge" data-tone="ok">
            {S.states.active}
          </span>
        </div>
        <span className="hp-sh-sub">{fill(S.createdOn, { date: formatDate(A.lang, s.createdAt, true) })}</span>
        <span className="hp-sh-sub">
          {fill(S.expiresAt, { date: formatDate(A.lang, s.expiresAt, true) })}{' '}
          <span className="hp-sh-badge" data-tone="warn">
            {fill(S.leftSoon, { left: timeLeft(s.expiresAt, S) })}
          </span>
        </span>
        <span className="hp-sh-facts">
          <span>{s.viewCount > 0 ? fill(S.opens, { n: formatNum(A.lang, s.viewCount) }) : S.neverOpened}</span>
          {s.lastViewedAt && <span>{fill(S.lastOpened, { date: formatDate(A.lang, s.lastViewedAt, true) })}</span>}
          {s.documentCount > 0 && <span>{fill(S.docsCount, { n: formatNum(A.lang, s.documentCount) })}</span>}
        </span>
      </div>
      <div className="hp-sh-act hp-sh-act--col">
        {url && (
          <Button small onClick={async () => setCopied(await copyText(url))}>
            {copied ? A.health.common.copied : S.copyLink}
          </Button>
        )}
        <Button small variant="danger" onClick={() => onRevoke(s)}>
          {S.revoke}
        </Button>
      </div>
    </Reveal>
  );
};

/* ------------------------------------------------------------------ access log */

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
const LOG_SHORT: Record<string, string> = { view: 'opened', document: 'opened', created: 'created', expired: 'expired', revoked: 'revoked', denied_expired: 'denied', denied_revoked: 'denied' };

export const PatientSharing: React.FC<{ navigate: (r: string) => void }> = ({ navigate }) => {
  const A = useA();
  const S = A.health.sharing;
  const [version, setVersion] = useState(0);
  const shares = useApiData<Share[]>(`/api/shares?v=${version}`);
  const log = useApiData<LogEvent[]>(`/api/shares/access-log?v=${version}`);
  const preps = useApiData<Prep[]>('/api/prep?limit=50');
  const summary = useApiData<PortalSummary>('/api/portal/summary');
  // Emergency-card status (settings PR #124); until it merges the endpoint may 404 — row degrades to "not set up".
  const emergency = useApiData<{ active: boolean; issuedAt: string | null }>('/api/account/emergency-card');
  const emergencyCard = emergency.state.status === 'ready' ? emergency.state.data : null;
  const [revoking, setRevoking] = useState<Share | null>(null);
  const [logFilter, setLogFilter] = useState<LogFilter>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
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
  // One active link at most; expired/revoked live only in the access log below.
  const active = list.find((x) => x.state === 'active') ?? null;
  const totalOpens = list.reduce((n, x) => n + x.viewCount, 0);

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
  const visibleLog = logOpen ? shownLog : shownLog.slice(0, 5);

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
      <PageHead title={S.title} subtitle={S.subtitle} />
      <div className="hp-sh">
        {creating && <NewShare presetPrep={preset} navigate={navigate} onCreated={() => setVersion((v) => v + 1)} onClose={() => setCreating(false)} />}
        <Async state={shares.state} onRetry={shares.reload}>
          {() => (
            <>
              <p className="hp-sh-status" data-on={!!active || undefined} role="status">
                <span className="hp-sh-dot" aria-hidden="true" />
                <strong>{active ? fill(S.statusOne, { left: timeLeft(active.expiresAt, S) }) : S.statusNone}</strong>
                {totalOpens > 0 && <span className="hp-sh-status-opens">{fill(S.statusOpens, { n: formatNum(A.lang, totalOpens) })}</span>}
              </p>

              <section aria-labelledby="sh-summary">
                <div className="hp-sh-sechead hp-sh-sechead--start">
                  <h2 id="sh-summary">{S.summaryTitle}</h2>
                  {latestPrep && <Pill tone={approvedPrep ? 'ok' : 'warn'}>{approvedPrep ? S.summaryReady : S.summaryDraft}</Pill>}
                </div>
                <div className="hp-sh-panel hp-sh-panel--ico">
                  <span className="hp-sh-ico hp-sh-ico--accent" aria-hidden="true">
                    <AppIcon name="stethoscope" size={24} />
                  </span>
                  <div className="hp-sh-body">
                    <strong dir="auto">
                      {latestPrep
                        ? identityData
                          ? fill(S.summaryOf, { name: A.lang === 'ar' ? identityData.full_name_ar || identityData.full_name_en : identityData.full_name_en || identityData.full_name_ar })
                          : latestPrep.content.reason
                            ? <UserText text={latestPrep.content.reason} />
                            : S.summaryTitle
                        : S.summaryNone}
                    </strong>
                    {latestPrep && (
                      <span className="hp-sh-sub">
                        {fill(S.summaryUpdated, { date: formatDate(A.lang, latestPrep.updatedAt, true) })} — {S.summaryContents}
                      </span>
                    )}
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
                  <h2 id="sh-active">{S.activeOneTitle}</h2>
                </div>
                {active ? (
                  <ActiveCard s={active} onRevoke={setRevoking} />
                ) : (
                  /* Approved empty state (mockup 3): one solid card, everything centred, the
                     create button inside the card — never in the section head. */
                  <div className="hp-sh-empty">
                    <span className="hp-sh-empty-ico" aria-hidden="true">
                      <AppIcon name="link" size={36} />
                    </span>
                    <h3 className="hp-sh-empty-title">{S.noActive}</h3>
                    <p className="hp-sh-empty-body">{S.noActiveBody}</p>
                    <Button variant="primary" icon="plus" onClick={() => setCreating(true)}>
                      {S.createLink}
                    </Button>
                  </div>
                )}
              </section>

              <section aria-labelledby="sh-emergency">
                <div className="hp-sh-sechead">
                  <h2 id="sh-emergency">{S.emergencyTitle}</h2>
                </div>
                <div className="hp-sh-panel hp-sh-panel--ico">
                  <span className="hp-sh-sos" aria-hidden="true">
                    SOS
                  </span>
                  <div className="hp-sh-body">
                    <strong>{emergencyCard?.active ? S.emergencyActive : S.emergencyInactive}</strong>
                    <span className="hp-sh-sub">
                      {S.emergencyBody}
                      {emergencyCard?.active && emergencyCard.issuedAt ? ` ${fill(S.emergencyIssued, { date: formatDate(A.lang, emergencyCard.issuedAt) })}` : ''}
                    </span>
                  </div>
                  <div className="hp-sh-act hp-sh-emergency-act">
                    <span className="hp-sh-badge" data-tone={emergencyCard?.active ? 'ok' : 'muted'}>
                      {emergencyCard?.active ? S.emergencyBadge : S.emergencyBadgeOff}
                    </span>
                    <Button small onClick={() => navigate('patient/settings?tab=privacy')}>
                      {S.emergencyManage}
                    </Button>
                  </div>
                </div>
              </section>

              <section aria-labelledby="sh-log">
                <div className="hp-sh-sechead">
                  <h2 id="sh-log">{S.logTitle}</h2>
                  <div className="na-row">
                    <button
                      type="button"
                      className="hp-sh-logfilter"
                      aria-label={A.health.common.filters}
                      aria-expanded={filterOpen}
                      data-on={logFilter !== 'all' || undefined}
                      onClick={() => setFilterOpen((v) => !v)}
                    >
                      <AppIcon name="settings" size={17} />
                      {logFilter !== 'all' && <span className="hp-sh-logfilter-badge">{formatNum(A.lang, 1)}</span>}
                    </button>
                    <Button small disabled={shownLog.length === 0} onClick={downloadLog}>
                      {S.logDownload}
                    </Button>
                  </div>
                </div>
                <div className="hp-sh-logrect">
                  {filterOpen && (
                    <div className="hp-sh-logfilters" role="group" aria-label={S.logFilterLabel}>
                      {([['all', S.logAll], ['opened', S.logOpened], ['ended', S.logEnded]] as [LogFilter, string][]).map(([k, t]) => (
                        <button key={k} type="button" className="na-chip" aria-pressed={logFilter === k} onClick={() => setLogFilter(k)}>
                          {t}
                        </button>
                      ))}
                    </div>
                  )}
                  <Async state={log.state} onRetry={log.reload} isEmpty={() => shownLog.length === 0} empty={<EmptyState title={S.logEmpty} />}>
                    {() => (
                      <>
                        <div className="hp-sh-logcols" aria-hidden="true">
                          <span>{S.logColEvent}</span>
                          <span>{S.logColType}</span>
                          <span>{S.logColStatus}</span>
                        </div>
                        <ol className="hp-sh-logrows">
                          {visibleLog.map((e) => (
                            <li key={e.id} className="hp-sh-logrow">
                              <div className="hp-sh-body">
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
                                  {formatDate(A.lang, e.occurredAt, true)}
                                  {e.device ? ` · ${(S.devices as Record<string, string>)[e.device] ?? e.device}` : ''}
                                  {e.deviceMark ? <bdi dir="ltr"> · #{e.deviceMark}</bdi> : null}
                                </span>
                              </div>
                              <span className="hp-sh-logtype">{S.logTypeVisit}</span>
                              <span className="hp-sh-badge" data-tone={LOG_TONE[e.event] ?? 'muted'}>
                                {(S.logBadge as Record<string, string>)[LOG_SHORT[e.event] ?? 'created'] ?? e.event}
                              </span>
                            </li>
                          ))}
                        </ol>
                        {shownLog.length > 5 && (
                          <div className="hp-sh-logmore">
                            <button type="button" className="hp-sh-logmore-btn" aria-expanded={logOpen} onClick={() => setLogOpen((v) => !v)}>
                              {logOpen ? S.logShowLess : S.logShowMore} <span aria-hidden="true">{logOpen ? '⌃' : '⌄'}</span>
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </Async>
                </div>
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
      <Toast toast={toast} onClose={hide} />
    </>
  );
};
