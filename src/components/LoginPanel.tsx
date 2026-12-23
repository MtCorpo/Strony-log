import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Eye,
  EyeOff,
  Globe,
  Lock,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AuthMode, Lang, LoginAppConfig } from '../data/apps';
import { resolveAssetUrl } from '../utils/assetUrl';
import { SocialIconRow } from './SocialIcons';

interface LoginPanelProps {
  app: LoginAppConfig;
  lang: Lang;
  onLangChange: (lang: Lang) => void;
  /** Render slightly compact inside phone mockup frame or full-height */
  variant?: 'stage' | 'embedded';
}

interface SessionState {
  method: string;
  identifier: string;
  isGuest: boolean;
}

export const LoginPanel: React.FC<LoginPanelProps> = ({
  app,
  lang,
  onLangChange,
  variant = 'stage',
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [session, setSession] = useState<SessionState | null>(null);
  const [activeModal, setActiveModal] = useState<'terms' | 'privacy' | 'ai' | 'sl' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const resolvedImage = resolveAssetUrl(app.image);

  // Reset form state when switching between apps
  useEffect(() => {
    setMode('login');
    setIdentifier('');
    setFullName('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setErrorMsg(null);
    setInfoNotice(null);
    setSession(null);
    setActiveModal(null);
    setIsSubmitting(false);
    setHeroImgFailed(false);
  }, [app.id]);

  const isLight = app.theme === 'light';
  const slicePct = app.heroBottomPct - app.heroTopCutPct;
  const heroPaddingTop = (slicePct / 100) * 177.778;
  const heroImageTopPct = -(app.heroTopCutPct / slicePct) * 100;

  const t = {
    register: lang === 'pl' ? 'Rejestracja' : 'Register',
    login: lang === 'pl' ? 'Logowanie' : 'Sign in',
    logout: lang === 'pl' ? 'Wyloguj' : 'Log out',
    passwordLabel: lang === 'pl' ? 'Hasło' : 'Password',
    confirmPasswordLabel: lang === 'pl' ? 'Powtórz hasło' : 'Confirm password',
    fullNameLabel: lang === 'pl' ? 'Imię i nazwisko' : 'Full name',
    fullNamePlaceholder: lang === 'pl' ? 'np. Jan Kowalski' : 'e.g. Alex Morgan',
    forgot: lang === 'pl' ? 'Zapomniałeś hasła?' : 'Forgot password?',
    terms: lang === 'pl' ? 'Regulamin' : 'Terms',
    privacy: lang === 'pl' ? 'Polityka prywatności' : 'Privacy Policy',
    support: lang === 'pl' ? 'Pomoc techniczna:' : 'Support:',
    registerHeading: lang === 'pl' ? 'Utwórz konto' : 'Create account',
    registerSub:
      lang === 'pl'
        ? `Dołącz do platformy ${app.name}`
        : `Join the ${app.name} platform`,
    registerButton: lang === 'pl' ? 'Zarejestruj się' : 'Create account',
    forgotHeading: lang === 'pl' ? 'Odzyskiwanie hasła' : 'Reset password',
    forgotSub:
      lang === 'pl'
        ? 'Podaj e-mail przypisany do konta, aby otrzymać link resetujący.'
        : 'Enter your account email to receive a password reset link.',
    sendReset: lang === 'pl' ? 'Wyślij link resetujący' : 'Send reset link',
    backToLogin: lang === 'pl' ? 'Wróć do logowania' : 'Back to sign in',
    haveAccount: lang === 'pl' ? 'Masz już konto?' : 'Already have an account?',
    acceptTermsText:
      lang === 'pl'
        ? 'Akceptuję Regulamin oraz Politykę prywatności.'
        : 'I accept the Terms and Privacy Policy.',
    sessionTitle: lang === 'pl' ? 'Sesja aktywna' : 'Session active',
    guestTag: lang === 'pl' ? 'Tryb gościa' : 'Guest access',
    loggedInAs: lang === 'pl' ? 'Zalogowano jako:' : 'Signed in as:',
    viaLabel: lang === 'pl' ? 'Metoda:' : 'Method:',
    demoBanner:
      lang === 'pl'
        ? 'Podgląd interaktywny — brak połączenia z produkcyjnym backendem.'
        : 'Interactive preview — not connected to a live backend.',
    close: lang === 'pl' ? 'Zamknij' : 'Close',
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoNotice(null);

    if (mode === 'forgot') {
      if (!identifier.trim()) {
        setErrorMsg(
          lang === 'pl'
            ? 'Wpisz adres e-mail lub login.'
            : 'Please enter your email or username.',
        );
        return;
      }
      setInfoNotice(
        lang === 'pl'
          ? `Link do resetu hasła został przygotowany dla: ${identifier.trim()}`
          : `Password reset instructions prepared for: ${identifier.trim()}`,
      );
      return;
    }

    if (!identifier.trim()) {
      setErrorMsg(
        lang === 'pl'
          ? 'Podaj e-mail lub login użytkownika.'
          : 'Please enter your email or username.',
      );
      return;
    }

    if (password.length < 4) {
      setErrorMsg(
        lang === 'pl'
          ? 'Hasło powinno mieć co najmniej 4 znaki.'
          : 'Password must be at least 4 characters.',
      );
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setErrorMsg(lang === 'pl' ? 'Podaj imię i nazwisko.' : 'Please enter your full name.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg(lang === 'pl' ? 'Hasła nie są identyczne.' : 'Passwords do not match.');
        return;
      }
      if (!acceptTerms) {
        setErrorMsg(
          lang === 'pl'
            ? 'Zaakceptuj regulamin, aby kontynuować.'
            : 'Please accept the terms to continue.',
        );
        return;
      }
    }

    setIsSubmitting(true);
    window.setTimeout(() => {
      setIsSubmitting(false);
      setSession({
        method: mode === 'register' ? (lang === 'pl' ? 'Rejestracja' : 'Registration') : 'E-mail / ID',
        identifier: mode === 'register' ? fullName.trim() : identifier.trim(),
        isGuest: false,
      });
    }, 220);
  };

  const handleGuest = () => {
    setErrorMsg(null);
    setInfoNotice(null);
    setSession({
      method: lang === 'pl' ? 'Gość / Tymczasowy' : 'Guest / Temporary',
      identifier: lang === 'pl' ? 'Gość' : 'Guest',
      isGuest: true,
    });
  };

  const handleSocial = (provider: string) => {
    setErrorMsg(null);
    setInfoNotice(null);
    setSession({
      method: provider,
      identifier: `${provider} User`,
      isGuest: false,
    });
  };

  const handleLogout = () => {
    setSession(null);
    setMode('login');
    setPassword('');
    setConfirmPassword('');
    setErrorMsg(null);
    setInfoNotice(
      lang === 'pl' ? 'Wylogowano pomyślnie.' : 'Signed out successfully.',
    );
  };

  const topBtnBase = isLight
    ? 'border border-slate-900/12 bg-white/80 text-slate-800 hover:bg-white'
    : 'border border-white/15 bg-black/45 text-slate-100 hover:bg-white/12';

  const topActiveBtn = isLight
    ? 'border-emerald-600/35 bg-emerald-600/12 text-emerald-900 font-semibold'
    : 'border-white/35 bg-white/18 text-white font-semibold';

  const ctaBackground =
    app.ctaStyle === 'gold-gradient'
      ? 'linear-gradient(90deg, #b8912f 0%, #e1c066 50%, #c19835 100%)'
      : app.ctaStyle === 'cyan-gradient'
        ? 'linear-gradient(90deg, #0077ff 0%, #0ec5ff 100%)'
        : app.accentColor;

  const secondaryBtnClass = isLight
    ? 'bg-slate-600/75 text-white hover:bg-slate-600 border border-slate-700/20'
    : app.isVip
      ? 'bg-[#2c261c]/90 text-[#eed58e] hover:bg-[#383022] border border-[#c9a23f]/35'
      : 'bg-[#2b3440]/92 text-slate-100 hover:bg-[#364150] border border-white/12';

  const cardBorderStyle: React.CSSProperties = app.cardBorderRight
    ? {
        borderTop: `1px solid ${app.cardBorder}`,
        borderLeft: `1px solid ${app.cardBorder}`,
        borderRight: `1px solid ${app.cardBorderRight}`,
        borderBottom: `1px solid ${app.cardBorderRight}`,
      }
    : {
        border: `1px solid ${app.cardBorder}`,
      };

  const fadeTargetColor = isLight ? 'rgba(240, 247, 242, 0.92)' : app.canvasBg;

  const renderTopModeButtons = () => {
    const regBtn = (
      <button
        key="reg"
        type="button"
        onClick={() => {
          setSession(null);
          setMode('register');
          setErrorMsg(null);
          setInfoNotice(null);
        }}
        className={`h-8 rounded-lg px-2.5 text-[11px] transition-colors whitespace-nowrap shrink-0 ${
          !session && mode === 'register' ? topActiveBtn : topBtnBase
        }`}
      >
        {t.register}
      </button>
    );
    const loginBtn = (
      <button
        key="log"
        type="button"
        onClick={() => {
          setSession(null);
          setMode('login');
          setErrorMsg(null);
          setInfoNotice(null);
        }}
        className={`h-8 rounded-lg px-2.5 text-[11px] transition-colors whitespace-nowrap shrink-0 ${
          !session && mode === 'login' ? topActiveBtn : topBtnBase
        }`}
      >
        {t.login}
      </button>
    );
    return app.topBarLoginFirst ? [loginBtn, regBtn] : [regBtn, loginBtn];
  };

  return (
    <div
      className={`relative flex w-full flex-col overflow-hidden ${
        variant === 'stage'
          ? 'min-h-[760px] max-w-[440px] rounded-[28px] shadow-2xl'
          : 'min-h-[760px] w-full'
      }`}
      style={{
        backgroundColor: app.canvasBg,
        boxShadow: isLight
          ? '0 30px 70px -20px rgba(15, 23, 42, 0.25), 0 0 0 1px rgba(15, 23, 42, 0.08)'
          : `0 30px 80px -20px rgba(0, 0, 0, 0.8), 0 0 0 1px rgba(255, 255, 255, 0.08)`,
      }}
    >
      {/* Full-bleed atmospheric backdrop derived from the exact attached artwork */}
      {!heroImgFailed && (
        <img
          src={resolvedImage}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setHeroImgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover object-center blur-[16px]"
          style={{ opacity: isLight ? 0.52 : 0.44 }}
        />
      )}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: isLight
            ? 'linear-gradient(180deg, rgba(244,250,245,0.65) 0%, rgba(236,246,238,0.82) 50%, rgba(232,243,235,0.92) 100%)'
            : `linear-gradient(180deg, rgba(0,0,0,0.35) 0%, ${app.canvasBg}cc 58%, ${app.canvasBg}f2 100%)`,
        }}
      />

      {/* Interactive top utility bar matching mockup structure */}
      <div
        className={`relative z-20 flex items-center justify-between gap-2 px-3 py-2.5 backdrop-blur-md ${
          isLight
            ? 'bg-white/65 border-b border-slate-900/8'
            : 'bg-black/45 border-b border-white/10'
        }`}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setActiveModal('ai')}
            className={`flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${topBtnBase}`}
            title="MTC AI"
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('sl')}
            className={`flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${topBtnBase}`}
            title="Security Layer"
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>SL</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => onLangChange(lang === 'pl' ? 'en' : 'pl')}
            className={`flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] transition-colors whitespace-nowrap shrink-0 ${topBtnBase}`}
            aria-label={lang === 'pl' ? 'Zmień język na angielski' : 'Switch language to Polish'}
          >
            <Globe className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            <span className={lang === 'pl' ? 'font-bold' : 'opacity-55'}>PL</span>
            <span className="opacity-40">/</span>
            <span className={lang === 'en' ? 'font-bold' : 'opacity-55'}>EN</span>
          </button>
          {renderTopModeButtons()}
          <button
            type="button"
            onClick={handleLogout}
            className={`h-8 rounded-lg px-2 text-[11px] transition-colors whitespace-nowrap shrink-0 ${topBtnBase}`}
          >
            {t.logout}
          </button>
        </div>
      </div>

      {/* Razor-sharp original Hero Artwork (exact brand emblem, wordmark & surrounding scenery) */}
      <div className="relative z-10 w-full shrink-0 select-none">
        {heroImgFailed || app.useCleanBackdrop ? (
          <div
            className={`flex flex-col items-center justify-center px-6 pb-8 pt-10 text-center ${
              isLight ? 'text-slate-900' : 'text-white'
            }`}
          >
            <div
              className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-bold shadow-lg"
              style={{
                background: ctaBackground,
                color: app.accentText,
              }}
            >
              {app.name.trim().slice(0, 2).toUpperCase()}
            </div>
            <h1 className="font-[var(--font-display)] text-2xl font-bold tracking-tight">
              {app.name}
            </h1>
            <p className="mt-1 text-xs font-medium tracking-wider opacity-80">
              {app.tagline[lang]}
            </p>
            {app.poweredBy && (
              <p className="mt-2 text-[10px] tracking-wide opacity-65">{app.poweredBy}</p>
            )}
          </div>
        ) : (
          <div
            className="relative w-full overflow-hidden"
            style={{ paddingTop: `${heroPaddingTop}%` }}
          >
            <img
              src={resolvedImage}
              alt={app.name}
              referrerPolicy="no-referrer"
              onError={() => setHeroImgFailed(true)}
              className="pointer-events-none absolute left-0 h-auto w-full max-w-none"
              style={{ top: `${heroImageTopPct}%` }}
            />
            {/* Smooth bottom transition into ambient backdrop so no baked-in card leaks */}
            <div
              className="pointer-events-none absolute inset-x-0 bottom-0 h-10"
              style={{
                background: `linear-gradient(to bottom, transparent 0%, ${fadeTargetColor} 100%)`,
              }}
            />
            {/* Subtle top vignette smoothing the seam under the live top bar */}
            <div
              className="pointer-events-none absolute inset-x-0 top-0 h-4"
              style={{
                background: isLight
                  ? 'linear-gradient(to bottom, rgba(255,255,255,0.55) 0%, transparent 100%)'
                  : 'linear-gradient(to bottom, rgba(0,0,0,0.45) 0%, transparent 100%)',
              }}
            />
          </div>
        )}
      </div>

      {/* Main Interactive Glassmorphic Card */}
      <div className="relative z-20 -mt-3 flex flex-1 flex-col justify-between px-4 pb-4">
        <div
          className="mx-auto w-full rounded-[22px] p-5 backdrop-blur-xl"
          style={{
            backgroundColor: app.cardBg,
            ...cardBorderStyle,
            boxShadow: isLight
              ? '0 18px 40px -12px rgba(15, 23, 42, 0.14)'
              : `0 22px 50px -18px rgba(0, 0, 0, 0.85), 0 0 32px -12px ${app.secondaryGlow}`,
          }}
        >
          {session ? (
            <div className="flex flex-col items-center py-6 text-center">
              <div
                className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl"
                style={{
                  backgroundColor: isLight ? 'rgba(25,169,89,0.14)' : `${app.accentColor}22`,
                  color: app.accentColor,
                }}
              >
                <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
              </div>
              <h2
                className={`font-[var(--font-display)] text-xl font-bold ${
                  isLight ? 'text-slate-900' : 'text-white'
                }`}
              >
                {t.sessionTitle}
              </h2>
              <p className={`mt-1 text-sm ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
                {app.name}
                {session.isGuest ? ` · ${t.guestTag}` : ''}
              </p>

              <div
                className={`mt-5 w-full rounded-xl p-3.5 text-left text-xs ${
                  isLight
                    ? 'bg-white/80 text-slate-700 border border-slate-900/10'
                    : 'bg-white/6 text-slate-200 border border-white/10'
                }`}
              >
                <div className="flex justify-between gap-2 py-1">
                  <span className="opacity-70">{t.loggedInAs}</span>
                  <span className="font-semibold truncate">{session.identifier}</span>
                </div>
                <div className="flex justify-between gap-2 py-1">
                  <span className="opacity-70">{t.viaLabel}</span>
                  <span className="font-medium">{session.method}</span>
                </div>
              </div>

              <p className={`mt-3 text-[11px] ${isLight ? 'text-slate-500' : 'text-slate-400'}`}>
                {t.demoBanner}
              </p>

              <button
                type="button"
                onClick={handleLogout}
                className="mt-5 flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-transform active:scale-[0.98]"
                style={{
                  background: ctaBackground,
                  color: app.accentText,
                }}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>{t.logout}</span>
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate>
              {/* Card Header */}
              <div className={app.isVip || app.id === 'mtc-work' ? 'text-center mb-5' : 'mb-5 flex items-start gap-3'}>
                {!(app.isVip || app.id === 'mtc-work') && (
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: isLight ? 'rgba(25, 169, 89, 0.14)' : 'rgba(255, 255, 255, 0.08)',
                      color: app.accentColor,
                    }}
                  >
                    {mode === 'register' ? (
                      <UserPlus className="h-5 w-5" aria-hidden="true" />
                    ) : (
                      <User className="h-5 w-5" aria-hidden="true" />
                    )}
                  </div>
                )}
                <div className={app.isVip || app.id === 'mtc-work' ? '' : 'min-w-0'}>
                  <h2
                    className={`font-[var(--font-display)] text-[22px] font-bold leading-tight tracking-tight ${
                      isLight ? 'text-slate-900' : 'text-white'
                    }`}
                    style={app.isVip ? { color: '#e8cb7b', letterSpacing: '0.03em' } : undefined}
                  >
                    {mode === 'login' && app.heading[lang]}
                    {mode === 'register' && t.registerHeading}
                    {mode === 'forgot' && t.forgotHeading}
                  </h2>
                  <p
                    className={`mt-0.5 text-[13px] leading-snug ${
                      isLight ? 'text-slate-600' : 'text-slate-300/90'
                    }`}
                  >
                    {mode === 'login' && app.subheading[lang]}
                    {mode === 'register' && t.registerSub}
                    {mode === 'forgot' && t.forgotSub}
                  </p>
                </div>
              </div>

              {/* Error / Info feedback */}
              {errorMsg && (
                <div
                  role="alert"
                  className={`mb-3 rounded-xl px-3 py-2 text-xs font-medium ${
                    isLight
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-red-500/15 text-red-200 border border-red-400/30'
                  }`}
                >
                  {errorMsg}
                </div>
              )}
              {infoNotice && (
                <div
                  role="status"
                  className={`mb-3 rounded-xl px-3 py-2 text-xs font-medium ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/30'
                  }`}
                >
                  {infoNotice}
                </div>
              )}

              {/* Register extra field */}
              {mode === 'register' && (
                <div className="mb-3.5">
                  <label
                    htmlFor={`${app.id}-fullname`}
                    className={`mb-1.5 block text-xs font-semibold ${
                      isLight ? 'text-slate-800' : 'text-slate-100'
                    }`}
                  >
                    {t.fullNameLabel}
                  </label>
                  <div className="relative">
                    <User
                      className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <input
                      id={`${app.id}-fullname`}
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={t.fullNamePlaceholder}
                      className={`h-11 w-full rounded-xl pl-10 pr-3.5 text-sm transition-colors focus:outline-none ${
                        isLight
                          ? 'text-slate-900 placeholder:text-slate-400'
                          : 'text-white placeholder:text-slate-400/80'
                      }`}
                      style={{
                        backgroundColor: app.inputBg,
                        border: `1px solid ${app.inputBorder}`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Identifier / Email */}
              <div className="mb-3.5">
                <label
                  htmlFor={`${app.id}-identifier`}
                  className={`mb-1.5 block text-xs font-semibold ${
                    isLight ? 'text-slate-800' : 'text-slate-100'
                  }`}
                >
                  {app.identifierLabel[lang]}
                </label>
                <div className="relative">
                  <Mail
                    className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
                      isLight ? 'text-slate-500' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <input
                    id={`${app.id}-identifier`}
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={app.identifierPlaceholder[lang]}
                    autoComplete="username"
                    className={`h-11 w-full rounded-xl pl-10 pr-3.5 text-sm transition-colors focus:outline-none ${
                      isLight
                        ? 'text-slate-900 placeholder:text-slate-400'
                        : 'text-white placeholder:text-slate-400/80'
                    }`}
                    style={{
                      backgroundColor: app.inputBg,
                      border: `1px solid ${app.inputBorder}`,
                    }}
                  />
                </div>
              </div>

              {/* Password */}
              {mode !== 'forgot' && (
                <div className={mode === 'login' ? 'mb-2' : 'mb-3.5'}>
                  <label
                    htmlFor={`${app.id}-password`}
                    className={`mb-1.5 block text-xs font-semibold ${
                      isLight ? 'text-slate-800' : 'text-slate-100'
                    }`}
                  >
                    {t.passwordLabel}
                  </label>
                  <div className="relative">
                    <Lock
                      className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <input
                      id={`${app.id}-password`}
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      className={`h-11 w-full rounded-xl pl-10 pr-11 text-sm transition-colors focus:outline-none ${
                        isLight
                          ? 'text-slate-900 placeholder:text-slate-400'
                          : 'text-white placeholder:text-slate-400/80'
                      }`}
                      style={{
                        backgroundColor: app.inputBg,
                        border: `1px solid ${app.inputBorder}`,
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? lang === 'pl'
                            ? 'Ukryj hasło'
                            : 'Hide password'
                          : lang === 'pl'
                            ? 'Pokaż hasło'
                            : 'Show password'
                      }
                      className={`absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg transition-colors ${
                        isLight
                          ? 'text-slate-500 hover:bg-slate-900/5 hover:text-slate-800'
                          : 'text-slate-400 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {/* Confirm Password */}
              {mode === 'register' && (
                <div className="mb-3.5">
                  <label
                    htmlFor={`${app.id}-confirm`}
                    className={`mb-1.5 block text-xs font-semibold ${
                      isLight ? 'text-slate-800' : 'text-slate-100'
                    }`}
                  >
                    {t.confirmPasswordLabel}
                  </label>
                  <div className="relative">
                    <Lock
                      className={`pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                      aria-hidden="true"
                    />
                    <input
                      id={`${app.id}-confirm`}
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      autoComplete="new-password"
                      className={`h-11 w-full rounded-xl pl-10 pr-3.5 text-sm transition-colors focus:outline-none ${
                        isLight
                          ? 'text-slate-900 placeholder:text-slate-400'
                          : 'text-white placeholder:text-slate-400/80'
                      }`}
                      style={{
                        backgroundColor: app.inputBg,
                        border: `1px solid ${app.inputBorder}`,
                      }}
                    />
                  </div>
                </div>
              )}

              {mode === 'login' && (
                <div className="mb-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setErrorMsg(null);
                      setInfoNotice(null);
                    }}
                    className="text-xs font-medium hover:underline"
                    style={{ color: isLight ? '#0f7a3f' : app.accentColor === '#0b7dff' ? '#60a5fa' : app.accentColor }}
                  >
                    {t.forgot}
                  </button>
                </div>
              )}

              {mode === 'register' && (
                <label
                  className={`mb-4 flex cursor-pointer items-center gap-2 text-xs ${
                    isLight ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                    className="h-4 w-4 rounded accent-emerald-600"
                  />
                  <span>{t.acceptTermsText}</span>
                </label>
              )}

              {/* Primary CTA */}
              <button
                type="submit"
                disabled={isSubmitting}
                className={`flex h-12 w-full items-center justify-center gap-2 text-sm font-bold transition-all duration-150 hover:brightness-105 active:scale-[0.985] disabled:opacity-60 ${
                  app.isVip ? 'rounded-full tracking-wide' : 'rounded-xl'
                } ${app.ctaUppercase && mode === 'login' ? 'uppercase' : ''}`}
                style={{
                  background: ctaBackground,
                  color: app.accentText,
                  boxShadow: isLight
                    ? '0 8px 18px -6px rgba(25, 169, 89, 0.45)'
                    : `0 10px 24px -8px ${app.accentColor}80`,
                }}
              >
                {!app.isVip && <LogIn className="h-4 w-4" aria-hidden="true" />}
                <span>
                  {isSubmitting
                    ? lang === 'pl'
                      ? 'Logowanie...'
                      : 'Signing in...'
                    : mode === 'login'
                      ? app.ctaLabel[lang]
                      : mode === 'register'
                        ? t.registerButton
                        : t.sendReset}
                </span>
              </button>

              {/* Secondary Guest / Back action */}
              {mode === 'login' ? (
                <button
                  type="button"
                  onClick={handleGuest}
                  className={`mt-2.5 flex h-11 w-full items-center justify-center gap-2 px-3 text-[13px] font-semibold transition-colors active:scale-[0.985] ${
                    app.isVip ? 'rounded-full text-[11px] tracking-wide' : 'rounded-xl'
                  } ${app.guestUppercase ? 'uppercase' : ''} ${secondaryBtnClass}`}
                >
                  {!app.isVip && <Users className="h-4 w-4 opacity-85" aria-hidden="true" />}
                  <span className="truncate">{app.guestLabel[lang]}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                    setInfoNotice(null);
                  }}
                  className={`mt-2.5 flex h-11 w-full items-center justify-center rounded-xl text-sm font-semibold transition-colors ${secondaryBtnClass}`}
                >
                  {t.backToLogin}
                </button>
              )}

              {/* Social & Wallet SSO Row */}
              {mode !== 'forgot' && (
                <>
                  <div className="my-4 flex items-center gap-3">
                    <div
                      className={`h-px flex-1 ${isLight ? 'bg-slate-900/12' : 'bg-white/15'}`}
                    />
                    <span
                      className={`text-xs whitespace-nowrap ${
                        isLight ? 'text-slate-600' : 'text-slate-300'
                      }`}
                    >
                      {app.dividerLabel[lang]}
                    </span>
                    <div
                      className={`h-px flex-1 ${isLight ? 'bg-slate-900/12' : 'bg-white/15'}`}
                    />
                  </div>

                  <SocialIconRow
                    theme={app.theme}
                    iconStyle={app.iconStyle}
                    onSelect={handleSocial}
                  />
                </>
              )}

              {/* Switch between Login / Register */}
              {mode !== 'forgot' && (
                <p
                  className={`mt-4 text-center text-xs ${
                    isLight ? 'text-slate-700' : 'text-slate-300'
                  }`}
                >
                  {mode === 'login' ? app.registerPrompt[lang] : t.haveAccount}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode(mode === 'login' ? 'register' : 'login');
                      setErrorMsg(null);
                      setInfoNotice(null);
                    }}
                    className="font-semibold hover:underline"
                    style={{
                      color: isLight
                        ? '#0d753b'
                        : app.accentColor === '#0b7dff'
                          ? '#60a5fa'
                          : app.accentColor,
                    }}
                  >
                    {mode === 'login' ? app.registerCta[lang] : t.login}
                  </button>
                </p>
              )}
            </form>
          )}
        </div>

        {/* Footer matching mockup */}
        <div className="mt-4 flex flex-col items-center gap-1.5 text-center">
          {app.supportEmail && (
            <p className={`text-[11px] ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {t.support}{' '}
              <a
                href={`mailto:${app.supportEmail}`}
                className="font-medium text-sky-400 hover:underline"
              >
                {app.supportEmail}
              </a>
            </p>
          )}
          <div
            className={`inline-flex flex-col items-center rounded-xl px-4 py-1.5 backdrop-blur-md ${
              isLight
                ? 'bg-white/75 border border-slate-900/10 text-slate-700'
                : 'bg-black/45 border border-white/10 text-slate-300'
            }`}
          >
            <div className="flex items-center gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => setActiveModal('terms')}
                className="hover:underline"
              >
                {t.terms}
              </button>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => setActiveModal('privacy')}
                className="hover:underline"
              >
                {t.privacy}
              </button>
            </div>
            {app.version && (
              <span
                className={`mt-0.5 font-[var(--font-mono)] text-[10px] tabular-nums ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {app.version}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Inline info modal for AI / SL / Terms / Privacy */}
      {activeModal && (
        <div className="absolute inset-0 z-40 flex items-end justify-center bg-black/60 p-4 backdrop-blur-sm sm:items-center">
          <div
            className={`w-full max-w-sm rounded-2xl p-5 shadow-2xl ${
              isLight
                ? 'bg-white text-slate-900 border border-slate-200'
                : 'bg-[#101822] text-slate-100 border border-white/15'
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <h3 className="font-[var(--font-display)] text-base font-bold">
                {activeModal === 'terms' && `${t.terms} — ${app.name}`}
                {activeModal === 'privacy' && `${t.privacy} — ${app.name}`}
                {activeModal === 'ai' && `MTC AI · ${app.name}`}
                {activeModal === 'sl' && `Security Layer · ${app.name}`}
              </h3>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                aria-label={t.close}
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  isLight ? 'hover:bg-slate-100 text-slate-600' : 'hover:bg-white/10 text-slate-300'
                }`}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <p className={`text-xs leading-relaxed ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {activeModal === 'terms' &&
                (lang === 'pl'
                  ? `Ten szablon strony startowej i panelu logowania został przygotowany wyłącznie jako nowa warstwa wejściowa dla aplikacji ${app.name}. Podłącz własne warunki serwisu oraz docelowe uwierzytelnianie (Firebase Auth / OAuth / REST API) bez nadpisywania logiki aplikacji.`
                  : `This start page and login panel serves strictly as a drop-in entry screen for ${app.name}. Connect your existing service terms and authentication backend without overwriting application logic.`)}
              {activeModal === 'privacy' &&
                (lang === 'pl'
                  ? `Panel nie wysyła ani nie zapisuje żadnych haseł w pamięci przeglądarki. Wszystkie formularze działają lokalnie w trybie podglądu do czasu podłączenia Twojego dostawcy logowania w projekcie ${app.repoSlug}.`
                  : `This panel never stores or transmits credentials. All form flows run locally in preview mode until wired to your auth provider in ${app.repoSlug}.`)}
              {activeModal === 'ai' &&
                (lang === 'pl'
                  ? `Ujednolicony moduł wizualny MTC AI dla ${app.name}. Wspólny pasek narzędzi oraz przełącznik PL/EN zapewniają spójność we wszystkich 10 aplikacjach ekosystemu.`
                  : `Unified MTC AI visual shell for ${app.name}. Shared top controls and PL/EN switching keep all 10 ecosystem apps consistent.`)}
              {activeModal === 'sl' &&
                (lang === 'pl'
                  ? `Warstwa SL (Security Layer) oznacza gotowość panelu do integracji z bezpiecznym logowaniem OAuth, walidacją sesji oraz politykami zgodności EU.`
                  : `The SL (Security Layer) marker indicates readiness for OAuth SSO, session validation, and EU compliance policies.`)}
            </p>
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="mt-4 h-10 w-full rounded-xl text-xs font-semibold transition-colors"
              style={{
                background: ctaBackground,
                color: app.accentText,
              }}
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
