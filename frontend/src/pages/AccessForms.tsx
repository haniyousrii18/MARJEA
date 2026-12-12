import React, { useEffect, useRef, useState } from 'react';
import { fill, formatNum, localeOf } from '../app/format.js';
import { Select } from '../app/Select.js';
import { AlertIcon, CheckIcon, EyeIcon, LockIcon, MailIcon, PhoneIcon, UserIcon } from '../components/LineIcon.js';
import { useLang } from '../context/LangContext.js';
import type { translations } from '../i18n/translations.js';
import { CLERK_KEY, startClerkGoogle } from '../lib/clerk.js';
import { useSiteMsg, useSiteMsgState, type Msg, type SiteStrings } from '../app/useMsg.js';

/**
 * The account screens that sit beside sign-in: create an account, forgot password, choose a new password, confirm an email,
 * and the "check your email" panel. They talk to /api/auth and word every outcome in the page language: the server's English
 * `message` is never shown, only its stable `code`.
 */
type AuthStrings = (typeof translations)['ar']['auth'];

export interface AuthResult {
  ok: boolean;
  status: number;
  code: string;
  field?: string;
  data?: any;
}

export async function authPost(path: string, body: unknown): Promise<AuthResult> {
  try {
    const res = await fetch(`/api/auth${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    });
    const json = await res.json().catch(() => null);
    if (!json) return { ok: false, status: res.status, code: 'NETWORK' };
    const ok = res.ok && json?.success !== false;
    return { ok, status: res.status, code: ok ? '' : json?.error?.code ?? 'ERROR', field: json?.error?.details?.field, data: json?.data };
  } catch {
    return { ok: false, status: 0, code: 'NETWORK' };
  }
}

/** The same wording as a recipe, so a stored error is re-worded when the site language changes. */
export const authErrorMsg = (r: Pick<AuthResult, 'status' | 'code' | 'field'>): Msg<SiteStrings> => (t) => authErrorText(t.auth, r);

/** The page-language wording for a failed auth request. */
export function authErrorText(A: AuthStrings, r: Pick<AuthResult, 'status' | 'code' | 'field'>): string {
  const E = A.errors;
  if (r.status === 0 || r.code === 'NETWORK') return A.networkError;
  if (r.status === 429 || r.code === 'RATE_LIMITED') return E.rateLimited;
  switch (r.code) {
    case 'EMAIL_NOT_CONFIGURED':
      return E.mailOff;
    case 'SMS_NOT_CONFIGURED':
      return E.smsOff;
    case 'EMAIL_SEND_FAILED':
      return E.sendFailed;
    case 'EMAIL_NOT_VERIFIED':
      return E.notVerified;
    case 'AUTH_FAILED':
    case 'INVALID_CREDENTIALS':
      return E.authFailed;
    case 'ACCOUNT_SUSPENDED':
      return E.suspended;
    case 'PATIENT_ONLY_MODE':
      return E.patientsOnly;
    case 'WEAK_PASSWORD':
      return E.weakPassword;
    case 'LINK_INVALID':
      return E.linkInvalid;
    case 'CODE_INVALID':
      return E.codeInvalid;
    case 'PHONE_TAKEN':
      return E.phoneTaken;
    case 'GOOGLE_FAILED':
    case 'GOOGLE_NOT_CONFIGURED':
      return E.googleFailed;
    case 'VALIDATION_ERROR':
      switch (r.field) {
        case 'email':
          return E.emailInvalid;
        case 'fullName':
        case 'firstName':
        case 'familyName':
          return E.nameInvalid;
        case 'phone':
          return E.phoneInvalid;
        case 'dateOfBirth':
          return E.dobInvalid;
        case 'emergencyContactName':
          return E.emergencyNameInvalid;
        case 'emergencyContactPhone':
          return E.emergencyPhoneInvalid;
        case 'bloodType':
          return E.bloodInvalid;
        case 'heightCm':
          return E.heightInvalid;
        case 'weightKg':
          return E.weightInvalid;
        default:
          return E.generic;
      }
    default:
      return E.generic;
  }
}

/** The one password rule, mirrored from the server: 8+ characters with a letter, a number and a symbol. */
export const passwordStrong = (p: string) =>
  p.length >= 8 && new TextEncoder().encode(p).length <= 72 && /[A-Za-z؀-ۿ]/.test(p) && /\d/.test(p) && /[^A-Za-z0-9؀-ۿ\s]/.test(p);
const strongEnough = passwordStrong;

// ------------------------------------------------------------------------------------------------------- field

export const AuthField: React.FC<{
  id: string;
  label: string;
  icon: 'mail' | 'lock' | 'user' | 'phone';
  value: string;
  onChange: (v: string) => void;
  type?: 'text' | 'email' | 'password' | 'tel';
  autoComplete?: string;
  hint?: string;
  /** The id of a hint rendered outside the field (the password rule sits under the whole row, not inside one half of it). */
  ariaDescribedBy?: string;
  error?: string;
  maxLength?: number;
  autoFocus?: boolean;
  /** A unit shown inside the field beside the typed value, e.g. "cm" or "kg" — only once there is a value; an empty field shows none. */
  unit?: string;
  inputMode?: 'tel' | 'decimal' | 'numeric';
  /** Optional fields are not marked required (the floating label still shows). */
  optional?: boolean;
  /** Extra class on the field's root, for spacing a new group off from the one above it. */
  className?: string;
}> = ({ id, label, icon, value, onChange, type = 'text', autoComplete, hint, ariaDescribedBy, error, maxLength, autoFocus, unit, inputMode, optional, className }) => {
  const { t } = useLang();
  const [shown, setShown] = useState(false);
  const [caps, setCaps] = useState(false);
  const Icon = icon === 'mail' ? MailIcon : icon === 'lock' ? LockIcon : icon === 'phone' ? PhoneIcon : UserIcon;
  const describedBy = [error ? `${id}-err` : '', hint ? `${id}-hint` : '', ariaDescribedBy ?? ''].filter(Boolean).join(' ') || undefined;
  const watchCaps = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (type === 'password') setCaps(e.getModifierState('CapsLock'));
  };
  return (
    <div className={`auth-field${className ? ` ${className}` : ''}`}>
      <div className="auth-input-wrap">
        <span className="auth-input-icon">
          <Icon />
        </span>
        {/* the label floats inside the field, so the placeholder stays a single space: it only drives :placeholder-shown */}
        <input
          id={id}
          className={`auth-input${type === 'password' ? ' auth-input--toggle' : ''}`}
          type={type === 'password' && shown ? 'text' : type}
          value={value}
          required={!optional}
          autoComplete={autoComplete}
          placeholder=" "
          maxLength={maxLength}
          autoFocus={autoFocus}
          inputMode={inputMode}
          style={unit && value ? { paddingInlineEnd: 46 } : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={watchCaps}
          onKeyUp={watchCaps}
          onBlur={() => setCaps(false)}
        />
        <label className="auth-label" htmlFor={id}>
          {label}
        </label>
        {unit && value && (
          <span className="auth-unit" aria-hidden="true">
            {unit}
          </span>
        )}
        {type === 'password' && (
          <button type="button" className="auth-eye" aria-label={shown ? t.auth.hidePassword : t.auth.showPassword} aria-pressed={shown} onClick={() => setShown((v) => !v)}>
            <EyeIcon off={shown} />
          </button>
        )}
      </div>
      {caps && (
        <p className="auth-caps" role="status">
          <AlertIcon size={14} />
          {t.auth.capsOn}
        </p>
      )}
      {error && (
        <p id={`${id}-err`} className="auth-hint" role="alert" style={{ color: 'var(--auth-danger-ink)' }}>
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={`${id}-hint`} className="auth-hint">
          {hint}
        </p>
      )}
    </div>
  );
};

/** The app's one dropdown (app/Select) wearing an auth label, so account screens choose exactly like the rest of the app. */
export const AuthSelectField: React.FC<{
  id: string;
  /** The visible label over the picker; omit it when the closed picker already says what it is, and pass ariaLabel instead. */
  label?: string;
  ariaLabel?: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  children: React.ReactNode;
}> = ({ id, label, ariaLabel, value, onChange, error, children }) => (
  <div className="auth-field">
    {label && (
      <label className="auth-select-label" htmlFor={id}>
        {label}
      </label>
    )}
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} aria-label={ariaLabel} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-err` : undefined}>
      {children}
    </Select>
    {error && (
      <p id={`${id}-err`} className="auth-hint" role="alert" style={{ color: 'var(--auth-danger-ink)' }}>
        {error}
      </p>
    )}
  </div>
);

// ------------------------------------------------------------------------------------------------------- date of birth

export const DOB_FIRST_YEAR = 1920;

/** Days in a month of a year (leap years included) — the day list is built from this, so an impossible date cannot be picked. */
export const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();

/** The month's name in the page language (يناير… / January…), from the platform's own calendar names. */
export const monthName = (lang: 'ar' | 'en', month: number) => new Intl.DateTimeFormat(localeOf(lang), { month: 'long' }).format(new Date(2021, month - 1, 1));

export interface DobParts {
  day: string;
  month: string;
  year: string;
}
export const emptyDob: DobParts = { day: '', month: '', year: '' };
export const dobIso = (d: DobParts): string =>
  d.day && d.month && d.year ? `${d.year}-${d.month.padStart(2, '0')}-${d.day.padStart(2, '0')}` : '';
export const dobPartsOf = (iso: string | null | undefined): DobParts => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  return m ? { year: m[1], month: String(Number(m[2])), day: String(Number(m[3])) } : emptyDob;
};

