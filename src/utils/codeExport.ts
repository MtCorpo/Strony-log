import { LoginAppConfig } from '../data/apps';

export function buildStandaloneReactCode(app: LoginAppConfig): string {
  const componentName =
    app.name
      .replace(/[^a-zA-Z0-9]+/g, ' ')
      .trim()
      .split(' ')
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join('') + 'LoginPage';

  const relPath = app.image.replace(/^\/+/, '');
  const slicePct = app.heroBottomPct - app.heroTopCutPct;
  const heroPaddingTop = ((slicePct / 100) * 177.778).toFixed(2);
  const heroImageTopPct = (-(app.heroTopCutPct / slicePct) * 100).toFixed(2);

  return `// Gotowy komponent logowania dla: ${app.name}
// Docelowy plik: ${app.targetFileHint} (nie zmienia układu folderów ani logiki aplikacji!)
// 1. Plik graficzny pozostaw w tym samym miejscu: public/${relPath}
// 2. W vite.config.ts ustaw: base: './' (naprawia ścieżki JPG na GitHub Pages!)
// 3. Dodaj pusty plik: public/.nojekyll

import React, { useState } from 'react';

interface ${componentName}Props {
  onLogin: (identifier: string, password: string) => Promise<void> | void;
  onGuest?: () => void;
  onSocialLogin?: (provider: string) => void;
}

const getAssetUrl = (path: string) => {
  const clean = path.replace(/^\\/+/, '');
  const base = import.meta.env.BASE_URL || './';
  return base.endsWith('/') ? \`\${base}\${clean}\` : \`\${base}/\${clean}\`;
};

export function ${componentName}({ onLogin, onGuest, onSocialLogin }: ${componentName}Props) {
  const [lang, setLang] = useState<'pl' | 'en'>('pl');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const imageUrl = getAssetUrl('${relPath}');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onLogin(identifier, password);
  };

  return (
    <div
      className="relative flex min-h-screen w-full items-center justify-center overflow-hidden p-4"
      style={{ backgroundColor: '${app.canvasBg}' }}
    >
      {!imgFailed && (
        <img
          src={imageUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-45 blur-xl"
        />
      )}

      <div
        className="relative z-10 w-full max-w-[440px] overflow-hidden rounded-[28px] shadow-2xl"
        style={{ backgroundColor: '${app.canvasBg}' }}
      >
        {/* Pasek górny */}
        <div className="flex items-center justify-between px-4 py-3 ${app.theme === 'light' ? 'bg-white/75 text-slate-800' : 'bg-black/50 text-white'}">
          <span className="text-xs font-semibold">${app.name}</span>
          <button
            type="button"
            onClick={() => setLang(lang === 'pl' ? 'en' : 'pl')}
            className="rounded-lg border border-current/20 px-2.5 py-1 text-xs"
          >
            {lang === 'pl' ? 'PL / EN' : 'EN / PL'}
          </button>
        </div>

        {/* Hero z oryginalnym logo (bezpieczne ścieżki względne pod GitHub Pages) */}
        {imgFailed ? (
          <div className="px-6 pb-4 pt-8 text-center ${app.theme === 'light' ? 'text-slate-900' : 'text-white'}">
            <h1 className="text-2xl font-bold tracking-tight">${app.name}</h1>
            <p className="mt-1 text-xs tracking-wider opacity-80">${app.tagline.pl}</p>
          </div>
        ) : (
          <div className="relative w-full overflow-hidden" style={{ paddingTop: '${heroPaddingTop}%' }}>
            <img
              src={imageUrl}
              alt="${app.name}"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="pointer-events-none absolute left-0 h-auto w-full max-w-none"
              style={{ top: '${heroImageTopPct}%' }}
            />
          </div>
        )}

        {/* Karta logowania */}
        <form
          onSubmit={handleSubmit}
          className="relative z-10 mx-4 -mt-3 mb-5 rounded-[22px] p-5 backdrop-blur-xl"
          style={{
            backgroundColor: '${app.cardBg}',
            border: '1px solid ${app.cardBorder}',
          }}
        >
          <h2 className="text-xl font-bold ${app.theme === 'light' ? 'text-slate-900' : 'text-white'}">
            {lang === 'pl' ? '${app.heading.pl}' : '${app.heading.en}'}
          </h2>
          <p className="mb-4 mt-1 text-xs ${app.theme === 'light' ? 'text-slate-600' : 'text-slate-300'}">
            {lang === 'pl' ? '${app.subheading.pl}' : '${app.subheading.en}'}
          </p>

          <label className="mb-1.5 block text-xs font-semibold ${app.theme === 'light' ? 'text-slate-800' : 'text-slate-100'}">
            {lang === 'pl' ? '${app.identifierLabel.pl}' : '${app.identifierLabel.en}'}
          </label>
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder={lang === 'pl' ? '${app.identifierPlaceholder.pl}' : '${app.identifierPlaceholder.en}'}
            className="mb-3.5 h-11 w-full rounded-xl px-3.5 text-sm ${app.theme === 'light' ? 'text-slate-900' : 'text-white'}"
            style={{ backgroundColor: '${app.inputBg}', border: '1px solid ${app.inputBorder}' }}
            required
          />

          <label className="mb-1.5 block text-xs font-semibold ${app.theme === 'light' ? 'text-slate-800' : 'text-slate-100'}">
            {lang === 'pl' ? 'Hasło' : 'Password'}
          </label>
          <div className="relative mb-4">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="h-11 w-full rounded-xl px-3.5 pr-16 text-sm ${app.theme === 'light' ? 'text-slate-900' : 'text-white'}"
              style={{ backgroundColor: '${app.inputBg}', border: '1px solid ${app.inputBorder}' }}
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs opacity-75"
            >
              {showPassword ? 'Ukryj' : 'Pokaż'}
            </button>
          </div>

          <button
            type="submit"
            className="h-12 w-full rounded-xl text-sm font-bold"
            style={{ backgroundColor: '${app.accentColor}', color: '${app.accentText}' }}
          >
            {lang === 'pl' ? '${app.ctaLabel.pl}' : '${app.ctaLabel.en}'}
          </button>

          {onGuest && (
            <button
              type="button"
              onClick={onGuest}
              className="mt-2.5 h-11 w-full rounded-xl border border-white/15 bg-slate-700/70 text-xs font-semibold text-white"
            >
              {lang === 'pl' ? '${app.guestLabel.pl}' : '${app.guestLabel.en}'}
            </button>
          )}

          {onSocialLogin && (
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {['Google', 'Apple', 'Facebook', 'WhatsApp', 'X', 'Instagram', 'Wallet'].map((provider) => (
                <button
                  key={provider}
                  type="button"
                  onClick={() => onSocialLogin(provider)}
                  className="rounded-lg border border-white/15 px-2.5 py-1.5 text-[11px] ${app.theme === 'light' ? 'text-slate-800' : 'text-slate-200'}"
                >
                  {provider}
                </button>
              ))}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
`;
}

