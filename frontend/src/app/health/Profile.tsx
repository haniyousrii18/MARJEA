import React, { useState } from 'react';
import { UserText, useUserTextString } from '../translate/UserText.js';
import { useApiData, useMutation } from '../api.js';
import { fill, formatDate, formatNum } from '../format.js';
import { Timeline } from '../record/Timeline.js';
import { SummaryView, type PortalSummary } from '../pages/patient.js';
import { Async, Button, Card, Drawer, EmptyState, PageHead, Pill, Select } from '../ui.js';
import { AppIcon, type IconName } from '../AppIcons.js';
import { Reveal } from '../../components/motion.js';
import { useA } from '../useA.js';
import { cleanQuery } from '../search/normalize.js';
import { useSearch } from '../search/useSearch.js';
import { FloatingFilter, type FilterGroup } from './FloatingFilter.js';
import { docGroup, type DocGroup } from './docGroups.js';
import type { VaultDoc } from './Vault.js';
import { ENTRY_KINDS, EntryForm, type Entry, type EntryKind } from './forms.js';
import { MenuButton } from './MenuButton.js';
import { ConfirmDialog, SourceLine, Toast, useToast } from './kit.js';

type Tab = EntryKind | 'clinicians';

const KIND_ICON: Record<Tab, IconName> = { condition: 'pulse', medication: 'pill', allergy: 'alert', procedure: 'scroll', measurement: 'chart', visit: 'visit', clinicians: 'users' };
const SEV_TONE = { mild: 'info', moderate: 'warn', severe: 'danger' } as const;
const dateOf = (e: Entry) => (e.kind === 'condition' || e.kind === 'medication' ? e.startDate : e.eventDate) ?? e.createdAt.slice(0, 10);

/** One health fact: what it is, the few details that matter, and where it came from as a quiet line. */
const EntryRow: React.FC<{ e: Entry; index: number; onEdit: () => void; onDelete: () => void }> = ({ e, index, onEdit, onDelete }) => {
  const A = useA();
  const titleText = useUserTextString(e.title);
  const H = A.health.profile;
  const date = e.kind === 'condition' || e.kind === 'medication' ? e.startDate : e.eventDate;
  const status = e.kind === 'condition' || e.kind === 'medication' ? (e.status === 'past' ? H.fields.past[e.kind] : H.fields.active[e.kind]) : null;
  // Typed text is translated piece by piece (a joined string mixing two languages is never translated); labels from the app are plain.
  const details: React.ReactNode[] = [
    e.dose && <UserText key="dose" text={e.dose} />,
    e.frequency && <UserText key="freq" text={e.frequency} />,
    e.reaction && <UserText key="reaction" text={e.reaction} />,
    e.value ? <bdi key="value" dir="ltr">{`${e.value}${e.unit ? ` ${e.unit}` : ''}`}</bdi> : null,
    e.providerName && <UserText key="provider" text={e.providerName} />,
    e.severity && H.fields.sev[e.severity],
    status,
  ].filter(Boolean);
  return (
    <Reveal as="li" y={10} i={index % 4} className="hp-entry hp-pf-card" data-kind={e.kind} data-past={e.status === 'past' || undefined}>
      <span className="hp-pf-ico" aria-hidden="true">
        <AppIcon name={KIND_ICON[e.kind]} size={22} />
      </span>
      <div className="hp-entry-main">
        <strong className="hp-entry-title" dir="auto">
          <UserText text={e.title} />
        </strong>
        {details.length > 0 && (
          <span className="hp-pf-details">
            {details.map((d, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span aria-hidden="true"> · </span>}
                {d}
              </React.Fragment>
            ))}
          </span>
        )}
        {e.notes && (
          <span className="na-muted">
            <UserText text={e.notes} />
          </span>
        )}
        <SourceLine origin={e.source} confirmed={e.reviewStatus === 'confirmed'} date={date ? (e.kind === 'condition' ? fill(H.since, { date: formatDate(A.lang, date) }) : formatDate(A.lang, date)) : undefined} />
      </div>
      <MenuButton
        label={`${H.entryMenu}: ${titleText}`}
        items={[
          { label: A.health.common.edit, onSelect: onEdit },
          { label: A.health.common.remove, onSelect: onDelete, danger: true },
        ]}
      />
    </Reveal>
  );
};