/** Three dropdowns — day, month by name, year — never a typed date. The day list follows the chosen month and year. */
export const DobFields: React.FC<{ value: DobParts; onChange: (d: DobParts) => void; error?: string }> = ({ value, onChange, error }) => {
  const { t, lang } = useLang();
  const A = t.auth;
  const thisYear = new Date().getFullYear();
  const month = Number(value.month) || 1;
  const year = Number(value.year) || thisYear;
  const days = daysInMonth(year, month);
  const set = (patch: Partial<DobParts>) => {
    const next = { ...value, ...patch };
    const max = daysInMonth(Number(next.year) || thisYear, Number(next.month) || 1);
    if (Number(next.day) > max) next.day = String(max);
    onChange(next);
  };
  return (
    <div className="auth-field auth-span2">
      <span className="auth-select-label">{A.dateOfBirth}</span>
      <div className="auth-dob-row">
        <Select id="dob-day" value={value.day} onChange={(e) => set({ day: e.target.value })} aria-label={A.dayLabel} aria-invalid={error ? true : undefined}>
          <option value="">{A.dayLabel}</option>
          {Array.from({ length: days }, (_, i) => i + 1).map((d) => (
            <option key={d} value={String(d)}>
              {formatNum(lang, d)}
            </option>
          ))}
        </Select>
        <Select id="dob-month" value={value.month} onChange={(e) => set({ month: e.target.value })} aria-label={A.monthLabel} aria-invalid={error ? true : undefined}>
          <option value="">{A.monthLabel}</option>
          {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
            <option key={m} value={String(m)}>
              {monthName(lang, m)}
            </option>
          ))}
        </Select>
        <Select id="dob-year" value={value.year} onChange={(e) => set({ year: e.target.value })} aria-label={A.yearLabel} aria-invalid={error ? true : undefined}>
          <option value="">{A.yearLabel}</option>
          {Array.from({ length: thisYear - DOB_FIRST_YEAR + 1 }, (_, i) => thisYear - i).map((y) => (
            <option key={y} value={String(y)}>
              {formatNum(lang, y)}
            </option>
          ))}
        </Select>
      </div>
      {error && (
        <p className="auth-hint" role="alert" style={{ color: 'var(--auth-danger-ink)' }}>
          {error}
        </p>
      )}
    </div>
  );
};

