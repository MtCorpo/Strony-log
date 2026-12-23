import React, { useState } from 'react';
import { Loader2, Plus, Sparkles, Upload, X } from 'lucide-react';
import { AppCategory, LOGIN_APPS, Lang, LoginAppConfig } from '../data/apps';
import { AiProvider, AiStatus } from '../types/ai';
import { resolveAssetUrl } from '../utils/assetUrl';
import { slugifyAppId } from '../utils/githubUrls';
import { LoginPanel } from './LoginPanel';

interface CreatePanelModalProps {
  lang: Lang;
  nextOrder: number;
  existingIds: string[];
  aiStatus: AiStatus;
  onCreate: (panel: LoginAppConfig, repoUrl: string) => void;
  onClose: () => void;
}

const MAX_IMAGE_BYTES = 2.5 * 1024 * 1024;
const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);

const CATEGORY_OPTIONS: { id: Exclude<AppCategory, 'all'>; pl: string; en: string }[] = [
  { id: 'core', pl: 'Ekosystem MTC', en: 'MTC Ecosystem' },
  { id: 'mobility', pl: 'Mobilność i dostawy', en: 'Mobility & Delivery' },
  { id: 'lifestyle', pl: 'Sport i społeczność', en: 'Sport & Community' },
  { id: 'eco-health', pl: 'Eco i zdrowie', en: 'Eco & Health' },
];

