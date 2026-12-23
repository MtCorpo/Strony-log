import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Loader2,
  MessageSquareCode,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Lang, LoginAppConfig } from '../data/apps';
import { AiProvider, AiStatus, buildChatGptWebUrl } from '../types/ai';
import { RepoConfig } from '../utils/githubUrls';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  provider?: AiProvider;
  model?: string;
}

interface ChatGptModalProps {
  apps: LoginAppConfig[];
  initialAppId: string;
  lang: Lang;
  repoConfigs: Record<string, RepoConfig>;
  aiStatus: AiStatus;
  onClose: () => void;
}

const QUICK_PROMPTS_PL = [
  'Sprawdź, dlaczego JPG mogą nie ładować się na GitHub Pages i podaj poprawkę.',
  'Napisz profesjonalny opis commita i PR dla podmiany tego panelu logowania.',
  'Zaproponuj ulepszony kod LoginPage.tsx ze ścieżkami względnymi i obsługą błędów obrazka.',
  'Popraw teksty PL/EN na tym ekranie logowania, żeby były krótsze i bardziej nowoczesne.',
];

const QUICK_PROMPTS_EN = [
  'Check why JPG assets might fail on GitHub Pages and give the exact fix.',
  'Write a concise commit message and PR summary for replacing this login panel.',
  'Suggest improved LoginPage.tsx code with relative asset paths and image fallback.',
  'Rewrite the PL/EN copy on this login screen to be shorter and sharper.',
];

function renderSafeMessageContent(text: string) {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.slice(3, -3).replace(/^[a-zA-Z0-9_-]+\n/, '');
      return (
        <pre
          key={idx}
          className="my-2 overflow-x-auto rounded-lg border border-white/10 bg-[#070b10] p-3 font-[var(--font-mono)] text-[11px] leading-relaxed text-sky-200"
        >
          <code>{inner.trim()}</code>
        </pre>
      );
    }
    return (
      <p key={idx} className="whitespace-pre-wrap leading-relaxed">
        {part}
      </p>
    );
  });
}