// ------------------------------------------------------------------------------------------------------- intake

export const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;
export const PHONE_RE = /^\+?[0-9][0-9\s-]{5,18}[0-9]$/;
export const NAME_RE = /^\p{L}[\p{L}\p{M}\s'’.-]*$/u;
/** Typing filters: a name takes no digits, a phone takes only digits, a leading + and separators. */
const nameChars = (x: string) => x.replace(/[^\p{L}\p{M}\s'’.-]/gu, '');
const phoneChars = (x: string) => x.replace(/(?!^\+)[^0-9\s-]/g, '');

export interface IntakeState {
  firstName: string;
  familyName: string;
  phone: string;
  dob: DobParts;
  ecName: string;
  ecPhone: string;
  blood: string;
  height: string;
  weight: string;
}
export const emptyIntake: IntakeState = { firstName: '', familyName: '', phone: '', dob: emptyDob, ecName: '', ecPhone: '', blood: '', height: '', weight: '' };

export type IntakeErrors = Partial<Record<'firstName' | 'familyName' | 'phone' | 'dob' | 'ecName' | 'ecPhone' | 'blood' | 'height' | 'weight', Msg<SiteStrings>>>;

/** Client-side wording of the same rules the server enforces (services/profileIntake.ts). */
export function validateIntake(v: IntakeState): IntakeErrors {
  const next: IntakeErrors = {};
  if (!NAME_RE.test(v.firstName.trim())) next.firstName = (X) => X.auth.errors.nameInvalid;
  if (!NAME_RE.test(v.familyName.trim())) next.familyName = (X) => X.auth.errors.nameInvalid;
  if (!PHONE_RE.test(v.phone.trim())) next.phone = (X) => X.auth.errors.phoneInvalid;
  if (!dobIso(v.dob)) next.dob = (X) => X.auth.errors.dobInvalid;
  if (v.ecName.trim().length < 2 || !NAME_RE.test(v.ecName.trim())) next.ecName = (X) => X.auth.errors.emergencyNameInvalid;
  if (!PHONE_RE.test(v.ecPhone.trim())) next.ecPhone = (X) => X.auth.errors.emergencyPhoneInvalid;
  if (v.height.trim() && !(Number(v.height) >= 30 && Number(v.height) <= 300)) next.height = (X) => X.auth.errors.heightInvalid;
  if (v.weight.trim() && !(Number(v.weight) >= 1 && Number(v.weight) <= 500)) next.weight = (X) => X.auth.errors.weightInvalid;
  return next;
}

/**
 * The form is two steps so each screen fits without scrolling: step 1 is the basics up to the date of birth,
 * step 2 is the emergency contact and the optional section. These say which answers belong to which step, so
 * each step validates (and is sent back to) only its own fields.
 */
export const INTAKE_STEP1_KEYS = ['firstName', 'familyName', 'phone', 'dob'] as const;
export const INTAKE_STEP2_KEYS = ['ecName', 'ecPhone', 'blood', 'height', 'weight'] as const;
export const intakeStepOf = (key: keyof IntakeErrors): 1 | 2 => ((INTAKE_STEP1_KEYS as readonly string[]).includes(key) ? 1 : 2);

/** The client-side errors of one step only, from the same rules validateIntake enforces for the whole form. */
export function validateIntakeStep(v: IntakeState, step: 1 | 2): IntakeErrors {
  const keys: readonly string[] = step === 1 ? INTAKE_STEP1_KEYS : INTAKE_STEP2_KEYS;
  return Object.fromEntries(Object.entries(validateIntake(v)).filter(([k]) => keys.includes(k))) as IntakeErrors;
}

/** The request body both doors send: registration, and completing a Google profile. */
export const intakeBody = (v: IntakeState, lang: string) => ({
  firstName: v.firstName.trim(),
  familyName: v.familyName.trim(),
  phone: v.phone.trim(),
  dateOfBirth: dobIso(v.dob),
  emergencyContactName: v.ecName.trim(),
  emergencyContactPhone: v.ecPhone.trim(),
  bloodType: v.blood || null,
  heightCm: v.height.trim() ? Number(v.height) : null,
  weightKg: v.weight.trim() ? Number(v.weight) : null,
  lang,
});

/** Maps a failed request's server field back onto the matching intake box. */
export const intakeFieldOf = (field?: string): keyof IntakeErrors | null => {
  switch (field) {
    case 'firstName':
      return 'firstName';
    case 'familyName':
      return 'familyName';
    case 'phone':
      return 'phone';
    case 'dateOfBirth':
      return 'dob';
    case 'emergencyContactName':
      return 'ecName';
    case 'emergencyContactPhone':
      return 'ecPhone';
    case 'bloodType':
      return 'blood';
    case 'heightCm':
      return 'height';
    case 'weightKg':
      return 'weight';
    default:
      return null;
  }
};

/**
 * The personal-data fields, shared by registration and by the Google completion screen so the two are one form.
 * Registration shows them in two steps so neither screen scrolls (the basics up to the date of birth, then the
 * emergency contact and the optional section); the completion screen shows them all on its one page. The two
 * name fields share a row, then the mobile on its own, then (registration interleaves the email and the two
 * password fields, sharing a row) the date of birth, the emergency contact, and an "optional" section last of
 * all — blood type (the closed picker itself says what it is, so it wears no label), then height and weight
 * side by side.
 */
export const IntakeFields: React.FC<{
  v: IntakeState;
  set: (v: IntakeState) => void;
  errors: IntakeErrors;
  say: (m: Msg<SiteStrings> | undefined) => string;
  /** Which slice of the form to render; registration interleaves email and password between the mobile and the date of birth. */
  part?: 'names' | 'phone' | 'dob' | 'rest' | 'all';
  /** Focus the first field of the step-2 slice when it appears (the name pair focuses itself on step 1). */
  autoFocusFirst?: boolean;
  idPrefix: string;
}> = ({ v, set, errors, say, part = 'all', autoFocusFirst, idPrefix }) => {
  const { t } = useLang();
  const A = t.auth;
  const up = (patch: Partial<IntakeState>) => set({ ...v, ...patch });

  const names = (
    <div className="auth-row2">
      <AuthField id={`${idPrefix}-first`} label={A.firstName} icon="user" value={v.firstName} onChange={(x) => up({ firstName: nameChars(x) })} autoComplete="given-name" maxLength={60} error={say(errors.firstName) || undefined} autoFocus={part === 'names'} />
      <AuthField id={`${idPrefix}-family`} label={A.familyName} icon="user" value={v.familyName} onChange={(x) => up({ familyName: nameChars(x) })} autoComplete="family-name" maxLength={60} error={say(errors.familyName) || undefined} />
    </div>
  );

  const phone = <AuthField id={`${idPrefix}-phone`} label={A.mobile} icon="phone" type="tel" value={v.phone} onChange={(x) => up({ phone: phoneChars(x) })} autoComplete="tel" inputMode="tel" maxLength={20} error={say(errors.phone) || undefined} />;

  const dob = <DobFields value={v.dob} onChange={(d) => up({ dob: d })} error={say(errors.dob) || undefined} />;

  const rest = (
    <>
      <AuthField id={`${idPrefix}-ecname`} label={A.emergencyContactName} icon="user" value={v.ecName} onChange={(x) => up({ ecName: nameChars(x) })} autoComplete="off" maxLength={120} error={say(errors.ecName) || undefined} autoFocus={autoFocusFirst} />
      <AuthField id={`${idPrefix}-ecphone`} label={A.emergencyContactPhone} icon="phone" type="tel" value={v.ecPhone} onChange={(x) => up({ ecPhone: phoneChars(x) })} autoComplete="off" inputMode="tel" maxLength={20} error={say(errors.ecPhone) || undefined} />
      <div className="auth-field auth-span2 auth-optional auth-group-start">
        <div className="auth-section-head">{A.optionalSection}</div>
        <AuthSelectField id={`${idPrefix}-blood`} ariaLabel={A.bloodType} value={v.blood} onChange={(x) => up({ blood: x })} error={say(errors.blood) || undefined}>
          <option value="">{A.bloodType}</option>
          {BLOOD_TYPES.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </AuthSelectField>
        <div className="auth-row2">
          <AuthField id={`${idPrefix}-height`} label={A.height} icon="user" value={v.height} onChange={(x) => up({ height: x })} inputMode="decimal" unit="cm" optional maxLength={6} error={say(errors.height) || undefined} />
          <AuthField id={`${idPrefix}-weight`} label={A.weight} icon="user" value={v.weight} onChange={(x) => up({ weight: x })} inputMode="decimal" unit="kg" optional maxLength={6} error={say(errors.weight) || undefined} />
        </div>
      </div>
    </>
  );

  if (part === 'names') return names;
  if (part === 'phone') return phone;
  if (part === 'dob') return dob;
  if (part === 'rest') return rest;
  return (
    <>
      {names}
      {phone}
      {dob}
      {rest}
    </>
  );
};

// ------------------------------------------------------------------------------------------------------- google

/** Whether this server has Google sign-in configured; the button exists only then (access-status says so). */
export function useGoogleEnabled(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    void fetch('/api/auth/access-status')
      .then((r) => r.json())
      .then((j) => setOn(j?.data?.google === true))
      .catch(() => undefined);
  }, []);
  return on;
}

const GoogleMark: React.FC = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false" style={{ flex: 'none' }}>
    <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5a5.6 5.6 0 0 1-2.4 3.3v2.7h3.9c2.3-2.1 3.5-5.2 3.5-9.1z" />
    <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-2.7c-1 .7-2.4 1.2-4 1.2a6.6 6.6 0 0 1-6.2-4.6H1.7v3A12 12 0 0 0 12 24z" />
    <path fill="#FBBC05" d="M5.8 14.9a7.2 7.2 0 0 1 0-5.8V6h-4a12 12 0 0 0 0 12.1l4-3.2z" />
    <path fill="#EA4335" d="M12 4.7c1.8 0 3 .8 3.7 1.4l3.3-3.2A11.9 11.9 0 0 0 12 0 12 12 0 0 0 1.7 6l4.1 3.1C6.8 6.5 9.2 4.7 12 4.7z" />
  </svg>
);

/** The Google button: a plain link into the server-run OAuth flow (the secret and the exchange stay server-side). */
export const GoogleButton: React.FC<{ label: string }> = ({ label }) => {
  const { lang } = useLang();
  if (CLERK_KEY) {
    return (
      <button type="button" className="auth-google" onClick={() => void startClerkGoogle()}>
        <GoogleMark />
        {label}
      </button>
    );
  }
  return (
    <a className="auth-google" href={`/api/auth/google/start?lang=${lang}`}>
      <GoogleMark />
      {label}
    </a>
  );
};

/** What the site says when Google sends the person back with an error code in the address. */
export function googleErrorMsg(A: AuthStrings, code: string): string {
  if (code === 'ACCOUNT_SUSPENDED') return A.errors.suspended;
  if (code === 'PATIENT_ONLY_MODE') return A.errors.patientsOnly;
  return A.errors.googleFailed;
}

/** What the server can really do about email: shown before anyone submits, so no one waits for a message that will not come. */
function useMailMode(): 'smtp' | 'dev' | 'off' | null {
  const [mode, setMode] = useState<'smtp' | 'dev' | 'off' | null>(null);
  useEffect(() => {
    void fetch('/api/auth/access-status')
      .then((r) => r.json())
      .then((j) => setMode(j?.data?.mail ?? null))
      .catch(() => undefined);
  }, []);
  return mode;
}

const MailBanner: React.FC = () => {
  const { t } = useLang();
  const mode = useMailMode();
  if (mode !== 'dev' && mode !== 'off') return null;
  return (
    <div className="auth-panel" role="note">
      <div className="auth-panel-title">
        <AlertIcon size={22} />
        {t.auth.mailWarnTitle}
      </div>
      <p>{mode === 'off' ? t.auth.errors.mailOff : t.auth.mailWarnDev}</p>
    </div>
  );
};

const ErrorBox: React.FC<{ message: string }> = ({ message }) =>
  message ? (
    <div className="auth-error motion-alert-enter" role="alert">
      {message}
    </div>
  ) : null;

/** Where the two-step form stands: two dots and "step 1 of 2" in the page language's own digits. */
export const StepProgress: React.FC<{ step: 1 | 2 }> = ({ step }) => {
  const { t } = useLang();
  const label = fill(t.auth.stepOf, { step, total: 2 });
  return (
    <div className="auth-steps" role="status" aria-label={label}>
      <span className="auth-step-dots" aria-hidden="true">
        <span className="auth-step-dot" data-on="true" />
        <span className="auth-step-dot" data-on={step === 2 ? 'true' : undefined} />
      </span>
      <span className="auth-step-text">{label}</span>
    </div>
  );
};

/** Back to step 1; everything typed on either step stays exactly as it was. */
const BackButton: React.FC<{ onClick: () => void }> = ({ onClick }) => {
  const { t } = useLang();
  return (
    <button type="button" className="auth-linkbtn auth-back" onClick={onClick}>
      <svg className="auth-back-arrow" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M15 5l-7 7 7 7" />
      </svg>
      {t.auth.backStep}
    </button>
  );
};

// ------------------------------------------------------------------------------------------------------- register

/**
 * Create an account, in two steps so neither screen scrolls: the basics up to the date of birth first (with
 * the Google door under them), then the emergency contact and the optional section. One register call at the
 * very end carries the whole intake; a server error naming a step-1 field sends the person back to step 1
 * with the error on that field, never stranding them on step 2.
 */
export const RegisterForm: React.FC<{ onSent: (email: string) => void; onLogin: () => void; onStepChange?: (step: 1 | 2) => void }> = ({ onSent, onLogin, onStepChange }) => {
  const { t, lang } = useLang();
  const A = t.auth;
  const say = useSiteMsg();
  const google = useGoogleEnabled();
  const [step, setStep] = useState<1 | 2>(1);
  const [v, setV] = useState<IntakeState>(emptyIntake);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useSiteMsgState();
  const [fields, setFields] = useState<IntakeErrors & { email?: Msg<SiteStrings>; pw?: Msg<SiteStrings>; pw2?: Msg<SiteStrings> }>({});

  const goStep = (s: 1 | 2) => {
    setStep(s);
    onStepChange?.(s);
  };

  /** Step 1's own answers, checked before the person may move on (the same rules the server enforces). */
  const step1Errors = (): typeof fields => {
    const next: typeof fields = { ...validateIntakeStep(v, 1) };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) next.email = (X) => X.auth.errors.emailInvalid;
    if (!strongEnough(pw)) next.pw = (X) => X.auth.errors.weakPassword;
    else if (pw !== pw2) next.pw2 = (X) => X.auth.errors.mismatch;
    return next;
  };

  const advance = () => {
    const next = step1Errors();
    // step-2 errors from an earlier final attempt stay put; step-1's are replaced by this check
    setFields((prev) => ({ ...Object.fromEntries(INTAKE_STEP2_KEYS.filter((k) => prev[k]).map((k) => [k, prev[k]])), ...next }));
    setError('');
    if (Object.keys(next).length) return;
    goStep(2);
  };

  const back = () => {
    setError('');
    goStep(1);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) return advance();
    const first = step1Errors();
    const next: typeof fields = { ...first, ...validateIntakeStep(v, 2) };
    setFields(next);
    setError('');
    if (Object.keys(next).length) {
      // a step-1 answer gone wrong is fixed on step 1, with its error waiting there
      if (Object.keys(first).length) goStep(1);
      return;
    }
    setBusy(true);
    const r = await authPost('/register', { email: email.trim(), password: pw, ...intakeBody(v, lang) });
    setBusy(false);
    if (r.ok) return onSent(email.trim());
    const key = intakeFieldOf(r.field);
    if (r.field === 'email') {
      setFields({ email: authErrorMsg(r) });
      goStep(1);
    } else if (r.field === 'password') {
      setFields({ pw: authErrorMsg(r) });
      goStep(1);
    } else if (key) {
      setFields({ [key]: authErrorMsg(r) });
      goStep(intakeStepOf(key));
    } else setError(authErrorMsg(r));
  };

  return (
    <>
      {step === 1 && <MailBanner />}
      <ErrorBox message={error} />
      <form className="auth-form auth-form--pairs" onSubmit={submit} noValidate>
        <StepProgress step={step} />
        {step === 1 ? (
          <>
            <IntakeFields v={v} set={setV} errors={fields} say={say} part="names" idPrefix="reg" />
            <IntakeFields v={v} set={setV} errors={fields} say={say} part="phone" idPrefix="reg" />
            <AuthField id="reg-email" label={A.email} icon="mail" type="email" value={email} onChange={setEmail} autoComplete="email" error={say(fields.email) || undefined} />
            <div className="auth-row2">
              <AuthField id="reg-pw" label={A.password} icon="lock" type="password" value={pw} onChange={setPw} autoComplete="new-password" ariaDescribedBy="reg-pw-hint" error={say(fields.pw) || undefined} />
              <AuthField id="reg-pw2" label={A.confirmPassword} icon="lock" type="password" value={pw2} onChange={setPw2} autoComplete="new-password" error={say(fields.pw2) || undefined} />
            </div>
            {/* the rule belongs to both halves of the row, so it sits under the row at full width, on one line */}
            <p id="reg-pw-hint" className="auth-hint auth-pw-hint">
              {A.passwordRule}
            </p>
            <IntakeFields v={v} set={setV} errors={fields} say={say} part="dob" idPrefix="reg" />
          </>
        ) : (
          <IntakeFields v={v} set={setV} errors={fields} say={say} part="rest" autoFocusFirst idPrefix="reg" />
        )}
        <button type="submit" disabled={busy} className="auth-submit">
          {busy ? t.common.loading : step === 1 ? A.registerBtn : A.registerFinishBtn}
        </button>
        {step === 2 && (
          <div className="auth-switch">
            <BackButton onClick={back} />
          </div>
        )}
      </form>
      {step === 1 && google && (
        <>
          <div className="auth-or">{A.orLabel}</div>
          <GoogleButton label={A.googleSignup} />
        </>
      )}
      {step === 1 && (
        <div className="auth-switch">
          <button type="button" className="auth-linkbtn" onClick={onLogin}>
            {A.haveAccount}
          </button>
        </div>
      )}
    </>
  );
};