export function buildConfigJson(app: LoginAppConfig): string {
  const relPath = app.image.replace(/^\/+/, '');
  return JSON.stringify(
    {
      appId: app.id,
      appName: app.name,
      targetFile: app.targetFileHint,
      githubPagesSafeBase: './',
      directHashRoute: `#/${app.id}/fullscreen`,
      heroAssetPublicPath: `public/${relPath}`,
      heroAssetRelativeUrl: `./${relPath}`,
      theme: app.theme,
      accentColor: app.accentColor,
      accentText: app.accentText,
      canvasBg: app.canvasBg,
      cardBg: app.cardBg,
      cardBorder: app.cardBorder,
      version: app.version ?? null,
      supportEmail: app.supportEmail ?? null,
      copy: {
        pl: {
          tagline: app.tagline.pl,
          heading: app.heading.pl,
          subheading: app.subheading.pl,
          identifierLabel: app.identifierLabel.pl,
          identifierPlaceholder: app.identifierPlaceholder.pl,
          ctaLabel: app.ctaLabel.pl,
          guestLabel: app.guestLabel.pl,
        },
        en: {
          tagline: app.tagline.en,
          heading: app.heading.en,
          subheading: app.subheading.en,
          identifierLabel: app.identifierLabel.en,
          identifierPlaceholder: app.identifierPlaceholder.en,
          ctaLabel: app.ctaLabel.en,
          guestLabel: app.guestLabel.en,
        },
      },
    },
    null,
    2,
  );
}