type EntrySort = 'newest' | 'oldest' | 'name' | 'best';

export const EntryList: React.FC<{ kind: EntryKind; lead?: { groups: FilterGroup[]; badge: number; onReset: () => void }; version: number; adding: boolean; onAddClose: () => void; onAdd: () => void; onChanged: () => void; toast: ReturnType<typeof useToast>['show'] }> = ({ kind, lead, version, adding, onAddClose, onAdd, onChanged, toast }) => {
  const A = useA();
  const H = A.health.profile;
  const list = useApiData<Entry[]>(`/api/record/entries?kind=${kind}&v=${version}`);
  const { run } = useMutation();
  const [editing, setEditing] = useState<Entry | null>(null);
  const [asking, setAsking] = useState<Entry | null>(null);
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<EntrySort | null>(null);
  // Typing a search ranks by relevance until the person chooses another order.
  const search = useSearch({ types: [kind], limit: 200 });
  const typed = cleanQuery(q);
  const [scope, setScope] = useState<'all' | 'active' | 'past'>('all');
  const L = H.lib;
  const hasStatus = kind === 'condition' || kind === 'medication';

  const doDelete = async (e: Entry) => {
    setAsking(null);
    const res = await run(`/api/record/entries/${e.id}`, 'DELETE');
    if (!res.ok) return toast({ text: A.health.common.failed, tone: 'danger' });
    onChanged();
    toast({
      text: A.health.common.deleted,
      undo: async () => {
        await run(`/api/record/entries/${e.id}/restore`, 'POST');
        onChanged();
      },
    });
  };

  return (
    <>
      <Async
        state={list.state}
        onRetry={list.reload}
        isEmpty={(d) => d.length === 0}
        empty={
          <EmptyState
            title={H.empty[kind]}
            body={H.emptyBody}
            action={
              <Button variant="primary" icon="plus" onClick={onAdd}>
                {H.add[kind]}
              </Button>
            }
          />
        }
      >
        {(items) => {
          const needle = typed.toLowerCase();
          // The server finds matches in either language (stored text, saved translations, spelling variants, small typos);
          // the plain filter below is only the fallback for one letter or when search is unavailable.
          const ranked = needle.length >= 2 && search.state.status !== 'error' && search.state.status !== 'idle' ? new Map(search.state.hits.map((h, i) => [h.id, i])) : null;
          const sort: EntrySort = picked ?? (ranked ? 'best' : 'newest');
          const shown = items
            .filter((e) => (scope === 'all' || !hasStatus ? true : (e.status ?? 'active') === scope))
            .filter((e) => (ranked ? ranked.has(e.id) : !needle || [e.title, e.dose, e.frequency, e.reaction, e.providerName, e.notes, e.value].some((t) => t?.toLowerCase().includes(needle))))
            .sort((a, b) =>
              sort === 'best' && ranked ? (ranked.get(a.id) ?? 0) - (ranked.get(b.id) ?? 0) : sort === 'name' ? a.title.localeCompare(b.title, A.lang) : sort === 'oldest' ? dateOf(a).localeCompare(dateOf(b)) : dateOf(b).localeCompare(dateOf(a)),
            );
          const filtered = !!needle || scope !== 'all';
          return (
            <div className="hp-pf">
              {items.length > 1 && (
                <div className="hp-pf-bar">
                  <div className="hp-lib-search" role="search">
                    <label className="hp-visually-hidden" htmlFor={`pf-q-${kind}`}>
                      {L.search}
                    </label>
                    <AppIcon name="search" size={19} className="hp-lib-search-icon" />
                    <input id={`pf-q-${kind}`} type="search" dir="auto" value={q} placeholder={L.searchPh} onChange={(e) => { setQ(e.target.value); search.setQuery(e.target.value); }} />
                    {q && (
                      <button type="button" className="hp-lib-clear" aria-label={A.health.common.searchClear} onClick={() => { setQ(''); search.reset(); }}>
                        <AppIcon name="close" size={16} />
                      </button>
                    )}
                  </div>
                </div>
              )}
              {(items.length > 1 || lead) && (
                <FloatingFilter
                  label={A.health.common.filters}
                  resetLabel={A.health.common.clearAll}
                  badge={(scope !== 'all' ? 1 : 0) + (picked ? 1 : 0) + (lead?.badge ?? 0)}
                  onReset={() => { setScope('all'); setPicked(null); lead?.onReset(); }}
                  groups={[
                    ...(lead?.groups ?? []),
                    ...(hasStatus && items.length > 1
                      ? [
                          {
                            id: 'status',
                            label: H.fields.status,
                            icon: 'checks' as const,
                            active: scope !== 'all',
                            content: (
                              <div className="na-chips">
                                {(['all', 'active', 'past'] as const).map((k) => (
                                  <button key={k} type="button" className="na-chip" aria-pressed={scope === k} onClick={() => setScope(k)}>
                                    {k === 'all' ? L.all : H.fields[k][kind as 'condition' | 'medication']}
                                    {' '}
                                    <b>{formatNum(A.lang, k === 'all' ? items.length : items.filter((e) => (e.status ?? 'active') === k).length)}</b>
                                  </button>
                                ))}
                              </div>
                            ),
                          },
                        ]
                      : []),
                    ...(items.length > 1 ? [{
                      id: 'sort',
                      label: L.sortLabel,
                      icon: 'list' as const,
                      active: !!picked,
                      content: (
                        <div className="na-chips">
                          {([...(ranked ? (['best'] as const) : []), 'newest', 'oldest', 'name'] as EntrySort[]).map((k) => (
                            <button key={k} type="button" className="na-chip" aria-pressed={sort === k} onClick={() => setPicked(k)}>
                              {L[k]}
                            </button>
                          ))}
                        </div>
                      ),
                    }] : []),
                  ]}
                />
              )}
              <p className="hp-lib-count" role="status">
                <span>{filtered ? fill(L.countOf, { n: shown.length, total: items.length }) : fill(L.count, { n: shown.length })}</span>
                {filtered && (
                  <button type="button" className="hp-lib-reset" onClick={() => { setQ(''); search.reset(); setScope('all'); setPicked(null); }}>
                    {L.clear}
                  </button>
                )}
              </p>
              {shown.length === 0 ? (
                <EmptyState title={L.noMatch} />
              ) : (
                <ul className="hp-entries hp-pf-list">
                  {shown.map((e, i) => (
                    <EntryRow key={e.id} e={e} index={i} onEdit={() => setEditing(e)} onDelete={() => setAsking(e)} />
                  ))}
                </ul>
              )}
            </div>
          );
        }}
      </Async>
      {(adding || editing) && (
        <Drawer title={editing ? H.editTitle[kind] : H.newTitle[kind]} onClose={() => (editing ? setEditing(null) : onAddClose())}>
          <EntryForm
            kind={kind}
            initial={editing ?? undefined}
            onCancel={() => (editing ? setEditing(null) : onAddClose())}
            onSaved={() => {
              setEditing(null);
              onAddClose();
              onChanged();
              toast({ text: A.health.common.saved });
            }}
          />
        </Drawer>
      )}
      {asking && <ConfirmDialog title={A.health.common.deleteTitle} body={A.health.common.deleteBody} confirmLabel={A.health.common.remove} danger onConfirm={() => void doDelete(asking)} onClose={() => setAsking(null)} />}
    </>
  );
};