// ------------------------------------------------------------------------------------------------------- complete (Google)

/** The session token, wherever "keep me signed in" put it — the completion screen runs inside a session. */
const savedToken = () => {
  try {
    return localStorage.getItem('marjea_token') ?? sessionStorage.getItem('marjea_token') ?? '';
  } catch {
    return '';
  }
};

async function authGet(path: string): Promise<AuthResult> {
  try {
    const res = await fetch(`/api/auth${path}`, { headers: { Accept: 'application/json', Authorization: `Bearer ${savedToken()}` }, cache: 'no-store' });
    const json = await res.json().catch(() => null);
    if (!json) return { ok: false, status: res.status, code: 'NETWORK' };
    const ok = res.ok && json?.success !== false;
    return { ok, status: res.status, code: ok ? '' : json?.error?.code ?? 'ERROR', field: json?.error?.details?.field, data: json?.data };
  } catch {
    return { ok: false, status: 0, code: 'NETWORK' };
  }
}

async function authPostAuthed(path: string, body: unknown): Promise<AuthResult> {
  try {
    const res = await fetch(`/api/auth${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${savedToken()}` },
      body: JSON.stringify(body),
      cache: 'no-store',
    });
    const json = await res.json().catch(() => null);
    if (!json) return { ok: false, status: res.status, code: 'NETWORK' };
    const ok = res.ok && json?.success !== false;
    return { ok, status: res.status, code: ok ? '' : json?.error?.code ?? 'ERROR', field: json?.error?.details?.field, data: json?.data };
  } catch {
    return { ok: false, status: 0, code: 'NETWORK' };
  }
}