export const CreatePanelModal: React.FC<CreatePanelModalProps> = ({
  lang,
  nextOrder,
  existingIds,
  aiStatus,
  onCreate,
  onClose,
}) => {
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<Exclude<AppCategory, 'all'>>('core');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [accentColor, setAccentColor] = useState('#0b7dff');
  const [ctaStyle, setCtaStyle] = useState<'solid' | 'gold-gradient' | 'cyan-gradient'>('solid');
  const [repoUrl, setRepoUrl] = useState('');
  const [targetFile, setTargetFile] = useState('src/pages/LoginPage.tsx');
  const [backdrop, setBackdrop] = useState<string>(LOGIN_APPS[0].image);
  const [aiProvider, setAiProvider] = useState<AiProvider>(
    aiStatus.openaiConfigured ? 'openai' : 'gemini',
  );
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiPatch, setAiPatch] = useState<Partial<LoginAppConfig> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const catMeta = CATEGORY_OPTIONS.find((c) => c.id === category) ?? CATEGORY_OPTIONS[0];
  const isLight = (aiPatch?.theme ?? theme) === 'light';
  const effectiveAccent = aiPatch?.accentColor ?? accentColor;
  const effectiveAccentText =
    aiPatch?.accentText ??
    (ctaStyle === 'gold-gradient' || effectiveAccent.toLowerCase() === '#e5a428'
      ? '#141108'
      : '#ffffff');

  const draftPanel: LoginAppConfig = {
    id: slugifyAppId(name || 'nowa-aplikacja'),
    order: nextOrder,
    name: name.trim() || (lang === 'pl' ? 'NOWA APLIKACJA' : 'NEW APPLICATION'),
    shortName: (name.trim() || 'Nowa').slice(0, 14),
    category,
    categoryLabel: { pl: catMeta.pl, en: catMeta.en },
    image: backdrop,
    theme: aiPatch?.theme ?? theme,
    heroBottomPct: 37,
    heroTopCutPct: 5.5,
    accentColor: effectiveAccent,
    accentHover: effectiveAccent,
    accentText: effectiveAccentText,
    secondaryGlow: isLight ? 'rgba(25, 169, 89, 0.20)' : `${effectiveAccent}55`,
    cardBg:
      aiPatch?.cardBg ??
      (isLight ? 'rgba(246, 251, 247, 0.92)' : 'rgba(13, 21, 32, 0.91)'),
    cardBorder:
      aiPatch?.cardBorder ??
      (isLight ? 'rgba(25, 169, 89, 0.28)' : `${effectiveAccent}55`),
    canvasBg: aiPatch?.canvasBg ?? (isLight ? '#f0f7f2' : '#080e16'),
    inputBg:
      aiPatch?.inputBg ??
      (isLight ? 'rgba(255, 255, 255, 0.95)' : 'rgba(20, 31, 46, 0.90)'),
    inputBorder:
      aiPatch?.inputBorder ??
      (isLight ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.24)'),
    inputFocus: effectiveAccent,
    ctaStyle: aiPatch?.ctaStyle ?? ctaStyle,
    ctaUppercase: aiPatch?.ctaUppercase,
    guestUppercase: aiPatch?.guestUppercase,
    version: 'v1.0.0',
    tagline: aiPatch?.tagline ?? {
      pl: tagline.trim() || 'NOWA PLATFORMA CYFROWA',
      en: tagline.trim() || 'NEW DIGITAL PLATFORM',
    },
    poweredBy: aiPatch?.poweredBy ?? 'POWERED BY MTC AI',
    heading: aiPatch?.heading ?? { pl: 'Logowanie', en: 'Sign in' },
    subheading: aiPatch?.subheading ?? {
      pl: `Zaloguj się do panelu ${name.trim() || 'aplikacji'}`,
      en: `Sign in to ${name.trim() || 'the application'}`,
    },
    identifierLabel: aiPatch?.identifierLabel ?? {
      pl: 'E-mail lub login',
      en: 'Email or username',
    },
    identifierPlaceholder: aiPatch?.identifierPlaceholder ?? {
      pl: 'Wpisz swój e-mail lub login',
      en: 'Enter your email or username',
    },
    ctaLabel: aiPatch?.ctaLabel ?? { pl: 'Zaloguj się', en: 'Sign in' },
    guestLabel: aiPatch?.guestLabel ?? {
      pl: 'Wejdź jako gość / tymczasowy',
      en: 'Continue as guest',
    },
    dividerLabel: aiPatch?.dividerLabel ?? {
      pl: 'lub połącz przez:',
      en: 'or connect with:',
    },
    registerPrompt: aiPatch?.registerPrompt ?? {
      pl: 'Nie masz konta?',
      en: 'No account yet?',
    },
    registerCta: aiPatch?.registerCta ?? {
      pl: 'Zarejestruj się',
      en: 'Register',
    },
    iconStyle: 'circle',
    targetFileHint: targetFile.trim() || 'src/pages/LoginPage.tsx',
    repoSlug: slugifyAppId(name || 'nowa-aplikacja'),
    description: aiPatch?.description ?? {
      pl: description.trim() || 'Nowy, spersonalizowany panel logowania gotowy do podmiany w GitHubie.',
      en: description.trim() || 'Custom login panel ready to replace the start page on GitHub.',
    },
    isCustom: true,
    useCleanBackdrop: true,
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_MIME.has(file.type)) {
      setError(
        lang === 'pl'
          ? 'Obsługiwane formaty grafiki to JPG, PNG lub WebP.'
          : 'Supported image formats: JPG, PNG, or WebP.',
      );
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError(
        lang === 'pl'
          ? 'Plik jest za duży (maks. 2,5 MB).'
          : 'File is too large (max 2.5 MB).',
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBackdrop(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateWithAi = async () => {
    const promptText = aiPrompt.trim() || `${name.trim()} — ${description.trim()}`;
    if (promptText.length < 3) {
      setError(
        lang === 'pl'
          ? 'Wpisz nazwę lub krótki opis nowej aplikacji dla AI.'
          : 'Enter a name or short description for AI generation.',
      );
      return;
    }

    setAiLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ai/edit-panel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'create',
          provider: aiProvider,
          instruction: promptText,
          panel: { name: name.trim(), theme, accentColor },
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : lang === 'pl'
              ? 'Nie udało się wygenerować panelu z AI.'
              : 'Failed to generate panel with AI.',
        );
      }
      const patch = data.patch as Partial<LoginAppConfig>;
      setAiPatch(patch);
      if (patch.name) setName(patch.name);
      if (patch.tagline?.pl) setTagline(patch.tagline.pl);
      if (patch.description?.pl) setDescription(patch.description.pl);
      if (patch.theme) setTheme(patch.theme);
      if (patch.accentColor) setAccentColor(patch.accentColor);
      if (patch.ctaStyle) setCtaStyle(patch.ctaStyle);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'pl'
            ? 'Błąd podczas generowania panelu AI.'
            : 'Error generating AI panel.',
      );
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(lang === 'pl' ? 'Podaj nazwę nowej aplikacji.' : 'Please enter an app name.');
      return;
    }
    let uniqueId = slugifyAppId(name.trim());
    let suffix = 2;
    while (existingIds.includes(uniqueId)) {
      uniqueId = `${slugifyAppId(name.trim())}-${suffix}`;
      suffix += 1;
    }
    onCreate(
      {
        ...draftPanel,
        id: uniqueId,
        repoSlug: uniqueId,
        name: name.trim(),
        shortName: name.trim().slice(0, 14),
      },
      repoUrl.trim(),
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-panel-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0e151d] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <h2
              id="create-panel-title"
              className="flex items-center gap-2 font-[var(--font-display)] text-lg font-bold text-white"
            >
              <Plus className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              <span>
                {lang === 'pl' ? 'Utwórz nowy panel logowania' : 'Create new login panel'}
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === 'pl'
                ? 'Wygeneruj styl i teksty z pomocą AI albo ustaw wszystko ręcznie. Nowy panel dostanie własny kafelek „Podmień kod”, „Edycja AI” i bezpośredni link hash.'
                : 'Generate style & copy with AI or configure manually. New panels get Replace Code, AI Edit, and direct hash links.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'pl' ? 'Zamknij' : 'Close'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="grid flex-1 grid-cols-1 overflow-auto lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
          <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6">
            {/* AI Generator Box */}
            <div className="rounded-xl border border-sky-400/25 bg-sky-500/8 p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="new-panel-ai-prompt"
                  className="flex items-center gap-1.5 text-xs font-semibold text-sky-300"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'pl'
                      ? 'Opcjonalnie: wygeneruj panel z opisu AI'
                      : 'Optional: generate panel with AI'}
                  </span>
                </label>
                <div className="flex rounded-lg border border-white/10 bg-[#080d12] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setAiProvider('gemini')}
                    className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                      aiProvider === 'gemini'
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Gemini
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiProvider('openai')}
                    className={`rounded-md px-2 py-0.5 font-semibold transition-colors ${
                      aiProvider === 'openai'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    ChatGPT{!aiStatus.openaiConfigured && !aiStatus.loading ? ' *' : ''}
                  </button>
                </div>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id="new-panel-ai-prompt"
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder={
                    lang === 'pl'
                      ? 'Np. MTC Pay — mobilne płatności, ciemny granat + mięta'
                      : 'e.g. MTC Pay — mobile payments, navy dark + mint'
                  }
                  className="h-10 flex-1 rounded-lg border border-white/12 bg-[#080d12] px-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={aiLoading}
                  onClick={() => void handleGenerateWithAi()}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-sky-500 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {aiLoading ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>{lang === 'pl' ? 'Generowanie...' : 'Generating...'}</span>
                    </>
                  ) : (
                    <span>{lang === 'pl' ? 'Wygeneruj z AI' : 'Generate AI'}</span>
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-400/30 bg-red-500/15 px-3.5 py-2.5 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-200">
                  {lang === 'pl' ? 'Nazwa aplikacji *' : 'App name *'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="np. MTC PAY"
                  className="h-10 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-200">
                  {lang === 'pl' ? 'Kategoria' : 'Category'}
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Exclude<AppCategory, 'all'>)}
                  className="h-10 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c.id} value={c.id}>
                      {lang === 'pl' ? c.pl : c.en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-200">
                {lang === 'pl' ? 'Podtytuł / hasło' : 'Tagline'}
              </label>
              <input
                type="text"
                value={tagline}
                onChange={(e) => {
                  setTagline(e.target.value);
                  setAiPatch(null);
                }}
                placeholder="np. SZYBKIE PŁATNOŚCI MOBILNE"
                className="h-10 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-200">
                  {lang === 'pl' ? 'Motyw' : 'Theme'}
                </label>
                <select
                  value={theme}
                  onChange={(e) => {
                    setTheme(e.target.value === 'light' ? 'light' : 'dark');
                    setAiPatch(null);
                  }}
                  className="h-10 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="dark">{lang === 'pl' ? 'Ciemny' : 'Dark'}</option>
                  <option value="light">{lang === 'pl' ? 'Jasny' : 'Light'}</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-200">
                  {lang === 'pl' ? 'Kolor akcentu' : 'Accent color'}
                </label>
                <div className="flex h-10 items-center gap-2 rounded-lg border border-white/12 bg-[#080d12] px-2">
                  <input
                    type="color"
                    value={/^#[0-9a-fA-F]{6}$/.test(accentColor) ? accentColor : '#0b7dff'}
                    onChange={(e) => {
                      setAccentColor(e.target.value);
                      setAiPatch(null);
                    }}
                    className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span className="font-[var(--font-mono)] text-xs text-slate-300">
                    {accentColor}
                  </span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-200">
                  {lang === 'pl' ? 'Styl przycisku' : 'Button style'}
                </label>
                <select
                  value={ctaStyle}
                  onChange={(e) => {
                    setCtaStyle(e.target.value as 'solid' | 'gold-gradient' | 'cyan-gradient');
                    setAiPatch(null);
                  }}
                  className="h-10 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 text-sm text-white focus:border-sky-400 focus:outline-none"
                >
                  <option value="solid">{lang === 'pl' ? 'Jednolity' : 'Solid'}</option>
                  <option value="gold-gradient">{lang === 'pl' ? 'Złoty VIP' : 'Gold VIP'}</option>
                  <option value="cyan-gradient">{lang === 'pl' ? 'Cyjan gradient' : 'Cyan gradient'}</option>
                </select>
              </div>
            </div>

            {/* Backdrop Picker or Upload */}
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-200">
                  {lang === 'pl' ? 'Tło graficzne (wybierz lub wgraj JPG/PNG)' : 'Backdrop image'}
                </span>
                <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-sky-400 hover:underline">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'pl' ? 'Wgraj własny plik' : 'Upload file'}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="grid grid-cols-5 gap-2 sm:grid-cols-10">
                {LOGIN_APPS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setBackdrop(item.image)}
                    title={item.name}
                    className={`aspect-[9/16] overflow-hidden rounded-lg border-2 transition-transform hover:scale-105 ${
                      backdrop === item.image ? 'border-sky-400' : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={resolveAssetUrl(item.image)}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-200">
                  {lang === 'pl' ? 'Repozytorium GitHub (opcjonalnie)' : 'GitHub repo URL'}
                </label>
                <input
                  type="url"
                  value={repoUrl}
                  onChange={(e) => setRepoUrl(e.target.value)}
                  placeholder="https://github.com/..."
                  className="h-10 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 text-xs text-white placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-200">
                  {lang === 'pl' ? 'Docelowy plik' : 'Target file'}
                </label>
                <input
                  type="text"
                  value={targetFile}
                  onChange={(e) => setTargetFile(e.target.value)}
                  placeholder="src/pages/LoginPage.tsx"
                  className="h-10 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 font-[var(--font-mono)] text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-2 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-xl border border-white/12 bg-white/5 px-4 text-xs font-medium text-slate-300 hover:bg-white/10"
              >
                {lang === 'pl' ? 'Anuluj' : 'Cancel'}
              </button>
              <button
                type="submit"
                className="flex h-10 items-center gap-2 rounded-xl bg-emerald-500 px-5 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'pl' ? 'Dodaj nowy panel' : 'Add new panel'}</span>
              </button>
            </div>
          </form>

          {/* Live Preview */}
          <div className="flex items-start justify-center border-t border-white/8 bg-[#080d12] p-5 lg:border-l lg:border-t-0">
            <div className="w-full max-w-[350px]">
              <p className="mb-2 text-center text-[11px] font-medium text-slate-400">
                {lang === 'pl' ? 'Podgląd na żywo' : 'Live preview'}
              </p>
              <LoginPanel
                app={draftPanel}
                lang={lang}
                onLangChange={() => undefined}
                variant="stage"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