type Group = 'meds' | 'tests' | 'reports' | 'other';
type Src = EntryKind | 'clinicians' | 'docs';
// The file is four groups; each one gathers the stored kinds (and, where it fits, documents) that belong to it.
const GROUPS: Record<Group, Src[]> = { meds: ['medication', 'visit'], tests: ['measurement', 'docs'], reports: ['docs'], other: ['condition', 'allergy', 'procedure', 'clinicians', 'docs'] };
const GROUP_ICON: Record<Group, IconName> = { meds: 'pill', tests: 'flask', reports: 'scroll', other: 'list' };
const DOC_OF: Record<Group, DocGroup> = { meds: 'other', tests: 'tests', reports: 'reports', other: 'other' };

const DocRows: React.FC<{ group: Group; lead: FilterGroup[]; onReset: () => void; badge: number; navigate: (r: string) => void }> = ({ group, lead, onReset, badge, navigate }) => {
  const A = useA();
  const H = A.health.profile;
  const docs = useApiData<VaultDoc[]>('/api/vault/documents?limit=100');
  return (
    <div className="hp-pf">
      {lead.length > 0 && <FloatingFilter label={A.health.common.filters} resetLabel={A.health.common.clearAll} badge={badge} onReset={onReset} groups={lead} />}
      <Async state={docs.state} onRetry={docs.reload}>
        {(all) => {
          const list = all.filter((d) => docGroup(d.docType) === DOC_OF[group]);
          return list.length === 0 ? (
            <EmptyState title={H.docsEmpty} />
          ) : (
            <ul className="hp-entries hp-pf-list">
              {list.map((d) => (
                <li key={d.id} className="hp-entry hp-pf-card hp-pf-doc">
                  <div>
                    <strong dir="auto">{d.title}</strong>
                    <span className="na-muted">
                      {(A.health.vault.types as Record<string, string>)[d.docType ?? 'other']} · {formatDate(A.lang, d.documentDate ?? d.createdAt.slice(0, 10))}
                    </span>
                  </div>
                  <Button small variant="quiet" onClick={() => navigate('patient/documents')}>
                    {H.openInDocs}
                  </Button>
                </li>
              ))}
            </ul>
          );
        }}
      </Async>
    </div>
  );
};