/**
 * "Complete your data": shown once to a person who signed in with Google, whose profile still misses the
 * answers registration asks for. The name arrives from Google (first name and family name, split here) and
 * stays editable; there is no password and no confirmation email — Google already proved the address.
 * Unlike registration this stays one page: it is short enough already.
 */
export const CompleteProfileForm: React.FC<{ onDone: (patch: { fullNameAr: string; fullNameEn: string }) => void }> = ({ onDone }) => {
  const { t, lang } = useLang();
  const A = t.auth;
  const say = useSiteMsg();
  const [v, setV] = useState<IntakeState>(emptyIntake);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useSiteMsgState();
  const [fields, setFields] = useState<IntakeErrors>({});
  const loaded = useRef(false);

  useEffect(() => {
    if (loaded.current) return;
    loaded.current = true;
    void authGet('/complete-profile').then((r) => {
      if (!r.ok || !r.data) return;
      const d = r.data;
      const full = (lang === 'ar' ? d.fullNameAr : d.fullNameEn) || d.fullNameEn || d.fullNameAr || '';
      const [first, ...rest] = full.trim().split(/\s+/);
      setV({
        firstName: first ?? '',
        familyName: rest.join(' '),
        phone: d.phone ?? '',
        dob: dobPartsOf(d.dateOfBirth),
        ecName: d.emergencyContactName ?? '',
        ecPhone: d.emergencyContactPhone ?? '',
        blood: d.bloodType ?? '',
        height: d.heightCm != null ? String(d.heightCm) : '',
        weight: d.weightKg != null ? String(d.weightKg) : '',
      });
    });
  }, [lang]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = validateIntake(v);
    setFields(next);
    setError('');
    if (Object.keys(next).length) return;
    setBusy(true);
    const r = await authPostAuthed('/complete-profile', intakeBody(v, lang));
    setBusy(false);
    if (r.ok) return onDone({ fullNameAr: r.data.fullNameAr, fullNameEn: r.data.fullNameEn });
    const key = intakeFieldOf(r.field);
    if (key) setFields({ [key]: authErrorMsg(r) });
    else setError(authErrorMsg(r));
  };

  return (
    <>
      <ErrorBox message={error} />
      <form className="auth-form auth-form--pairs" onSubmit={submit} noValidate>
        <IntakeFields v={v} set={setV} errors={fields} say={say} idPrefix="cmp" />
        <button type="submit" disabled={busy} className="auth-submit">
          {busy ? t.common.loading : A.completeBtn}
        </button>
      </form>
    </>
  );
};

