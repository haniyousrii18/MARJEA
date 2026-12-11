import React, { useCallback, useEffect, useRef, useState } from 'react';
import { validationMessage } from '../errors.js';
import { useAuth } from '../../context/AuthContext.js';
import { useLang } from '../../context/LangContext.js';
import { useTheme, type FontSize, type ThemePreference } from '../../context/ThemeContext.js';
import { useApiData, useMutation } from '../api.js';
import { fill, formatDate, localDigits } from '../format.js';
import type { AppRole } from '../nav.js';
import { AppIcon, type IconName } from '../AppIcons.js';
import { Async, Button, Dialog, Field, Notice, PageHead, Pill, Select } from '../ui.js';
import { PrivacySection } from '../health/PrivacyPanel.js';
import { useA } from '../useA.js';
import { useMsg, type Msg } from '../useMsg.js';
import pkg from '../../../package.json';

/**
 * Settings, reorganized into seven tabs: account, my health data, privacy & sharing, security, notifications,
 * appearance & language, and about the app. Every control either saves to the server (the API acts on the
 * signed-in account only) or is labelled "this device". Nothing is shown that does not work: the emergency
 * card arrives in a later change, so it is not here yet, and push notifications are
 * marked "coming soon" because there is no push infrastructure.
 */

interface NotificationPreferences {
  visitReminders: boolean;
  medicationReminders: boolean;
  measurementReminders: boolean;
  emailReminders: boolean;
}

interface AccountData {
  id: string;
  email: string;
  fullNameAr: string;
  fullNameEn: string;
  phone: string | null;
  isPatient: boolean;
  nameEditable: boolean;
  nameChangedAt: string | null;
  /** When the name may next be changed; null when it may be changed now. */
  nameLockedUntil: string | null;
  nameLockDays: number;
  emailVerified: boolean;
  googleLinked: boolean;
  hasPassword: boolean;
  lastSignInAt: string | null;
  notificationPreferences: NotificationPreferences;
  patient: {
    phone: string;
    email: string | null;
    emergency_contact_name: string | null;
    emergency_contact_phone: string | null;
    date_of_birth: string | null;
    blood_type: string | null;
    height_cm: number | null;
    weight_kg: number | null;
  } | null;
}

type Flash = { tone: 'ok' | 'danger'; text: Msg } | null;

const PHONE_RE = /^\+?[0-9][0-9\s-]{5,18}[0-9]$/;
const westernDigits = (v: string) => v.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

/** Warns before leaving the page (reload, close, or another in-app page) while edits are unsaved. */
function useUnsavedGuard(dirty: boolean, message: string) {
  const last = useRef(window.location.hash);
  useEffect(() => {
    if (!dirty) {
      last.current = window.location.hash;
      return;
    }
    const onBefore = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    const onHash = () => {
      if (window.location.hash === last.current) return;
      if (!window.confirm(message)) window.location.hash = last.current;
    };
    window.addEventListener('beforeunload', onBefore);
    window.addEventListener('hashchange', onHash);
    return () => {
      window.removeEventListener('beforeunload', onBefore);
      window.removeEventListener('hashchange', onHash);
    };
  }, [dirty, message]);
}

/** A teal group heading inside a tab panel, as in the approved mockups. */
const Group: React.FC<{ heading: string; children: React.ReactNode }> = ({ heading, children }) => (
  <div className="na-set-group">
    <h3 className="na-set-group-h">{heading}</h3>
    {children}
  </div>
);

/** One setting row: label and one-line help on the start side, the value or control on the end side. */
const Row: React.FC<{ title: React.ReactNode; help?: string; children?: React.ReactNode }> = ({ title, help, children }) => (
  <div className="na-set-row">
    <div className="na-set-row-text">
      <div className="na-set-row-title">{title}</div>
      {help && <p className="na-set-row-help">{help}</p>}
    </div>
    {children && <div className="na-set-row-end">{children}</div>}
  </div>
);

