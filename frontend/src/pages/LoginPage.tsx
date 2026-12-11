import React, { useEffect, useRef, useState } from 'react';
import { BrandMark } from '../components/BrandMark';
import { LivingBackdrop } from '../components/LivingBackdrop.js';
import { AuthArt } from '../components/AuthArt.js';
import { ThemeToggle } from '../components/ThemeToggle.js';
import { ShieldIcon, UserIcon } from '../components/LineIcon.js';
import { useAuth } from '../context/AuthContext.js';
import { useLang } from '../context/LangContext.js';
import { useSiteMsgState, type Msg, type SiteStrings } from '../app/useMsg.js';
import { AuthField, CompleteProfileForm, ForgotForm, GoogleButton, InboxPanel, RegisterForm, ResetForm, VerifyPanel, authErrorMsg, authPost, googleErrorMsg, useGoogleEnabled } from './AccessForms.js';
import { clerkSessionToken, endClerkSession } from '../lib/clerk.js';

/** Which screen the card shows. The address can open some of them directly (the links in the emails, the Google return). */
export type AccessMode = 'login' | 'register' | 'forgot' | 'reset' | 'verify' | 'inbox-register' | 'inbox-forgot' | 'complete' | 'google' | 'google-error';

interface LoginPageProps {
  setCurrentView: (view: string) => void;
  /** Open on another screen, e.g. from an emailed link. */
  initialMode?: AccessMode;
  /** The token from an emailed link (confirm email or reset password). */
  token?: string;
  /** Called when the person leaves an emailed link's screen, so the app can clear it from the address. */
  onLeaveLink?: () => void;
}

/** The one shared password of the synthetic demo accounts (shown on the page and in the seed). */
const DEMO_PASSWORD = 'Password123!';
const DEMO_EMAIL = 'patient@marjea.health';