// `fromLink`: opened from a link elsewhere (the home page's «all measurements»), so Back returns to where the person came from.
const ProfileSection: React.FC<{ navigate: (r: string) => void; group: Group; initialSrc?: EntryKind | null; openAdd?: boolean; fromLink?: boolean }> = ({ navigate, group, initialSrc, openAdd, fromLink }) => {
  const A = useA();
  const H = A.health.profile;
  const [src, setSrc] = useState<Src>(() => initialSrc ?? GROUPS[group][0]);
  const [version, setVersion] = useState(0);
  const [adding, setAdding] = useState(() => !!openAdd);
  const { toast, show, hide } = useToast();
  const summary = useApiData<PortalSummary>(src === 'clinicians' ? '/api/portal/summary' : null);

  const sources = GROUPS[group];
  const srcName = (x: Src) => (x === 'docs' ? H.fromDocs : H.tabs[x]);
  const leadGroups: FilterGroup[] =
    sources.length > 1
      ? [
          {
            id: 'src',
            label: A.common.filters.type,
            icon: 'list',
            active: src !== sources[0],
            content: (
              <div className="na-chips">
                {sources.map((x) => (
                  <button key={x} type="button" className="na-chip" aria-pressed={src === x} onClick={() => { setSrc(x); setAdding(false); }}>
                    {srcName(x)}
                  </button>
                ))}
              </div>
            ),
          },
        ]
      : [];
  const leadBadge = src !== sources[0] ? 1 : 0;
  const resetLead = () => setSrc(sources[0]);
  const entryKind = src !== 'docs' && src !== 'clinicians' ? src : null;

  return (
    <>
      <PageHead
        title={H.groups[group]}
        subtitle={H.groupHint[group]}
        back={{ label: A.health.common.back, onClick: () => (fromLink && window.history.length > 1 ? window.history.back() : navigate('patient/profile')) }}
        actions={
          entryKind ? (
            <Button variant="primary" icon="plus" onClick={() => setAdding(true)}>
              {H.add[entryKind]}
            </Button>
          ) : src === 'docs' ? (
            <Button variant="primary" icon="plus" onClick={() => navigate('patient/documents?new=1')}>
              {A.health.home.addDocument}
            </Button>
          ) : undefined
        }
      />
      {src === 'clinicians' ? (
        <div className="hp-stack">
          <FloatingFilter label={A.health.common.filters} resetLabel={A.health.common.clearAll} badge={leadBadge} onReset={resetLead} groups={leadGroups} />
          <p className="na-muted">{H.clinicianNote}</p>
          <Async state={summary.state} onRetry={summary.reload}>
            {(s) => <SummaryView s={s} />}
          </Async>
          <Card title={A.nav.items.patientMedications}>
            <Timeline endpoint="/api/portal/timeline" audience="patient" types={['prescription']} pageSize={10} />
          </Card>
        </div>
      ) : src === 'docs' ? (
        <DocRows group={group} lead={leadGroups} badge={leadBadge} onReset={resetLead} navigate={navigate} />
      ) : (
        <EntryList key={src} kind={src} lead={{ groups: leadGroups, badge: leadBadge, onReset: resetLead }} version={version} adding={adding} onAdd={() => setAdding(true)} onAddClose={() => setAdding(false)} onChanged={() => setVersion((v) => v + 1)} toast={show} />
      )}
      <Toast toast={toast} onClose={hide} />
    </>
  );
};

