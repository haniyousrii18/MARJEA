import React, { useCallback, useEffect, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { appT } from '../app/i18n/index.js';
import { AppIcon } from '../app/AppIcons.js';
import { formatDate, fill, localDigits } from '../app/format.js';
import type { EmergencyEssentials } from '../app/health/emergency.js';
import '../styles/share.css';
import '../styles/emergency.css';

/**
 * What anyone sees after scanning the QR on a patient's physical emergency card: a read-only,
 * essentials-only page, no account and no app. The token is the part of the address after
 * "#/emergency/"; browsers never send the fragment to a server, so it stays out of access logs
 * and referrers, and it is posted in the body to the API. Nothing here is written to storage.
 * An unknown token and a revoked card answer identically — a dead card reveals nothing.
 */
type State = { kind: 'loading' } | { kind: 'ready'; essentials: EmergencyEssentials } | { kind: 'error'; code: string };

export const readEmergencyToken = (): string | null => {
  const m = /^#\/emergency\/([A-Za-z0-9_-]{20,64})(?:\?[^#]*)?$/.exec(window.location.hash);
  return m ? m[1] : null;
};

export const isEmergencyRoute = () => window.location.hash.startsWith('#/emergency/');

export const EmergencyView: React.FC = () => {
  const [token] = useState(readEmergencyToken);
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [uiLang, setUiLang] = useState<'ar' | 'en'>(() => (document.documentElement.lang === 'en' ? 'en' : 'ar'));

  const load = useCallback(async () => {
    if (!token) return setState({ kind: 'error', code: 'EMERGENCY_CARD_NOT_FOUND' });
    setState({ kind: 'loading' });
    try {
      const res = await fetch('/api/emergency-view/view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ token }),
        cache: 'no-store',
        referrerPolicy: 'no-referrer',
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) return setState({ kind: 'ready', essentials: json.data.essentials });
      setState({ kind: 'error', code: json?.error?.code ?? 'default' });
    } catch {
      setState({ kind: 'error', code: 'NETWORK' });
    }
  }, [token]);

  useEffect(() => {
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    const ref = document.createElement('meta');
    ref.name = 'referrer';
    ref.content = 'no-referrer';
    document.head.append(meta, ref);
    void load();
    return () => {
      meta.remove();
      ref.remove();
    };
  }, [load]);

  const T = appT[uiLang].health.emergencyView;
  const dir = uiLang === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    const root = document.documentElement;
    root.lang = uiLang;
    root.dir = dir;
    document.title = `${T.heading} | ${T.brand}`;
  }, [uiLang, dir, T]);

  const e = state.kind === 'ready' ? state.essentials : null;
  const name = e ? (uiLang === 'ar' ? e.nameAr || e.nameEn : e.nameEn || e.nameAr) : '';
  const severity = (s: string | null) => (s ? (T.severity as Record<string, string>)[s] : undefined);
  const tel = e?.emergencyContact.phone ? e.emergencyContact.phone.replace(/[^\d+]/g, '') : null;

  const section = (title: string, items: React.ReactNode, empty: string) => (
    <section className="na-emg-sec">
      <h2>{title}</h2>
      {items ?? <p className="na-emg-empty">{empty}</p>}
    </section>
  );

  return (
    <div className="sv-page" dir={dir} lang={uiLang}>
      <header className="sv-bar">
        <span className="sv-brand">
          <BrandMark size={28} />
          {T.brand}
        </span>
        <span className="sv-bar-end">
          <span className="sv-ro">
            <AppIcon name="alert" size={14} />
            {T.badge}
          </span>
          <button
            type="button"
            className="sv-lang sv-noprint"
            lang={uiLang === 'ar' ? 'en' : 'ar'}
            aria-label={T.langSwitchLabel}
            onClick={() => setUiLang(uiLang === 'ar' ? 'en' : 'ar')}
          >
            {T.langSwitch}
          </button>
        </span>
      </header>
      <main className="sv-main" id="main" tabIndex={-1}>
        {state.kind === 'loading' && (
          <div className="sv-state sv-state--loading" role="status" aria-live="polite">
            <p>{T.loading}</p>
            <div className="sv-skel" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </div>
          </div>
        )}
        {state.kind === 'error' && (
          <div className="sv-state sv-state--error" role="alert">
            <span className="sv-state-icon" aria-hidden="true">
              <AppIcon name={state.code === 'NETWORK' ? 'refresh' : state.code === 'RATE_LIMITED' ? 'clock' : 'alert'} size={26} />
            </span>
            <h1>{((T.errors as Record<string, { title: string; body: string }>)[state.code] ?? T.errors.default).title}</h1>
            <p>{((T.errors as Record<string, { title: string; body: string }>)[state.code] ?? T.errors.default).body}</p>
            {(state.code === 'NETWORK' || state.code === 'RATE_LIMITED' || state.code === 'default') && (
              <button type="button" className="sv-btn" onClick={() => void load()}>
                <AppIcon name="refresh" size={16} />
                {appT[uiLang].health.common.retry}
              </button>
            )}
          </div>
        )}
        {e && (
          <div className="na-emg-page">
            <div className="na-emg-id">
              <div>
                <h1>{name}</h1>
                <p className="na-emg-heading">{T.heading}</p>
              </div>
              <div className="na-emg-blood">
                <span>{T.bloodType}</span>
                <strong dir="ltr">{e.bloodType ?? '—'}</strong>
                {!e.bloodType && <small>{T.bloodUnknown}</small>}
              </div>
            </div>

            <section className="na-emg-sec na-emg-sec--allergy">
              <h2>
                <AppIcon name="alert" size={18} /> {T.allergies}
              </h2>
              {e.allergies.length ? (
                <ul className="na-emg-list">
                  {e.allergies.map((a, i) => (
                    <li key={i}>
                      <strong>{uiLang === 'ar' ? a.nameAr || a.nameEn : a.nameEn || a.nameAr}</strong>
                      {[a.reaction, severity(a.severity)].filter(Boolean).length > 0 && (
                        <span>{[a.reaction, severity(a.severity)].filter(Boolean).join(' · ')}</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="na-emg-empty">{T.noAllergies}</p>
              )}
            </section>

            {section(
              T.conditions,
              e.conditions.length ? (
                <ul className="na-emg-list">
                  {e.conditions.map((c, i) => (
                    <li key={i}>
                      <strong>{c}</strong>
                    </li>
                  ))}
                </ul>
              ) : null,
              T.noConditions
            )}

            {section(
              T.medications,
              e.medications.length ? (
                <ul className="na-emg-list">
                  {e.medications.map((m, i) => (
                    <li key={i}>
                      <strong>{m.name}</strong>
                      {[m.dose, m.frequency].filter(Boolean).length > 0 && (
                        <span>{[m.dose, m.frequency].filter(Boolean).join(' · ')}</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null,
              T.noMedications
            )}

            <section className="na-emg-sec">
              <h2>{T.emergencyContact}</h2>
              {e.emergencyContact.name || e.emergencyContact.phone ? (
                <div className="na-emg-contact">
                  <div>
                    {e.emergencyContact.name && <strong>{e.emergencyContact.name}</strong>}
                    {e.emergencyContact.phone && (
                      <span dir="ltr">{localDigits(uiLang, e.emergencyContact.phone)}</span>
                    )}
                  </div>
                  {tel && (
                    <a className="sv-btn na-emg-call" href={`tel:${tel}`}>
                      <AppIcon name="phone" size={16} />
                      {T.call}
                    </a>
                  )}
                </div>
              ) : (
                <p className="na-emg-empty">{T.noContact}</p>
              )}
            </section>

            {e.lastUpdatedAt && (
              <p className="na-emg-updated">
                <AppIcon name="clock" size={15} />
                {fill(T.lastUpdated, { date: formatDate(uiLang, e.lastUpdatedAt, true) })}
              </p>
            )}
            <p className="na-emg-note">{T.note}</p>
          </div>
        )}
      </main>
    </div>
  );
};
