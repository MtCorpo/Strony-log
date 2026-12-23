import React, { useState } from 'react';
import { ExternalLink, Loader2, RotateCcw, Sparkles, Wand2, X } from 'lucide-react';
import { Lang, LoginAppConfig } from '../data/apps';
import { AiProvider, AiStatus, buildChatGptWebUrl } from '../types/ai';
import { LoginPanel } from './LoginPanel';

interface AiEditModalProps {
  app: LoginAppConfig;
  lang: Lang;
  hasOverride: boolean;
  aiStatus: AiStatus;
  onApplyPatch: (patch: Partial<LoginAppConfig>) => void;
  onResetOverride: () => void;
  onClose: () => void;
}

const SUGGESTIONS_PL = [
  'Zmień motyw na elegancki złoto-czarny styl VIP',
  'Rozjaśnij kartę i nadaj świeży, dzienny charakter',
  'Przeredaguj teksty na bardziej nowoczesne i krótkie',
  'Użyj mocnego niebiesko-cyjanowego przycisku logowania',
  'Dopasuj nagłówki pod aplikację dla kurierów i kierowców',
];

const SUGGESTIONS_EN = [
  'Switch to a sleek black and gold VIP theme',
  'Make the card brighter with a fresh daytime palette',
  'Rewrite the copy to be shorter and more executive',
  'Use a bold electric blue-cyan primary button',
  'Adapt copy for a courier and fleet portal',
];