// ------------------------------------------------------------------------------------------------------- forgot

export const ForgotForm: React.FC<{ onSent: (email: string) => void; onLogin: () => void }> = ({ onSent, onLogin }) => {
  const { t, lang } = useLang();
  const A = t.auth;
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useSiteMsgState();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) return setError((X) => X.auth.errors.emailInvalid);
    setBusy(true);
    const r = await authPost('/forgot-password', { email: email.trim(), lang });
    setBusy(false);
    if (r.ok) onSent(email.trim());
    else setError(authErrorMsg(r));
  };

  return (
    <>
      <MailBanner />
      <ErrorBox message={error} />
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField id="fp-email" label={A.email} icon="mail" type="email" value={email} onChange={setEmail} autoComplete="email" autoFocus />
        <button type="submit" disabled={busy} className="auth-submit">
          {busy ? t.common.loading : A.sendLink}
        </button>
      </form>
      <div className="auth-switch">
        <button type="button" className="auth-linkbtn" onClick={onLogin}>
          {A.backToLogin}
        </button>
      </div>
    </>
  );
};

// ------------------------------------------------------------------------------------------------------- reset

export const ResetForm: React.FC<{ token: string; onDone: () => void; onAskAgain: () => void }> = ({ token, onDone, onAskAgain }) => {
  const { t, lang } = useLang();
  const A = t.auth;
  const say = useSiteMsg();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useSiteMsgState();
  const [fields, setFields] = useState<{ pw?: Msg<SiteStrings>; pw2?: Msg<SiteStrings> }>({});
  const [dead, setDead] = useState(false);

  if (dead) return <DeadLink onAskAgain={onAskAgain} />;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const next: typeof fields = {};
    if (!strongEnough(pw)) next.pw = (X) => X.auth.errors.weakPassword;
    else if (pw !== pw2) next.pw2 = (X) => X.auth.errors.mismatch;
    setFields(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    const r = await authPost('/reset-password', { token, newPassword: pw, lang });
    setBusy(false);
    if (r.ok) return onDone();
    if (r.code === 'LINK_INVALID') return setDead(true);
    setError(authErrorMsg(r));
  };

  return (
    <>
      <ErrorBox message={error} />
      <form className="auth-form" onSubmit={submit} noValidate>
        <AuthField id="rs-pw" label={A.newPassword} icon="lock" type="password" value={pw} onChange={setPw} autoComplete="new-password" hint={A.passwordRule} error={say(fields.pw) || undefined} autoFocus />
        <AuthField id="rs-pw2" label={A.confirmPassword} icon="lock" type="password" value={pw2} onChange={setPw2} autoComplete="new-password" error={say(fields.pw2) || undefined} />
        <button type="submit" disabled={busy} className="auth-submit">
          {busy ? t.common.loading : A.resetBtn}
        </button>
      </form>
    </>
  );
};