export const LoginPage: React.FC<LoginPageProps> = ({ setCurrentView, initialMode = 'login', token = '', onLeaveLink }) => {
  const { t, isRtl, lang, setLang } = useLang();
  const A = t.auth;
  const { login, updateUser } = useAuth();
  const google = useGoogleEnabled();

  const [mode, setMode] = useState<AccessMode>(initialMode === 'google-error' ? 'login' : initialMode);
  /** Which step of the two-step registration form is showing, so the subtitle can follow it. */
  const [authStep, setAuthStep] = useState<1 | 2>(1);
  const [sentTo, setSentTo] = useState('');
  const [flash, setFlash] = useSiteMsgState();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useSiteMsgState(initialMode === 'google-error' ? (X) => googleErrorMsg(X.auth, token) : '');
  const [unverified, setUnverified] = useState(false);

  // PATIENT-ONLY MODE: only the patient demo account exists.
  // To restore all accounts, revert commit on branch feat/patient-only-login.
  const demoName = A.demoName;
  const demoDesc = A.demoDesc;

  const go = (next: AccessMode) => {
    setMode(next);
    setAuthStep(1);
    setErrorMsg('');
    setFlash('');
    setUnverified(false);
  };
  /** Leaving a screen that was opened by an emailed link: back to plain sign-in, with the link out of the address. */
  const toLogin = (message: Msg<SiteStrings> = '') => {
    onLeaveLink?.();
    go('login');
    setFlash(message);
  };

  /** Every door ends here: store the session, then either the workspace, or — once — the completion screen. */
  const finishSignIn = (data: any, keep: boolean) => {
    // PATIENT-ONLY MODE: only patients may access the app through this login page.
    // To restore full access, revert commit on branch feat/patient-only-login.
    if (!data.user.patientProfileId) {
      setErrorMsg((X) => X.auth.errors.patientsOnly);
      return;
    }
    login(data.token, data.user, keep);
    if (data.user.profileComplete === false) {
      go('complete');
      return;
    }
    setCurrentView('portal');
  };

  /** Signs in with what is typed, or with `creds` when given (a state update is not visible to the request in the same click). */
  const handleLoginSubmit = async (e?: React.FormEvent, creds?: { email: string; password: string }) => {
    e?.preventDefault();
    setLoading(true);
    setErrorMsg('');
    setUnverified(false);
    const r = await authPost('/login', { email: (creds?.email ?? email).trim(), password: creds?.password ?? password, remember });
    setLoading(false);
    if (!r.ok) {
      setUnverified(r.code === 'EMAIL_NOT_VERIFIED');
      setErrorMsg(authErrorMsg(r));
      return;
    }
    finishSignIn(r.data, remember);
  };

  // Returning from Google: the address carries a one-time code; swap it for the session, exactly once.
  const exchanged = useRef(false);
  useEffect(() => {
    if (mode !== 'google' || exchanged.current) return;
    exchanged.current = true;
    setLoading(true);
    const exchange = token === 'clerk' ? clerkSessionToken().then((t) => authPost('/clerk/exchange', { token: t })) : authPost('/google/exchange', { token });
    void exchange.then((r) => {
      setLoading(false);
      if (token === 'clerk') void endClerkSession();
      if (!r.ok) {
        go('login');
        setErrorMsg(authErrorMsg(r));
        return;
      }
      onLeaveLink?.();
      finishSignIn(r.data, true);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, token]);

  const handleQuickLogin = () => {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    void handleLoginSubmit(undefined, { email: DEMO_EMAIL, password: DEMO_PASSWORD });
  };

  const resendConfirmation = async () => {
    const r = await authPost('/resend-verification', { email: email.trim(), lang });
    if (r.ok) {
      setSentTo(email.trim());
      go('inbox-register');
    } else {
      setErrorMsg(authErrorMsg(r));
    }
  };

  const heading: Record<AccessMode, { title: string; sub: string }> = {
    login: { title: A.cardTitle, sub: A.cardWelcome },
    register: { title: A.registerTitle, sub: authStep === 2 ? A.step2Welcome : A.registerWelcome },
    forgot: { title: A.forgotTitle, sub: A.forgotWelcome },
    reset: { title: A.resetTitle, sub: A.resetWelcome },
    verify: { title: A.verifiedTitle, sub: '' },
    'inbox-register': { title: A.inboxTitle, sub: '' },
    'inbox-forgot': { title: A.inboxTitle, sub: '' },
    complete: { title: A.completeTitle, sub: A.completeWelcome },
    google: { title: A.cardTitle, sub: '' },
    'google-error': { title: A.cardTitle, sub: A.cardWelcome },
  };
  // the confirm-email screen shows its own result, so its title is the neutral one until it knows
  const head = mode === 'verify' ? { title: A.cardTitle, sub: '' } : heading[mode];

  return (
    <div className="auth" data-busy={loading || undefined}>
      <LivingBackdrop />
      <header className="auth-top">
        <button type="button" className="auth-brand" onClick={() => setCurrentView('home')} aria-label={`${t.brand.name} · ${t.nav.home}`}>
          <BrandMark className="site-logo" size={48} />
          <span className="auth-brand-text">
            <strong>{t.brand.name}</strong>
            <span>{t.brand.tagline}</span>
          </span>
        </button>
        <div className="auth-tools">
          <ThemeToggle compact />
          <button type="button" className="site-act" lang={lang === 'ar' ? 'en' : 'ar'} onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} aria-label={lang === 'ar' ? 'English' : 'العربية'}>
            <span className="site-act-code" aria-hidden="true">{lang === 'ar' ? 'EN' : 'AR'}</span>
          </button>
        </div>
      </header>
      <AuthArt title={A.heroTitle} sub={A.heroSub} points={[A.heroPoint1, A.heroPoint2, A.heroPoint3]} dir={isRtl ? 'rtl' : 'ltr'} />
      <div className="auth-stage">
        <div className="auth-card motion-stagger" dir={isRtl ? 'rtl' : 'ltr'}>
          <div className="auth-head">
            <span className="auth-eyebrow">
              <ShieldIcon />
              {A.portalLabel}
            </span>
            <h1 className="auth-title">{head.title}</h1>
            {head.sub && <p className={mode === 'register' ? 'auth-sub auth-sub--oneline' : 'auth-sub'}>{head.sub}</p>}
          </div>

          {mode === 'login' && (
            <>
              {flash && (
                <div className="auth-panel" role="status">
                  <p>{flash}</p>
                </div>
              )}
              {errorMsg && (
                <div id="login-error" className="auth-error motion-alert-enter" role="alert">
                  {errorMsg}
                  {unverified && (
                    <>
                      {' '}
                      <button type="button" className="auth-linkbtn" onClick={() => void resendConfirmation()}>
                        {A.resend}
                      </button>
                    </>
                  )}
                </div>
              )}

              <form className="auth-form" onSubmit={handleLoginSubmit}>
                <AuthField id="login-email" label={A.email} icon="mail" type="email" value={email} onChange={setEmail} autoComplete="username" />
                <AuthField id="login-password" label={A.password} icon="lock" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
                <div className="auth-options">
                  <label className="auth-check">
                    <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
                    <span className="auth-check-box" aria-hidden="true">
                      <svg viewBox="0 0 16 16" fill="none">
                        <path d="M3.5 8.5l3 3 6-7" />
                      </svg>
                    </span>
                    {A.rememberMe}
                  </label>
                  <button type="button" className="auth-linkbtn" onClick={() => go('forgot')}>
                    {A.forgotLink}
                  </button>
                </div>
                <button type="submit" disabled={loading} className="auth-submit">
                  {loading ? t.common.loading : A.loginBtn}
                  <svg className="auth-submit-arrow" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>
              </form>

              <div className="auth-or">{A.orLabel}</div>
              {google && <GoogleButton label={A.googleLogin} />}
              <button type="button" className="auth-demo" disabled={loading} aria-busy={loading || undefined} title={`${demoName}\n${loading ? A.signingIn : demoDesc}`} onClick={handleQuickLogin}>
                <UserIcon />
                {A.quickLogin}
              </button>

              <div className="auth-switch auth-switch--center">
                <button type="button" className="auth-linkbtn" onClick={() => go('register')}>
                  {A.createAccount}
                </button>
              </div>
            </>
          )}

          {mode === 'register' && (
            <RegisterForm
              onSent={(to) => {
                setSentTo(to);
                go('inbox-register');
              }}
              onLogin={() => go('login')}
              onStepChange={setAuthStep}
            />
          )}

          {mode === 'forgot' && (
            <ForgotForm
              onSent={(to) => {
                setSentTo(to);
                go('inbox-forgot');
              }}
              onLogin={() => toLogin()}
            />
          )}

          {mode === 'reset' && <ResetForm token={token} onDone={() => toLogin((X) => X.auth.resetDone)} onAskAgain={() => go('forgot')} />}

          {mode === 'verify' && <VerifyPanel token={token} onLogin={() => toLogin()} onAskAgain={() => go('forgot')} />}

          {(mode === 'inbox-register' || mode === 'inbox-forgot') && (
            <InboxPanel kind={mode === 'inbox-register' ? 'register' : 'forgot'} email={sentTo} onBack={() => go('login')} onVerified={() => toLogin((X) => X.auth.verifiedBody)} />
          )}

          {mode === 'google' && (
            <p className="auth-hint" role="status" style={{ textAlign: 'center' }}>
              {A.googleSigningIn}
            </p>
          )}

          {mode === 'complete' && (
            <CompleteProfileForm
              onDone={(patch) => {
                updateUser({ ...patch, profileComplete: true });
                setCurrentView('portal');
              }}
            />
          )}
        </div>
      </div>
      <p className="auth-foot">
        © {new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : 'en-GB', { useGrouping: false }).format(2026)} {t.brand.name}. {t.landing.footerRights}
      </p>
    </div>
  );
};