/** A switch that saves as soon as it is flipped. */
const Toggle: React.FC<{ label: string; checked: boolean; disabled?: boolean; onChange?: (next: boolean) => void }> = ({ label, checked, disabled, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    className="na-set-switch"
    disabled={disabled}
    onClick={() => onChange?.(!checked)}
  >
    <span className="na-set-switch-knob" aria-hidden="true" />
  </button>
);

/** Segmented choices (language, theme, font size), reusing the existing option-chip pattern. */
function Choices<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: Array<{ value: T; label: string; icon?: IconName }>; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label} className="na-set-seg">
      {options.map((o) => (
        <button key={o.value} type="button" className="na-set-opt" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.icon && <AppIcon name={o.icon} size={16} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ Account */
const ARABIC = /[ء-ي]/;
const LATIN = /[A-Za-z]/;
const NAME_CHARS = /^[\p{L}\p{M}\s'’.-]+$/u;
const nameOk = (v: string, script: 'ar' | 'en') => {
  const t = v.trim();
  if (t.length < 2 || !NAME_CHARS.test(t)) return false;
  return script === 'ar' ? ARABIC.test(t) && !LATIN.test(t) : LATIN.test(t) && !ARABIC.test(t);
};

type Side = 'ar' | 'en';

/** Name in both scripts; changing it is allowed once every N days (the server enforces the wait). */
const NameRows: React.FC<{ data: AccountData; onSaved: () => void }> = ({ data, onSaved }) => {
  const A = useA();
  const S = A.settings;
  const say = useMsg();
  const { updateUser } = useAuth();
  const save = useMutation();
  const preview = useMutation();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ ar: data.fullNameAr, en: data.fullNameEn });
  const [auto, setAuto] = useState<Side | null>(null);
  const typed = useRef<Set<Side>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [flash, setFlash] = useState<Flash>(null);
  const [errors, setErrors] = useState<Partial<Record<Side, Msg>>>({});
  const timer = useRef<number | undefined>(undefined);

  const dirty = editing && (form.ar.trim() !== data.fullNameAr || form.en.trim() !== data.fullNameEn);
  useUnsavedGuard(dirty, S.leave);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  // A reload after saving (or in another tab) refreshes the read-only rows; keep the form in step while closed.
  useEffect(() => {
    if (!editing) setForm({ ar: data.fullNameAr, en: data.fullNameEn });
  }, [data.fullNameAr, data.fullNameEn, editing]);

  const locked = data.nameLockedUntil;
  const nextAllowed = new Date(Date.now() + data.nameLockDays * 24 * 60 * 60 * 1000);

  const reset = () => {
    window.clearTimeout(timer.current);
    setForm({ ar: data.fullNameAr, en: data.fullNameEn });
    setAuto(null);
    typed.current = new Set();
    setErrors({});
    setEditing(false);
  };

  const onType = (side: Side, value: string) => {
    typed.current.add(side);
    if (auto === side) setAuto(null);
    setForm((f) => ({ ...f, [side]: value }));
    setErrors((e) => ({ ...e, [side]: undefined }));
    const other: Side = side === 'ar' ? 'en' : 'ar';
    if (typed.current.has(other)) return;
    window.clearTimeout(timer.current);
    if (!nameOk(value, side)) return;
    timer.current = window.setTimeout(async () => {
      const res = await preview.run<{ ar: string; en: string }>('/api/account/name-preview', 'POST', { name: value.trim() });
      if (!res.ok || typed.current.has(other)) return;
      setForm((f) => (f[side].trim() === value.trim() ? { ...f, [other]: res.data[other] } : f));
      setAuto(other);
    }, 350);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const next: Partial<Record<Side, Msg>> = {};
    if (!nameOk(form.ar, 'ar')) next.ar = (X) => X.settings.account.invalidNameAr;
    if (!nameOk(form.en, 'en')) next.en = (X) => X.settings.account.invalidNameEn;
    setErrors(next);
    setFlash(null);
    if (Object.keys(next).length === 0) setConfirming(true);
  };

  const commit = async () => {
    const res = await save.run<{ fullNameAr: string; fullNameEn: string }>('/api/account/profile', 'PATCH', {
      fullNameAr: form.ar.trim(),
      fullNameEn: form.en.trim(),
    });
    setConfirming(false);
    if (res.ok) {
      updateUser({ fullNameAr: res.data.fullNameAr, fullNameEn: res.data.fullNameEn });
      setFlash({ tone: 'ok', text: (X) => X.settings.account.nameSaved });
      setEditing(false);
      onSaved();
    } else {
      const field = res.error.details?.field as string | undefined;
      const msg: Msg = (X) => validationMessage(X, res.error);
      if (res.error.code !== 'NAME_CHANGE_LOCKED' && (field === 'fullNameAr' || field === 'fullNameEn')) setErrors({ [field === 'fullNameAr' ? 'ar' : 'en']: msg });
      setFlash({ tone: 'danger', text: (X) => validationMessage(X, res.error) });
    }
  };

  const help = (side: Side) => (auto === side ? (preview.pending ? S.account.writing : side === 'en' ? S.account.autoFromAr : S.account.autoFromEn) : undefined);
  const editButton = !locked && !editing && (
    <Button small variant="quiet" className="na-set-edit" onClick={() => { setFlash(null); setEditing(true); }}>
      {S.accountTab.edit}
    </Button>
  );

  return (
    <Group heading={S.accountTab.nameGroup}>
      <Row title={S.account.nameAr} help={S.accountTab.nameArHelp}>
        <span className="na-set-value">{data.fullNameAr}</span>
        {editButton}
      </Row>
      <Row title={S.account.nameEn} help={S.accountTab.nameEnHelp}>
        <span className="na-set-value" dir="ltr">{data.fullNameEn}</span>
        {editButton}
      </Row>
      {locked && (
        <Notice icon="clock">
          {fill(S.account.nameLocked, { changed: formatDate(A.lang, data.nameChangedAt), date: formatDate(A.lang, locked) })}
        </Notice>
      )}
      {editing && (
        <form onSubmit={submit} noValidate className="na-set-form">
          <div className="na-grid na-grid--2">
            <Field label={S.account.nameAr} htmlFor="set-name-ar" help={help('ar')} error={errors.ar ? say(errors.ar) : undefined}>
              <input id="set-name-ar" className="na-input" lang="ar" dir="rtl" maxLength={120} autoComplete="name" value={form.ar} onChange={(e) => onType('ar', e.target.value)} />
            </Field>
            <Field label={S.account.nameEn} htmlFor="set-name-en" help={help('en')} error={errors.en ? say(errors.en) : undefined}>
              <input id="set-name-en" className="na-input" lang="en" dir="ltr" maxLength={120} value={form.en} onChange={(e) => onType('en', e.target.value)} />
            </Field>
          </div>
          <Notice icon="clock">{fill(S.account.nameRule, { days: data.nameLockDays })}</Notice>
          <div className="na-set-actions">
            <Button type="submit" variant="primary" disabled={!dirty || save.pending}>
              {save.pending ? S.actions.saving : S.actions.save}
            </Button>
            <Button variant="quiet" onClick={reset}>
              {S.account.cancel}
            </Button>
          </div>
        </form>
      )}
      {flash && <Notice tone={flash.tone} live>{say(flash.text)}</Notice>}
      {confirming && (
        <Dialog title={S.account.confirmTitle} onClose={() => setConfirming(false)}>
          <p>{S.account.confirmIntro}</p>
          <dl className="na-dl na-set-confirm-names">
            <dt>{S.account.nameAr}</dt>
            <dd>{form.ar.trim()}</dd>
            <dt>{S.account.nameEn}</dt>
            <dd dir="ltr">{form.en.trim()}</dd>
          </dl>
          <p>{fill(S.account.confirmLock, { date: formatDate(A.lang, nextAllowed) })}</p>
          <div className="na-form-actions">
            <Button variant="primary" onClick={commit} disabled={save.pending}>
              {save.pending ? S.actions.saving : S.account.confirmSave}
            </Button>
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              {S.account.cancel}
            </Button>
          </div>
        </Dialog>
      )}
    </Group>
  );
};

/** Mobile number, edited in place. */
const MobileRow: React.FC<{ data: AccountData; onSaved: () => void }> = ({ data, onSaved }) => {
  const A = useA();
  const S = A.settings;
  const say = useMsg();
  const save = useMutation();
  const current = data.patient?.phone ?? data.phone ?? '';
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(current);
  const [flash, setFlash] = useState<Flash>(null);
  const [error, setError] = useState<{ m: Msg } | null>(null);
  useUnsavedGuard(editing && value !== current, S.leave);
  useEffect(() => {
    if (!editing) setValue(current);
  }, [current, editing]);

  const commit = async () => {
    if (!PHONE_RE.test(westernDigits(value.trim()))) {
      setError({ m: (X) => X.settings.account.invalidPhone });
      return;
    }
    setError(null);
    const res = data.patient
      ? await save.run('/api/account/patient-contact', 'PATCH', { phone: westernDigits(value.trim()) })
      : await save.run('/api/account/profile', 'PATCH', { phone: westernDigits(value.trim()) });
    if (res.ok) {
      setEditing(false);
      setFlash({ tone: 'ok', text: (X) => X.settings.accountTab.saved });
      onSaved();
    } else {
      setFlash({ tone: 'danger', text: (X) => validationMessage(X, res.error) });
    }
  };

  return (
    <>
      <Row title={S.accountTab.mobile} help={S.accountTab.mobileHelp}>
        {editing ? (
          <span className="na-set-inline-edit">
            <input
              className="na-input"
              type="tel"
              dir="ltr"
              autoComplete="tel"
              maxLength={20}
              aria-label={S.accountTab.mobile}
              aria-invalid={!!error}
              value={localDigits(A.lang, value)}
              onChange={(e) => setValue(e.target.value)}
            />
            <Button small variant="primary" disabled={save.pending || value.trim() === current} onClick={commit}>
              {save.pending ? S.actions.saving : S.actions.save}
            </Button>
            <Button small variant="quiet" onClick={() => { setValue(current); setError(null); setEditing(false); }}>
              {S.account.cancel}
            </Button>
          </span>
        ) : (
          <>
            <span className="na-set-value">{current ? localDigits(A.lang, current) : S.states.empty}</span>
            <Button small variant="quiet" className="na-set-edit" onClick={() => { setFlash(null); setEditing(true); }}>
              {S.accountTab.edit}
            </Button>
          </>
        )}
      </Row>
      {error && <p className="na-set-error">{say(error.m)}</p>}
      {flash && <Notice tone={flash.tone} live>{say(flash.text)}</Notice>}
    </>
  );
};

/** Linked Google account, with unlink when the account also has a password to sign in with. */
const GoogleRow: React.FC<{ data: AccountData; onSaved: () => void }> = ({ data, onSaved }) => {
  const A = useA();
  const S = A.settings;
  const say = useMsg();
  const unlink = useMutation();
  const [confirming, setConfirming] = useState(false);
  const [flash, setFlash] = useState<Flash>(null);

  const commit = async () => {
    const res = await unlink.run('/api/account/google/unlink', 'POST');
    setConfirming(false);
    if (res.ok) {
      setFlash({ tone: 'ok', text: (X) => X.settings.accountTab.unlinked });
      onSaved();
    } else {
      setFlash({ tone: 'danger', text: (X) => validationMessage(X, res.error) });
    }
  };

  return (
    <>
      <Row
        title={
          <span className="na-set-google-title">
            <span className="na-set-google-g" aria-hidden="true">G</span>
            {S.accountTab.google}
            <Pill tone={data.googleLinked ? 'ok' : 'neutral'}>{data.googleLinked ? S.accountTab.linked : S.accountTab.notLinked}</Pill>
          </span>
        }
        help={data.googleLinked ? undefined : S.accountTab.googleNotLinkedHelp}
      >
        {data.googleLinked && (
          <>
            <span className="na-set-value" dir="ltr">{data.email}</span>
            {data.hasPassword && (
              <Button small variant="quiet" className="na-set-edit" onClick={() => { setFlash(null); setConfirming(true); }}>
                {S.accountTab.unlink}
              </Button>
            )}
          </>
        )}
      </Row>
      {data.googleLinked && !data.hasPassword && <p className="na-set-row-help">{S.accountTab.unlinkNeedsPassword}</p>}
      {flash && <Notice tone={flash.tone} live>{say(flash.text)}</Notice>}
      {confirming && (
        <Dialog title={S.accountTab.unlinkTitle} onClose={() => setConfirming(false)}>
          <p>{S.accountTab.unlinkBody}</p>
          <div className="na-form-actions">
            <Button variant="danger" onClick={commit} disabled={unlink.pending}>
              {unlink.pending ? S.actions.saving : S.accountTab.unlinkConfirm}
            </Button>
            <Button variant="quiet" onClick={() => setConfirming(false)}>
              {S.account.cancel}
            </Button>
          </div>
        </Dialog>
      )}
    </>
  );
};

const AccountTab: React.FC<{ data: AccountData; onSaved: () => void }> = ({ data, onSaved }) => {
  const A = useA();
  const S = A.settings;
  return (
    <>
      <NameRows data={data} onSaved={onSaved} />
      <Group heading={S.accountTab.contactGroup}>
        <Row
          title={
            <>
              {S.account.email}{' '}
              <Pill tone={data.emailVerified ? 'ok' : 'warn'}>{data.emailVerified ? `✓ ${S.accountTab.verified}` : S.accountTab.notVerified}</Pill>
            </>
          }
          help={S.accountTab.emailHelp}
        >
          <span className="na-set-value" dir="ltr">{data.email}</span>
        </Row>
        <MobileRow data={data} onSaved={onSaved} />
      </Group>
      <Group heading={S.accountTab.signInGroup}>
        <GoogleRow data={data} onSaved={onSaved} />
      </Group>
    </>
  );
};

/* ------------------------------------------------------------------ My health data */
const parseNumber = (v: string): number | null => {
  const western = v.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace('٫', '.').trim();
  if (!western) return null;
  const n = Number(western);
  return Number.isFinite(n) ? n : NaN;
};

const ageOf = (dob: string): number | null => {
  const [y, m, d] = dob.split('-').map(Number);
  if (!y || !m || !d) return null;
  const now = new Date();
  let age = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age -= 1;
  return age >= 0 ? age : null;
};

const HealthTab: React.FC<{ data: AccountData; onSaved: () => void }> = ({ data, onSaved }) => {
  const A = useA();
  const S = A.settings;
  const H = S.healthTab;
  const say = useMsg();
  const save = useMutation();
  const p = data.patient;
  const initialDob = p?.date_of_birth ?? '';
  const initial = {
    blood: p?.blood_type ?? '',
    height: p?.height_cm != null ? String(p.height_cm) : '',
    weight: p?.weight_kg != null ? String(p.weight_kg) : '',
    ecName: p?.emergency_contact_name ?? '',
    ecPhone: p?.emergency_contact_phone ?? '',
  };
  const [form, setForm] = useState(initial);
  // Day, month and year are picked one at a time, so the parts are held separately until all three are chosen.
  const partsOf = (dob: string) => { const [y = '', m = '', d = ''] = dob.split('-'); return { y, m: m ? String(Number(m)) : '', d: d ? String(Number(d)) : '' }; };
  const [dobParts, setDobParts] = useState(() => partsOf(initialDob));
  const dob = dobParts.y && dobParts.m && dobParts.d ? `${dobParts.y}-${dobParts.m.padStart(2, '0')}-${dobParts.d.padStart(2, '0')}` : '';
  const [flash, setFlash] = useState<Flash>(null);
  const [errors, setErrors] = useState<Record<string, Msg>>({});
  const dirty = dob !== initialDob || (Object.keys(initial) as Array<keyof typeof initial>).some((k) => form[k] !== initial[k]);
  useUnsavedGuard(dirty, S.leave);
  useEffect(() => {
    if (!dirty) { setForm(initial); setDobParts(partsOf(initialDob)); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p?.date_of_birth, p?.blood_type, p?.height_cm, p?.weight_kg, p?.emergency_contact_name, p?.emergency_contact_phone]);

  if (!p) return <Notice>{S.states.empty}</Notice>;

  const age = dob ? ageOf(dob) : null;
  const years = Array.from({ length: new Date().getFullYear() - 1920 + 1 }, (_, i) => String(new Date().getFullYear() - i));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, Msg> = {};
    const height = parseNumber(form.height);
    const weight = parseNumber(form.weight);
    const dobDate = dob ? new Date(`${dob}T00:00:00`) : null;
    if (dob && (!dobDate || dobDate.getMonth() + 1 !== Number(dobParts.m) || dob > new Date().toISOString().slice(0, 10))) next.dob = (X) => X.settings.healthTab.invalidDob;
    if (height !== null && (Number.isNaN(height) || height < 30 || height > 300)) next.height = (X) => X.settings.healthTab.invalidHeight;
    if (weight !== null && (Number.isNaN(weight) || weight < 1 || weight > 500)) next.weight = (X) => X.settings.healthTab.invalidWeight;
    if (form.ecPhone.trim() && !PHONE_RE.test(westernDigits(form.ecPhone.trim()))) next.ecPhone = (X) => X.settings.account.invalidPhone;
    setErrors(next);
    setFlash(null);
    if (Object.keys(next).length) return;
    const body: Record<string, unknown> = { lang: A.lang };
    if (dob !== initialDob && dob) body.dateOfBirth = dob;
    if (form.blood !== initial.blood) body.bloodType = form.blood || null;
    if (height !== null && String(height) !== initial.height) body.heightCm = height;
    if (weight !== null && String(weight) !== initial.weight) body.weightKg = weight;
    if (form.ecName !== initial.ecName) body.emergencyContactName = form.ecName.trim() || null;
    if (form.ecPhone !== initial.ecPhone) body.emergencyContactPhone = westernDigits(form.ecPhone.trim()) || null;
    if (Object.keys(body).length === 1) return;
    const res = await save.run('/api/account/health-data', 'PATCH', body);
    if (res.ok) {
      setFlash({ tone: 'ok', text: (X) => X.settings.healthTab.saved });
      onSaved();
    } else {
      setFlash({ tone: 'danger', text: (X) => validationMessage(X, res.error) });
    }
  };

  return (
    <form onSubmit={submit} noValidate className="na-set-form">
      <Group heading={H.basicsGroup}>
        <Row title={H.dob} help={H.dobHelp}>
          <span className="na-set-dob">
            <Select id="set-dob-day" aria-label={H.day} value={dobParts.d} placeholder={H.day} onChange={(e) => setDobParts({ ...dobParts, d: e.target.value })}>
              {Array.from({ length: 31 }, (_, i) => String(i + 1)).map((d) => (
                <option key={d} value={d}>{localDigits(A.lang, d)}</option>
              ))}
            </Select>
            <Select id="set-dob-month" aria-label={H.month} value={dobParts.m} placeholder={H.month} onChange={(e) => setDobParts({ ...dobParts, m: e.target.value })}>
              {H.months.map((name, i) => (
                <option key={name} value={String(i + 1)}>{name}</option>
              ))}
            </Select>
            <Select id="set-dob-year" aria-label={H.year} value={dobParts.y} placeholder={H.year} onChange={(e) => setDobParts({ ...dobParts, y: e.target.value })}>
              {years.map((y) => (
                <option key={y} value={y}>{localDigits(A.lang, y)}</option>
              ))}
            </Select>
            {age !== null && <span className="na-set-age">{fill(H.age, { n: age })}</span>}
          </span>
        </Row>
        {errors.dob && <p className="na-set-error">{say(errors.dob)}</p>}
        <Row title={H.blood} help={H.bloodHelp}>
          <span dir="ltr">
            <Select id="set-blood" aria-label={H.blood} value={form.blood} placeholder={H.bloodNone} onChange={(e) => setForm({ ...form, blood: e.target.value })}>
            <option value="">{H.bloodNone}</option>
              {BLOOD_TYPES.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </Select>
          </span>
        </Row>
        <Row title={H.height} help={H.heightHelp}>
          <span className="na-set-measure">
            <input id="set-height" className="na-input" inputMode="decimal" aria-label={H.height} aria-invalid={!!errors.height} value={localDigits(A.lang, form.height)} onChange={(e) => setForm({ ...form, height: e.target.value })} />
            <span className="na-muted">{H.cm}</span>
          </span>
        </Row>
        {errors.height && <p className="na-set-error">{say(errors.height)}</p>}
        <Row title={H.weight} help={H.weightHelp}>
          <span className="na-set-measure">
            <input id="set-weight" className="na-input" inputMode="decimal" aria-label={H.weight} aria-invalid={!!errors.weight} value={localDigits(A.lang, form.weight)} onChange={(e) => setForm({ ...form, weight: e.target.value })} />
            <span className="na-muted">{H.kg}</span>
          </span>
        </Row>
        {errors.weight && <p className="na-set-error">{say(errors.weight)}</p>}
      </Group>
      <Group heading={H.emergencyGroup}>
        <Row title={H.emergencyName} help={H.emergencyNameHelp}>
          <input id="set-ec-name" className="na-input na-set-row-input" maxLength={255} aria-label={H.emergencyName} value={form.ecName} onChange={(e) => setForm({ ...form, ecName: e.target.value })} />
        </Row>
        <Row title={H.emergencyPhone} help={H.emergencyPhoneHelp}>
          <input id="set-ec-phone" className="na-input na-set-row-input" type="tel" dir="ltr" maxLength={20} aria-label={H.emergencyPhone} aria-invalid={!!errors.ecPhone} value={localDigits(A.lang, form.ecPhone)} onChange={(e) => setForm({ ...form, ecPhone: e.target.value })} />
        </Row>
        {errors.ecPhone && <p className="na-set-error">{say(errors.ecPhone)}</p>}
      </Group>
      {flash && <Notice tone={flash.tone} live>{say(flash.text)}</Notice>}
      <div className="na-set-actions">
        <Button type="submit" variant="primary" disabled={!dirty || save.pending}>
          {save.pending ? S.actions.saving : S.actions.save}
        </Button>
        {dirty && (
          <Button variant="quiet" onClick={() => { setForm(initial); setDobParts(partsOf(initialDob)); setErrors({}); }}>
            {S.actions.discard}
          </Button>
        )}
      </div>
    </form>
  );
};

/* ------------------------------------------------------------------ Security */
interface SessionInfo {
  id: string;
  current: boolean;
  provider: 'password' | 'google' | 'clerk';
  device: 'mobile' | 'tablet' | 'desktop' | 'other';
  browser: 'chrome' | 'edge' | 'firefox' | 'safari' | 'opera' | 'other';
  os: 'android' | 'ios' | 'windows' | 'macos' | 'linux' | 'other';
  remember: boolean;
  signedInAt: string;
  lastSeenAt: string;
  expiresAt: string;
}

/**
 * The live sign-in sessions, as cards like the approved mockup: this device first and marked,
 * every other device with its own "end session", and one button that ends all the others.
 * Ending a session is real — the server revokes it and that device's token stops working at once.
 * The list loads only when the security tab is first opened.
 */
const SessionsGroup: React.FC<{ active: boolean }> = ({ active }) => {
  const A = useA();
  const S = A.settings;
  const T = S.securityTab;
  const say = useMsg();
  const [opened, setOpened] = useState(active);
  useEffect(() => {
    if (active) setOpened(true);
  }, [active]);
  const list = useApiData<{ sessions: SessionInfo[] }>(opened ? '/api/account/sessions' : null);
  const act = useMutation();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [flash, setFlash] = useState<Flash>(null);

  const endOne = async (id: string) => {
    setBusyId(id);
    setFlash(null);
    const res = await act.run(`/api/account/sessions/${id}`, 'DELETE');
    setBusyId(null);
    if (res.ok) {
      setFlash({ tone: 'ok', text: (X) => X.settings.securityTab.sessionEnded });
      await list.reload();
    } else {
      setFlash({ tone: 'danger', text: (X) => X.settings.securityTab.sessionEndFailed });
    }
  };

  const endOthers = async () => {
    setBusyId('others');
    setFlash(null);
    const res = await act.run('/api/account/sessions/end-others', 'POST', {});
    setBusyId(null);
    if (res.ok) {
      setFlash({ tone: 'ok', text: (X) => X.settings.securityTab.sessionsEndedOthers });
      await list.reload();
    } else {
      setFlash({ tone: 'danger', text: (X) => X.settings.securityTab.sessionEndFailed });
    }
  };

  const title = (s: SessionInfo) => {
    const browser = T.browsers[s.browser];
    if (s.current) return `${T.thisDevice} — ${browser}`;
    const device = [T.devices[s.device], T.systems[s.os]].filter(Boolean).join(' ');
    return `${device} — ${browser}`;
  };

  return (
    <Group heading={T.sessionsGroup}>
      <p className="na-muted na-set-sessions-help">{T.sessionsHelp}</p>
      {list.state.status === 'loading' && <p className="na-muted">{A.common.states.loading}</p>}
      {list.state.status === 'error' && (
        <Notice tone="danger" live>
          {T.sessionsLoadError}{' '}
          <Button small variant="quiet" onClick={() => void list.reload()}>
            {T.retry}
          </Button>
        </Notice>
      )}
      {list.state.status === 'ready' &&
        (() => {
          const sessions = list.state.data.sessions;
          const others = sessions.filter((s) => !s.current);
          return (
            <>
              <ul className="na-set-sessions">
                {sessions.map((s) => (
                  <li key={s.id} className="na-set-session">
                    <span className="na-set-session-icon" aria-hidden="true">
                      <AppIcon name={s.device === 'mobile' || s.device === 'tablet' ? 'phone' : 'system'} size={20} />
                    </span>
                    <span className="na-set-session-text">
                      <span className="na-set-session-title">{title(s)}</span>
                      <span className="na-set-session-meta">
                        {s.current ? T.activeNow : fill(T.lastSeen, { date: formatDate(A.lang, s.lastSeenAt, true) })}
                        {' · '}
                        {fill(T.signedInAt, { date: formatDate(A.lang, s.signedInAt, true) })}
                        {' · '}
                        {s.provider === 'password' ? T.viaPassword : T.viaGoogle}
                      </span>
                    </span>
                    {s.current ? (
                      <Pill tone="ok">{T.currentSession}</Pill>
                    ) : (
                      <Button small variant="danger" disabled={busyId !== null} onClick={() => void endOne(s.id)}>
                        {busyId === s.id ? T.ending : T.endSession}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
              {others.length === 0 ? (
                <p className="na-muted">{T.onlyCurrent}</p>
              ) : (
                <div className="na-set-actions">
                  <Button small variant="danger" disabled={busyId !== null} onClick={() => void endOthers()}>
                    {busyId === 'others' ? T.ending : T.endOthers}
                  </Button>
                </div>
              )}
            </>
          );
        })()}
      {flash && (
        <Notice tone={flash.tone} live>
          {say(flash.text)}
        </Notice>
      )}
    </Group>
  );
};

const SecurityTab: React.FC<{ data: AccountData; active: boolean }> = ({ data, active }) => {
  const A = useA();
  const S = A.settings;
  const say = useMsg();
  const { logout } = useAuth();
  const change = useMutation();
  const empty = { current: '', next: '', confirm: '' };
  const [form, setForm] = useState(empty);
  const [flash, setFlash] = useState<Flash>(null);
  const [errors, setErrors] = useState<Record<string, Msg>>({});
  const dirty = form.current !== '' || form.next !== '' || form.confirm !== '';
  useUnsavedGuard(dirty, S.leave);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next: Record<string, Msg> = {};
    if (!form.current) next.current = (X) => X.settings.security.wrongCurrent;
    if (form.next.length < 8 || !/[A-Za-z؀-ۿ]/.test(form.next) || !/[0-9]/.test(form.next) || !/[^A-Za-z0-9؀-ۿ]/.test(form.next)) next.next = (X) => X.settings.securityTab.rule;
    else if (form.next !== form.confirm) next.confirm = (X) => X.settings.security.mismatch;
    setErrors(next);
    setFlash(null);
    if (Object.keys(next).length) return;
    const res = await change.run('/api/account/password', 'POST', { currentPassword: form.current, newPassword: form.next });
    if (res.ok) {
      setForm(empty);
      setFlash({ tone: 'ok', text: (X) => X.settings.security.changed });
    } else if (res.error.code === 'CURRENT_PASSWORD_INCORRECT') {
      setErrors({ current: (X) => X.settings.security.wrongCurrent });
    } else {
      setFlash({ tone: 'danger', text: (X) => validationMessage(X, res.error) });
    }
  };

  const field = (id: 'current' | 'next' | 'confirm', label: string, help?: string) => (
    <Row title={label} help={help}>
      <span className="na-set-pw">
        <input
          id={`set-pw-${id}`}
          type="password"
          className="na-input"
          dir="ltr"
          aria-label={label}
          autoComplete={id === 'current' ? 'current-password' : 'new-password'}
          value={form[id]}
          aria-invalid={!!errors[id]}
          onChange={(e) => setForm({ ...form, [id]: e.target.value })}
        />
        {errors[id] && <span className="na-set-error">{say(errors[id])}</span>}
      </span>
    </Row>
  );

  return (
    <>
      <Group heading={S.securityTab.passwordGroup}>
        {data.hasPassword ? (
          <form onSubmit={submit} noValidate className="na-set-form" autoComplete="off">
            {field('current', S.security.current)}
            {field('next', S.security.next, S.securityTab.rule)}
            {field('confirm', S.security.confirm)}
            {flash && <Notice tone={flash.tone} live>{say(flash.text)}</Notice>}
            <div className="na-set-actions">
              <Button type="submit" variant="primary" disabled={!dirty || change.pending}>
                {change.pending ? S.actions.saving : S.actions.change}
              </Button>
            </div>
          </form>
        ) : (
          <p className="na-muted">{S.securityTab.googleOnly}</p>
        )}
      </Group>
      <SessionsGroup active={active} />
      <Group heading={S.securityTab.lastSignInGroup}>
        <p className="na-muted">
          {data.lastSignInAt ? fill(S.securityTab.lastSignIn, { date: formatDate(A.lang, data.lastSignInAt, true) }) : S.securityTab.lastSignInNone}
        </p>
      </Group>
      <div className="na-row">
        <Button small icon="logout" onClick={logout}>{S.actions.signOut}</Button>
      </div>
    </>
  );
};

/* ------------------------------------------------------------------ Notifications */
const NotificationsTab: React.FC<{ data: AccountData }> = ({ data }) => {
  const A = useA();
  const S = A.settings;
  const N = S.notificationsTab;
  const save = useMutation();
  const [prefs, setPrefs] = useState<NotificationPreferences>(data.notificationPreferences);
  const [flash, setFlash] = useState<Flash>(null);
  const say = useMsg();

  const toggle = async (key: keyof NotificationPreferences, next: boolean) => {
    const before = prefs;
    setPrefs({ ...prefs, [key]: next });
    setFlash(null);
    const res = await save.run<NotificationPreferences>('/api/account/notification-preferences', 'PATCH', { [key]: next });
    if (res.ok) {
      setPrefs(res.data);
      setFlash({ tone: 'ok', text: (X) => X.settings.notificationsTab.saved });
    } else {
      setPrefs(before);
      setFlash({ tone: 'danger', text: (X) => X.settings.notificationsTab.failed });
    }
  };

  const row = (key: keyof NotificationPreferences, title: string, help: string) => (
    <Row title={title} help={help}>
      <Toggle label={title} checked={prefs[key]} disabled={save.pending} onChange={(next) => void toggle(key, next)} />
    </Row>
  );

  return (
    <>
      <Group heading={N.remindersGroup}>
        {row('visitReminders', N.visit, N.visitHelp)}
        {row('medicationReminders', N.medication, N.medicationHelp)}
        {row('measurementReminders', N.measurement, N.measurementHelp)}
      </Group>
      <Group heading={N.deliveryGroup}>
        <Row
          title={
            <>
              {N.push} <Pill tone="warn">{N.soon}</Pill>
            </>
          }
          help={N.pushHelp}
        >
          <Toggle label={N.push} checked={false} disabled />
        </Row>
        {row('emailReminders', N.email, N.emailHelp)}
      </Group>
      {flash && <Notice tone={flash.tone} live>{say(flash.text)}</Notice>}
    </>
  );
};

/* ------------------------------------------------------------------ Appearance & language (this device) */
const AppearanceTab: React.FC = () => {
  const A = useA();
  const S = A.settings;
  const P = S.appearanceTab;
  const { lang, setLang } = useLang();
  const { preference, setPreference, fontSize, setFontSize } = useTheme();
  return (
    <>
      <Group heading={P.languageGroup}>
        <Row title={S.prefs.language} help={P.languageHelp}>
          <Choices
            label={S.prefs.language}
            value={lang}
            options={[
              { value: 'ar', label: S.prefs.ar },
              { value: 'en', label: S.prefs.en },
            ]}
            onChange={setLang}
          />
        </Row>
      </Group>
      <Group heading={P.themeGroup}>
        <Row title={P.mode} help={P.modeHelp}>
          <Choices<ThemePreference>
            label={P.mode}
            value={preference}
            options={[
              { value: 'light', label: P.light, icon: 'sun' },
              { value: 'dark', label: P.dark, icon: 'moon' },
              { value: 'system', label: P.system, icon: 'system' },
            ]}
            onChange={setPreference}
          />
        </Row>
        <Row title={P.fontSize} help={P.fontSizeHelp}>
          <Choices<FontSize>
            label={P.fontSize}
            value={fontSize}
            options={[
              { value: 'small', label: P.small },
              { value: 'medium', label: P.medium },
              { value: 'large', label: P.large },
            ]}
            onChange={setFontSize}
          />
        </Row>
      </Group>
    </>
  );
};

/* ------------------------------------------------------------------ About */
const AboutTab: React.FC = () => {
  const A = useA();
  const S = A.settings;
  return (
    <>
      <p className="na-set-about">{S.aboutTab.paragraph}</p>
      <Group heading={S.aboutTab.versionGroup}>
        <Row title={S.aboutTab.version}>
          <span className="na-set-value">{localDigits(A.lang, pkg.version)}</span>
        </Row>
      </Group>
    </>
  );
};

/* ------------------------------------------------------------------ The page */
type TabId = 'account' | 'health' | 'privacy' | 'security' | 'notifications' | 'appearance' | 'about';

const TAB_ICON: Record<TabId, IconName> = {
  account: 'user',
  health: 'heart',
  privacy: 'lock',
  security: 'shield',
  notifications: 'bell',
  appearance: 'globe',
  about: 'info',
};

const TABS: TabId[] = ['account', 'health', 'privacy', 'security', 'notifications', 'appearance', 'about'];

/** Tab ids from the previous layout, so an old link still lands on the right tab. */
const LEGACY_TABS: Record<string, TabId> = { profile: 'account', contact: 'health', prefs: 'appearance' };

export const Settings: React.FC<{ role: AppRole; navigate: (route: string) => void }> = ({ navigate }) => {
  const A = useA();
  const S = A.settings;
  const account = useApiData<AccountData>('/api/account');
  const reload = useCallback(() => void account.reload(), [account]);
  const fromUrl = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('tab') ?? '';
  const initialTab: TabId = (TABS as string[]).includes(fromUrl) ? (fromUrl as TabId) : LEGACY_TABS[fromUrl] ?? 'account';
  const [tab, setTab] = useState<TabId>(initialTab);

  const select = (id: TabId) => {
    setTab(id);
    // Keep the tab in the address so a refresh or a shared link lands on it. No navigation happens, so no unsaved-edit prompt.
    const route = window.location.hash.replace(/^#\/?/, '').split('?')[0];
    window.history.replaceState(null, '', `#/${route}?tab=${id}`);
  };

  const onKey = (e: React.KeyboardEvent, i: number) => {
    const forward = A.isRtl ? 'ArrowLeft' : 'ArrowRight';
    const back = A.isRtl ? 'ArrowRight' : 'ArrowLeft';
    let next = -1;
    if (e.key === 'ArrowDown' || e.key === forward) next = (i + 1) % TABS.length;
    else if (e.key === 'ArrowUp' || e.key === back) next = (i - 1 + TABS.length) % TABS.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    select(TABS[next]);
    document.getElementById(`set-tab-${TABS[next]}`)?.focus();
  };

  const panelText: Record<TabId, string> = {
    account: S.accountTab.panel,
    health: S.healthTab.panel,
    privacy: S.privacyTab.panel,
    security: S.securityTab.panel,
    notifications: S.notificationsTab.panel,
    appearance: S.appearanceTab.panel,
    about: S.aboutTab.panel,
  };

  return (
    <>
      <PageHead title={S.title} subtitle={S.subtitle} />
      <Async state={account.state} onRetry={account.reload}>
        {(data) => {
          // Every panel stays mounted (hidden when inactive) so unsaved edits survive a tab switch.
          const panels: Record<TabId, React.ReactNode> = {
            account: <AccountTab data={data} onSaved={reload} />,
            health: <HealthTab data={data} onSaved={reload} />,
            privacy: <PrivacySection navigate={navigate} account={{ email: data.email, isPatient: data.isPatient, hasPassword: data.hasPassword }} />,
            security: <SecurityTab data={data} active={tab === 'security'} />,
            notifications: <NotificationsTab data={data} />,
            appearance: <AppearanceTab />,
            about: <AboutTab />,
          };
          return (
            <div className="na-set-shell">
              <div className="na-set-nav" role="tablist" aria-orientation="vertical" aria-label={S.title}>
                {TABS.map((id, i) => (
                  <button
                    key={id}
                    id={`set-tab-${id}`}
                    type="button"
                    role="tab"
                    className="na-set-tab"
                    aria-selected={tab === id}
                    aria-controls={`set-panel-${id}`}
                    tabIndex={tab === id ? 0 : -1}
                    onClick={() => select(id)}
                    onKeyDown={(e) => onKey(e, i)}
                  >
                    <AppIcon name={TAB_ICON[id]} size={20} className="na-icon" />
                    <span className="na-set-tab-text">
                      <span className="na-set-tab-title">{S.tabs[id].title}</span>
                    </span>
                  </button>
                ))}
              </div>
              <div className="na-set-content">
                {TABS.map((id) => (
                  <section key={id} id={`set-panel-${id}`} role="tabpanel" aria-labelledby={`set-tab-${id}`} hidden={tab !== id} className="na-set-panel">
                    <header className="na-set-panel-h">
                      <h2 className="na-set-panel-title">{S.tabs[id].title}</h2>
                      <p className="na-set-panel-sub">{panelText[id]}</p>
                    </header>
                    {panels[id]}
                  </section>
                ))}
              </div>
            </div>
          );
        }}
      </Async>
    </>
  );
};