const DeadLink: React.FC<{ onAskAgain: () => void }> = ({ onAskAgain }) => {
  const { t } = useLang();
  const A = t.auth;
  return (
    <div className="auth-panel" role="alert">
      <div className="auth-panel-title">
        <AlertIcon size={22} />
        {A.linkInvalidTitle}
      </div>
      <p>{A.linkInvalidBody}</p>
      <button type="button" className="auth-submit" onClick={onAskAgain}>
        {A.forgotLink}
      </button>
    </div>
  );
};

// ------------------------------------------------------------------------------------------------------- verify

/** Opens the confirmation link: the token in the address is sent once, then the person is asked to sign in. */
export const VerifyPanel: React.FC<{ token: string; onLogin: () => void; onAskAgain: () => void }> = ({ token, onLogin, onAskAgain }) => {
  const { t } = useLang();
  const A = t.auth;
  const [state, setState] = useState<'working' | 'ok' | 'bad'>('working');
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current) return; // the link works once: never send it twice
    sent.current = true;
    void authPost('/verify-email', { token }).then((r) => setState(r.ok ? 'ok' : 'bad'));
  }, [token]);

  if (state === 'working') {
    return (
      <p className="auth-hint" role="status" style={{ textAlign: 'center' }}>
        {A.verifying}
      </p>
    );
  }
  if (state === 'bad') return <DeadLink onAskAgain={onAskAgain} />;
  return (
    <div className="auth-panel" role="status">
      <div className="auth-panel-title">
        <CheckIcon />
        {A.verifiedTitle}
      </div>
      <p>{A.verifiedBody}</p>
      <button type="button" className="auth-submit" onClick={onLogin}>
        {A.cardTitle}
      </button>
    </div>
  );
};