const useCount = (kind: EntryKind) => {
  const r = useApiData<Entry[]>(`/api/record/entries?kind=${kind}`);
  return r.state.status === 'ready' ? r.state.data.length : null;
};

interface AccountContact {
  patient?: { phone: string | null; email: string | null; emergency_contact_name: string | null; emergency_contact_phone: string | null } | null;
}

/** The identity card: who the file belongs to, from the portal summary and the account's contact details. Fields the API does not hold read "not recorded". */
const PatientCard: React.FC<{ navigate: (r: string) => void }> = ({ navigate }) => {
  const A = useA();
  const H = A.health.profile;
  const C = H.card;
  const summary = useApiData<PortalSummary>('/api/portal/summary');
  const account = useApiData<AccountContact>('/api/account');
  if (summary.state.status !== 'ready') return null;
  const p = summary.state.data.profile;
  const c = account.state.status === 'ready' ? account.state.data.patient : null;
  const name = (A.lang === 'ar' ? p.full_name_ar || p.full_name_en : p.full_name_en || p.full_name_ar) ?? '';
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join(' ');
  const age = p.date_of_birth ? Math.max(0, Math.floor((Date.now() - new Date(p.date_of_birth).getTime()) / 31557600000)) : null;
  const none = A.common.states.notRecorded;
  const cells: Array<{ key: string; icon: IconName; label: string; value: React.ReactNode; strong?: boolean }> = [
    { key: 'address', icon: 'building', label: C.address, value: none },
    { key: 'phones', icon: 'message', label: C.phones, value: c?.phone ? <bdi className="na-ltr">{c.phone}</bdi> : none },
    { key: 'blood', icon: 'pulse', label: C.blood, value: p.blood_type ? <bdi className="na-ltr">{p.blood_type}</bdi> : none, strong: true },
    { key: 'emergency', icon: 'alert', label: C.emergency, value: c?.emergency_contact_name ? <>{c.emergency_contact_name}{c.emergency_contact_phone ? <> · <bdi className="na-ltr">{c.emergency_contact_phone}</bdi></> : null}</> : none },
    { key: 'insurance', icon: 'shield', label: C.insurance, value: none },
    { key: 'weight', icon: 'chart', label: C.weight, value: none },
  ];
  return (
    <section className="hp-pf-card-id" aria-label={name}>
      <div className="hp-pf-ident">
        <span className="hp-pf-avatar" aria-hidden="true">{initials}</span>
        <h2 dir="auto">{name}</h2>
        <p className="na-muted">
          {age !== null ? fill(C.age, { n: age }) : ''}
          {p.date_of_birth ? `${age !== null ? ' · ' : ''}${formatDate(A.lang, p.date_of_birth)}` : ''}
        </p>
        <Button small variant="quiet" onClick={() => navigate('patient/settings?tab=contact')}>
          {C.edit}
        </Button>
      </div>
      <dl className="hp-pf-cells">
        {cells.map((x) => (
          <div key={x.key} className="hp-pf-cell" data-empty={x.value === none || undefined}>
            <dt>
              <AppIcon name={x.icon} size={15} />
              {x.label}
            </dt>
            <dd data-strong={x.strong || undefined}>{x.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

/** The file's front page: the identity card, then the four sections as doors into their own pages. */
export const PatientProfile: React.FC<{ navigate: (r: string) => void; group?: Group }> = ({ navigate, group }) => {
  const A = useA();
  const H = A.health.profile;
  const hash = window.location.hash;
  // Links from Home (?tab=visit|measurement|medication, optionally &new=1) open the section that holds that kind.
  const deep = (/[?&]tab=(visit|measurement|medication)/.exec(hash)?.[1] ?? null) as EntryKind | null;
  const med = useCount('medication');
  const visit = useCount('visit');
  const meas = useCount('measurement');
  const cond = useCount('condition');
  const alg = useCount('allergy');
  const proc = useCount('procedure');
  const docs = useApiData<VaultDoc[]>('/api/vault/documents?limit=100');
  if (group) return <ProfileSection key={group} navigate={navigate} group={group} />;
  if (deep) return <ProfileSection navigate={navigate} group={deep === 'measurement' ? 'tests' : 'meds'} initialSrc={deep} openAdd={/[?&]new=1/.test(hash)} fromLink />;
  const d = (g: DocGroup) => (docs.state.status === 'ready' ? docs.state.data.filter((x) => docGroup(x.docType) === g).length : 0);
  const sum = (...n: Array<number | null>) => n.reduce<number>((a, b) => a + (b ?? 0), 0);
  const counts: Record<Group, number> = { meds: sum(med, visit), tests: sum(meas) + d('tests'), reports: d('reports'), other: sum(cond, alg, proc) + d('other') };
  return (
    <>
      <PageHead
        title={H.title}
        subtitle={H.subtitle}
        actions={
          <Button variant="primary" icon="plus" onClick={() => navigate('patient/documents?new=1')}>
            {A.health.home.addDocument}
          </Button>
        }
      />
      <PatientCard navigate={navigate} />
      <h2 className="hp-pf-sections-h">{H.card.sections}</h2>
      <ul className="hp-pf-doors">
        {(Object.keys(GROUPS) as Group[]).map((g, i) => (
          <Reveal as="li" key={g} y={12} i={i}>
            <button type="button" className="hp-pf-door" onClick={() => navigate(`patient/profile/${g}`)}>
              <span className="hp-pf-door-ico" aria-hidden="true">
                <AppIcon name={GROUP_ICON[g]} size={22} />
              </span>
              <span className="hp-pf-door-text">
                <strong>{H.groups[g]}</strong>
                <span className="na-muted">{H.groupHint[g]}</span>
              </span>
              <span className="hp-pf-door-n">{formatNum(A.lang, counts[g])}</span>
              <AppIcon name="chevron" size={16} className="hp-pf-door-go" />
            </button>
          </Reveal>
        ))}
      </ul>
    </>
  );
};