export const AiEditModal: React.FC<AiEditModalProps> = ({
  app,
  lang,
  hasOverride,
  aiStatus,
  onApplyPatch,
  onResetOverride,
  onClose,
}) => {
  const [provider, setProvider] = useState<AiProvider>(
    aiStatus.openaiConfigured ? 'openai' : 'gemini',
  );
  const [instruction, setInstruction] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState<string | null>(null);
  const [previewPatch, setPreviewPatch] = useState<Partial<LoginAppConfig> | null>(null);

  const previewApp: LoginAppConfig = previewPatch ? { ...app, ...previewPatch } : app;
  const suggestions = lang === 'pl' ? SUGGESTIONS_PL : SUGGESTIONS_EN;

  const runAiEdit = async (promptText?: string) => {
    const query = (promptText ?? instruction).trim();
    if (query.length < 2) {
      setError(
        lang === 'pl'
          ? 'Wpisz krótkie polecenie, co AI ma zmienić.'
          : 'Enter a short instruction for what to change.',
      );
      return;
    }

    setLoading(true);
    setError(null);
    setSummary(null);

    try {
      const response = await fetch('/api/ai/edit-panel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'edit',
          provider,
          instruction: query,
          panel: {
            name: previewApp.name,
            theme: previewApp.theme,
            accentColor: previewApp.accentColor,
            accentText: previewApp.accentText,
            canvasBg: previewApp.canvasBg,
            cardBg: previewApp.cardBg,
            cardBorder: previewApp.cardBorder,
            inputBg: previewApp.inputBg,
            inputBorder: previewApp.inputBorder,
            ctaStyle: previewApp.ctaStyle,
            ctaUppercase: previewApp.ctaUppercase,
            guestUppercase: previewApp.guestUppercase,
            taglinePl: previewApp.tagline.pl,
            taglineEn: previewApp.tagline.en,
            poweredBy: previewApp.poweredBy,
            headingPl: previewApp.heading.pl,
            headingEn: previewApp.heading.en,
            subheadingPl: previewApp.subheading.pl,
            subheadingEn: previewApp.subheading.en,
            identifierLabelPl: previewApp.identifierLabel.pl,
            identifierLabelEn: previewApp.identifierLabel.en,
            identifierPlaceholderPl: previewApp.identifierPlaceholder.pl,
            identifierPlaceholderEn: previewApp.identifierPlaceholder.en,
            ctaLabelPl: previewApp.ctaLabel.pl,
            ctaLabelEn: previewApp.ctaLabel.en,
            guestLabelPl: previewApp.guestLabel.pl,
            guestLabelEn: previewApp.guestLabel.en,
            dividerLabelPl: previewApp.dividerLabel.pl,
            dividerLabelEn: previewApp.dividerLabel.en,
            registerPromptPl: previewApp.registerPrompt.pl,
            registerPromptEn: previewApp.registerPrompt.en,
            registerCtaPl: previewApp.registerCta.pl,
            registerCtaEn: previewApp.registerCta.en,
            descriptionPl: previewApp.description.pl,
            descriptionEn: previewApp.description.en,
          },
        }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : lang === 'pl'
              ? 'Nie udało się połączyć z edytorem AI.'
              : 'Failed to reach AI editor.',
        );
      }

      if (!data?.patch) {
        throw new Error(
          lang === 'pl' ? 'Brak zmian zwróconych przez AI.' : 'AI returned an empty patch.',
        );
      }

      setPreviewPatch(data.patch as Partial<LoginAppConfig>);
      setSummary(typeof data.summary === 'string' ? data.summary : null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'pl'
            ? 'Błąd podczas generowania zmian AI.'
            : 'Error generating AI edits.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleApply = () => {
    if (!previewPatch) return;
    onApplyPatch(previewPatch);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-edit-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0e151d] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <h2
              id="ai-edit-title"
              className="flex items-center gap-2 font-[var(--font-display)] text-lg font-bold text-white"
            >
              <Sparkles className="h-5 w-5 text-amber-400" aria-hidden="true" />
              <span>
                {lang === 'pl' ? 'Edycja AI' : 'AI Edit'} — {app.name}
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === 'pl'
                ? 'Opisz po polsku lub angielsku, co chcesz zmienić w wyglądzie, kolorach lub tekstach. Zmiany możesz podejrzeć na żywo przed zapisaniem.'
                : 'Describe desired changes to colors, theme, or copy. Preview live before applying.'}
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

        {/* Two-column body: Prompt controls + Live Preview */}
        <div className="grid flex-1 grid-cols-1 overflow-auto lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
          <div className="flex flex-col gap-5 p-6">
            {/* Engine Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#080d12] px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-slate-400">
                  {lang === 'pl' ? 'Silnik AI:' : 'AI engine:'}
                </span>
                <div className="flex rounded-lg border border-white/10 bg-[#111820] p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setProvider('gemini');
                      setError(null);
                    }}
                    className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                      provider === 'gemini'
                        ? 'bg-sky-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Gemini
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setProvider('openai');
                      setError(null);
                    }}
                    className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                      provider === 'openai'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    ChatGPT
                    {!aiStatus.openaiConfigured && !aiStatus.loading ? ' *' : ''}
                  </button>
                </div>
              </div>

              <a
                href={buildChatGptWebUrl(
                  `${lang === 'pl' ? 'Zmień panel logowania' : 'Edit login panel'} ${app.name} (${app.theme}, ${app.accentColor}): ${instruction.trim() || (lang === 'pl' ? 'zaproponuj nowoczesny wygląd i teksty PL/EN' : 'suggest a modern look and PL/EN copy')}`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-[11px] font-semibold text-emerald-300 hover:underline whitespace-nowrap"
              >
                <span>{lang === 'pl' ? 'Otwórz w ChatGPT.com' : 'Open in ChatGPT.com'}</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </div>

            <div>
              <label
                htmlFor="ai-edit-instruction"
                className="mb-2 block text-xs font-semibold text-slate-200"
              >
                {lang === 'pl'
                  ? 'Jak zmienić ten panel logowania?'
                  : 'How should this login panel change?'}
              </label>
              <textarea
                id="ai-edit-instruction"
                value={instruction}
                onChange={(e) => setInstruction(e.target.value)}
                rows={4}
                placeholder={
                  lang === 'pl'
                    ? 'Np. Zmień przycisk na szmaragdowy, ustaw bardziej oficjalne teksty logowania i dopasuj kontrast karty...'
                    : 'e.g. Switch the primary button to emerald green and make the copy more concise...'
                }
                className="w-full resize-none rounded-xl border border-white/14 bg-[#080d12] p-3.5 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>

            {/* Quick suggestions */}
            <div>
              <p className="mb-2 text-[11px] font-medium text-slate-400">
                {lang === 'pl' ? 'Szybkie propozycje:' : 'Quick prompts:'}
              </p>
              <div className="flex flex-wrap gap-2">
                {suggestions.map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setInstruction(s);
                      void runAiEdit(s);
                    }}
                    className="rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-left text-xs text-slate-200 transition-colors hover:border-sky-400/40 hover:bg-sky-500/12 disabled:opacity-50"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-3 text-xs text-red-200"
              >
                {error}
              </div>
            )}

            {summary && (
              <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/12 px-4 py-3 text-xs text-emerald-100">
                <p className="font-semibold text-emerald-300">
                  {lang === 'pl' ? 'Propozycja AI gotowa:' : 'AI update ready:'}
                </p>
                <p className="mt-1">{summary}</p>
              </div>
            )}

            <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void runAiEdit()}
                className="flex h-11 items-center justify-center gap-2 rounded-xl bg-sky-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'AI edytuje...' : 'Editing...'}</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="h-4 w-4" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Wygeneruj zmianę AI' : 'Generate AI edit'}</span>
                  </>
                )}
              </button>

              {previewPatch && (
                <button
                  type="button"
                  onClick={handleApply}
                  className="flex h-11 items-center justify-center rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                >
                  {lang === 'pl' ? 'Zastosuj do panelu' : 'Apply to panel'}
                </button>
              )}

              {(hasOverride || previewPatch) && (
                <button
                  type="button"
                  onClick={() => {
                    setPreviewPatch(null);
                    setSummary(null);
                    onResetOverride();
                    onClose();
                  }}
                  className="flex h-11 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/6 px-4 text-xs font-medium text-slate-300 transition-colors hover:bg-white/12 hover:text-white"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'pl' ? 'Przywróć oryginał' : 'Reset original'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Right Live Preview */}
          <div className="flex items-start justify-center border-t border-white/8 bg-[#080d12] p-5 lg:border-l lg:border-t-0">
            <div className="w-full max-w-[360px] origin-top">
              <p className="mb-2 text-center text-[11px] font-medium text-slate-400">
                {previewPatch
                  ? lang === 'pl'
                    ? 'Podgląd po zmianach AI'
                    : 'Preview after AI edit'
                  : lang === 'pl'
                    ? 'Aktualny panel'
                    : 'Current panel'}
              </p>
              <LoginPanel
                app={previewApp}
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