export const ChatGptModal: React.FC<ChatGptModalProps> = ({
  apps,
  initialAppId,
  lang,
  repoConfigs,
  aiStatus,
  onClose,
}) => {
  const [selectedAppId, setSelectedAppId] = useState(initialAppId);
  const [provider, setProvider] = useState<AiProvider>(
    aiStatus.openaiConfigured ? 'openai' : 'gemini',
  );
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const selectedApp = apps.find((a) => a.id === selectedAppId) ?? apps[0];
  const selectedRepo = repoConfigs[selectedApp.id];
  const quickPrompts = lang === 'pl' ? QUICK_PROMPTS_PL : QUICK_PROMPTS_EN;

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const buildContextPrompt = (rawText: string) => {
    const basePrompt = rawText.trim() || (lang === 'pl'
      ? `Pomóż ulepszyć i podmienić panel logowania dla aplikacji ${selectedApp.name}.`
      : `Help improve and replace the login panel for ${selectedApp.name}.`);
    return `${basePrompt}\n\n[Kontekst: ${selectedApp.name}, motyw: ${selectedApp.theme}, akcent: ${selectedApp.accentColor}, plik: ${selectedRepo?.filePath || selectedApp.targetFileHint}${selectedRepo?.url ? `, repo: ${selectedRepo.url}` : ''}]`;
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const sendMessage = async (textOverride?: string) => {
    const content = (textOverride ?? input).trim();
    if (content.length < 2 || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setError(null);
    setLoading(true);

    try {
      const response = await fetch('/api/ai/chatgpt-assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          message: content,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          appContext: {
            name: selectedApp.name,
            tagline: selectedApp.tagline[lang],
            theme: selectedApp.theme,
            accentColor: selectedApp.accentColor,
            targetFile: selectedRepo?.filePath || selectedApp.targetFileHint,
            repoUrl: selectedRepo?.url || '',
            imagePath: selectedApp.image.startsWith('data:image/')
              ? 'custom-uploaded-image'
              : `.${selectedApp.image}`,
          },
        }),
      });

      const data = (await response.json().catch(() => ({}))) as {
        reply?: string;
        provider?: AiProvider;
        model?: string;
        error?: string;
      };

      if (!response.ok || !data.reply) {
        throw new Error(
          data.error ||
            (lang === 'pl'
              ? 'Nie udało się uzyskać odpowiedzi asystenta.'
              : 'Failed to get assistant response.'),
        );
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.reply as string,
          provider: data.provider,
          model: data.model,
        },
      ]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : lang === 'pl'
            ? 'Błąd komunikacji z asystentem.'
            : 'Assistant communication error.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="chatgpt-modal-title"
    >
      <div className="flex h-[88vh] max-h-[780px] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#0d141c] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div>
            <h2
              id="chatgpt-modal-title"
              className="flex items-center gap-2 font-[var(--font-display)] text-lg font-bold text-white"
            >
              <MessageSquareCode className="h-5 w-5 text-emerald-400" aria-hidden="true" />
              <span>{lang === 'pl' ? 'Integracja z ChatGPT' : 'ChatGPT Integration'}</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === 'pl'
                ? 'Rozmawiaj z ChatGPT lub Gemini o wybranym panelu logowania, kodzie React i wdrożeniu na GitHub Pages.'
                : 'Chat with ChatGPT or Gemini about the selected login panel, React code, and GitHub Pages.'}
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

        {/* Context & Engine Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-[#090e14] px-6 py-3">
          <div className="flex items-center gap-2">
            <label htmlFor="chatgpt-app-select" className="text-[11px] font-medium text-slate-400">
              {lang === 'pl' ? 'Panel:' : 'Panel:'}
            </label>
            <select
              id="chatgpt-app-select"
              value={selectedApp.id}
              onChange={(e) => setSelectedAppId(e.target.value)}
              className="h-9 rounded-lg border border-white/12 bg-[#111820] px-2.5 text-xs font-medium text-white focus:border-emerald-400 focus:outline-none"
            >
              {apps.map((app) => (
                <option key={app.id} value={app.id}>
                  {String(app.order).padStart(2, '0')} · {app.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-white/10 bg-[#111820] p-0.5 text-xs">
              <button
                type="button"
                onClick={() => {
                  setProvider('openai');
                  setError(null);
                }}
                className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 font-semibold transition-colors ${
                  provider === 'openai'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <span>ChatGPT</span>
                {!aiStatus.openaiConfigured && !aiStatus.loading && (
                  <span className="text-[10px] opacity-75">
                    ({lang === 'pl' ? 'wymaga klucza' : 'key needed'})
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setProvider('gemini');
                  setError(null);
                }}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1.5 font-semibold transition-colors ${
                  provider === 'gemini'
                    ? 'bg-sky-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>Gemini</span>
              </button>
            </div>

            <a
              href={buildChatGptWebUrl(buildContextPrompt(input))}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/20 whitespace-nowrap"
            >
              <span>{lang === 'pl' ? 'Otwórz w ChatGPT.com' : 'Open in ChatGPT.com'}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>

            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setError(null);
                }}
                title={lang === 'pl' ? 'Wyczyść rozmowę' : 'Clear chat'}
                aria-label={lang === 'pl' ? 'Wyczyść rozmowę' : 'Clear chat'}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#111820] text-slate-400 hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Not-configured helper banner for OpenAI */}
        {provider === 'openai' && !aiStatus.openaiConfigured && !aiStatus.loading && (
          <div className="border-b border-amber-400/20 bg-amber-500/10 px-6 py-2.5 text-xs text-amber-100">
            {lang === 'pl'
              ? 'Bezpośrednie API ChatGPT wymaga ustawienia sekretu serwerowego OPENAI_API_KEY w Settings > Secrets. Możesz od razu przełączyć silnik na Gemini albo użyć przycisku „Otwórz w ChatGPT.com” powyżej.'
              : 'Direct ChatGPT API requires setting the server secret OPENAI_API_KEY in Settings > Secrets. Switch to Gemini or use "Open in ChatGPT.com" above.'}
          </div>
        )}

        {/* Messages Area */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {messages.length === 0 ? (
            <div className="flex h-full flex-col justify-center gap-5">
              <div className="text-center">
                <p className="font-[var(--font-display)] text-base font-bold text-white">
                  {lang === 'pl'
                    ? `Asystent dla: ${selectedApp.name}`
                    : `Assistant for: ${selectedApp.name}`}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {lang === 'pl'
                    ? 'Wybierz gotowy prompt albo wpisz własne pytanie dotyczące kodu, grafik JPG lub GitHuba.'
                    : 'Pick a quick prompt or ask anything about code, JPG assets, or GitHub.'}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {quickPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      setInput(prompt);
                      if (provider === 'gemini' || aiStatus.openaiConfigured) {
                        void sendMessage(prompt);
                      }
                    }}
                    className="rounded-xl border border-white/10 bg-[#111820] p-3.5 text-left text-xs leading-relaxed text-slate-200 transition-colors hover:border-emerald-400/40 hover:bg-emerald-500/8"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs ${
                    msg.role === 'user'
                      ? 'bg-emerald-500/18 text-emerald-50 border border-emerald-400/25'
                      : 'bg-[#121a24] text-slate-200 border border-white/10'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="mb-1.5 flex items-center justify-between gap-4 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span>
                        {msg.provider === 'openai'
                          ? `ChatGPT · ${msg.model || aiStatus.openaiModel}`
                          : 'Gemini AI'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.content)}
                        className="flex items-center gap-1 text-slate-300 hover:text-white normal-case tracking-normal"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-400" aria-hidden="true" />
                            <span>{lang === 'pl' ? 'Skopiowano' : 'Copied'}</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" aria-hidden="true" />
                            <span>{lang === 'pl' ? 'Kopiuj' : 'Copy'}</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                  {renderSafeMessageContent(msg.content)}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin text-emerald-400" aria-hidden="true" />
              <span>
                {provider === 'openai'
                  ? lang === 'pl'
                    ? 'ChatGPT przygotowuje odpowiedź...'
                    : 'ChatGPT is thinking...'
                  : lang === 'pl'
                    ? 'Gemini przygotowuje odpowiedź...'
                    : 'Gemini is thinking...'}
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-3 text-xs text-red-200"
            >
              {error}
            </div>
          )}
          <div ref={listEndRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="flex items-end gap-2.5 border-t border-white/10 bg-[#090e14] px-6 py-4"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void sendMessage();
              }
            }}
            rows={2}
            placeholder={
              lang === 'pl'
                ? 'Zadaj pytanie ChatGPT (Enter wysyła, Shift+Enter nowa linia)...'
                : 'Ask ChatGPT (Enter to send, Shift+Enter for newline)...'
            }
            className="flex-1 resize-none rounded-xl border border-white/12 bg-[#111820] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || input.trim().length < 2}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
            aria-label={lang === 'pl' ? 'Wyślij' : 'Send'}
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