// ------------------------------------------------------------------------------------------------------- inbox

export const InboxPanel: React.FC<{ kind: 'register' | 'forgot'; email: string; onBack: () => void; onVerified?: () => void }> = ({ kind, email, onBack, onVerified }) => {
  const { t, lang } = useLang();
  const A = t.auth;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useSiteMsgState();
  const [error, setError] = useSiteMsgState();
  const [dev, setDev] = useState(false);
  const [emailCode, setEmailCode] = useState('');
  const [phoneCode, setPhoneCode] = useState('');

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const r = await authPost('/verify-code', { email, emailCode, phoneCode });
    setBusy(false);
    if (r.ok) onVerified?.();
    else setError(authErrorMsg(r));
  };

  useEffect(() => {
    void fetch('/api/auth/access-status')
      .then((r) => r.json())
      .then((j) => setDev(j?.data?.mail === 'dev'))
      .catch(() => undefined);
  }, []);

  const again = async () => {
    setBusy(true);
    setNote('');
    setError('');
    const r = await authPost(kind === 'register' ? '/resend-verification' : '/forgot-password', { email, lang });
    setBusy(false);
    if (r.ok) setNote((X) => X.auth.resent);
    else setError(authErrorMsg(r));
  };

  return (
    <>
      <div className="auth-panel">
        <p dir="auto">{fill(kind === 'register' ? A.inboxRegister : A.inboxForgot, { email })}</p>
        <p className="auth-hint">{A.inboxSpam}</p>
        {dev && (
          <p className="auth-hint" role="note">
            {A.devMail}
            {kind === 'register' && ` ${A.devSms}`}
          </p>
        )}
      </div>
      {kind === 'register' && (
        <form onSubmit={(e) => void confirm(e)} noValidate>
          <AuthField id="code-email" label={A.emailCodeLabel} icon="mail" value={emailCode} onChange={(x) => setEmailCode(x.replace(/\D/g, ''))} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus />
          <AuthField id="code-phone" label={A.phoneCodeLabel} icon="phone" value={phoneCode} onChange={(x) => setPhoneCode(x.replace(/\D/g, ''))} inputMode="numeric" autoComplete="off" maxLength={6} />
          <ErrorBox message={error} />
          <button type="submit" className="auth-submit" disabled={busy || emailCode.length !== 6 || phoneCode.length !== 6}>
            {A.confirmCodes}
          </button>
        </form>
      )}
      {kind !== 'register' && <ErrorBox message={error} />}
      {note && (
        <p className="auth-hint" role="status" style={{ textAlign: 'center' }}>
          {note}
        </p>
      )}
      <div className="auth-switch">
        <button type="button" className="auth-linkbtn" disabled={busy} onClick={() => void again()}>
          {A.resend}
        </button>
        <button type="button" className="auth-linkbtn" onClick={onBack}>
          {A.backToLogin}
        </button>
      </div>
    </>
  );
};
