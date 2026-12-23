import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Github, Link2, X } from 'lucide-react';
import { LOGIN_APPS, Lang } from '../data/apps';

interface GitHubLinksModalProps {
  lang: Lang;
  repoUrls: Record<string, string>;
  onSaveRepoUrl: (appId: string, url: string) => void;
  onOpenPanel: (appId: string) => void;
  onClose: () => void;
}

export function getDirectPanelUrl(appId: string, view: 'fullscreen' | 'stage' = 'fullscreen'): string {
  if (typeof window === 'undefined') return `#/${appId}/${view}`;
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}#/${appId}${view === 'fullscreen' ? '/fullscreen' : ''}`;
}

export function sanitizeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export const GitHubLinksModal: React.FC<GitHubLinksModalProps> = ({
  lang,
  repoUrls,
  onSaveRepoUrl,
  onOpenPanel,
  onClose,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedReadme, setCopiedReadme] = useState(false);

  const copyText = async (text: string, key: string) => {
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
    if (key === 'readme') {
      setCopiedReadme(true);
      window.setTimeout(() => setCopiedReadme(false), 1800);
    } else {
      setCopiedId(key);
      window.setTimeout(() => setCopiedId(null), 1600);
    }
  };

  const buildMarkdownList = () => {
    const lines = [
      lang === 'pl'
        ? '| Aplikacja | Nowy panel logowania | Repozytorium GitHub |'
        : '| Application | New login panel | GitHub repository |',
      '| --- | --- | --- |',
    ];
    for (const app of LOGIN_APPS) {
      const panelUrl = getDirectPanelUrl(app.id, 'fullscreen');
      const safeRepo = sanitizeExternalUrl(repoUrls[app.id] ?? '');
      const repoCell = safeRepo ? `[GitHub](${safeRepo})` : '—';
      lines.push(`| **${app.name}** | [${lang === 'pl' ? 'Otwórz panel' : 'Open panel'}](${panelUrl}) | ${repoCell} |`);
    }
    return lines.join('\n');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0e151d] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2
              id="github-modal-title"
              className="flex items-center gap-2 font-[var(--font-display)] text-lg font-bold text-white"
            >
              <Github className="h-5 w-5 text-sky-400" aria-hidden="true" />
              <span>
                {lang === 'pl'
                  ? 'Linki bezpośrednie i repozytoria GitHub'
                  : 'Direct links & GitHub repositories'}
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'pl'
                ? 'Wklej adresy swoich repozytoriów (zapisują się lokalnie w przeglądarce). Kliknięcie linku otwiera od razu pełnoekranowy panel konkretnej aplikacji — bez zmian folderów i z działającymi grafikami JPG.'
                : 'Paste your repository URLs (saved locally). Clicking any direct link launches that app login panel fullscreen with GitHub-Pages-safe relative JPG paths.'}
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

        {/* Status banner for JPG fix */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-[#0b1118] px-6 py-3 text-xs">
          <div className="text-slate-300">
            <span className="font-semibold text-emerald-400">
              {lang === 'pl' ? 'Naprawione ścieżki JPG:' : 'JPG paths fixed:'}
            </span>{' '}
            {lang === 'pl'
              ? 'base: "./" w vite.config.ts · względne URL-e · plik public/.nojekyll · bez zmian nazw folderów'
              : 'base: "./" in vite.config.ts · relative URLs · public/.nojekyll · unchanged folder layout'}
          </div>
          <button
            type="button"
            onClick={() => copyText(buildMarkdownList(), 'readme')}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-sky-500 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
          >
            {copiedReadme ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'pl' ? 'Skopiowano tabelę' : 'Table copied'}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {lang === 'pl' ? 'Kopiuj linki do README.md' : 'Copy README.md table'}
                </span>
              </>
            )}
          </button>
        </div>

        {/* List of all 10 apps */}
        <div className="flex-1 overflow-auto divide-y divide-white/8 px-6">
          {LOGIN_APPS.map((app) => {
            const directUrl = getDirectPanelUrl(app.id, 'fullscreen');
            const repoVal = repoUrls[app.id] ?? '';
            const validRepo = sanitizeExternalUrl(repoVal);

            return (
              <div
                key={app.id}
                className="grid grid-cols-1 items-center gap-3 py-3.5 md:grid-cols-[190px_1fr_auto]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-[var(--font-mono)] text-[11px] text-slate-500 tabular-nums">
                      {String(app.order).padStart(2, '0')}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenPanel(app.id);
                        onClose();
                      }}
                      className="truncate text-left font-[var(--font-display)] text-sm font-bold text-white hover:text-sky-400"
                    >
                      {app.name}
                    </button>
                  </div>
                  <p className="truncate font-[var(--font-mono)] text-[10px] text-slate-500">
                    #/{app.id}/fullscreen
                  </p>
                </div>

                <input
                  type="url"
                  value={repoVal}
                  onChange={(e) => onSaveRepoUrl(app.id, e.target.value)}
                  placeholder="https://github.com/..."
                  aria-label={`GitHub URL ${app.name}`}
                  className="h-9 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                />

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(directUrl, app.id)}
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/12 whitespace-nowrap shrink-0"
                  >
                    {copiedId === app.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                        <span>{lang === 'pl' ? 'Skopiowano' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{lang === 'pl' ? 'Kopiuj link' : 'Copy link'}</span>
                      </>
                    )}
                  </button>
                  {validRepo && (
                    <a
                      href={validRepo}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={lang === 'pl' ? 'Otwórz repozytorium GitHub' : 'Open GitHub repository'}
                      aria-label={`${app.name} GitHub`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#111820] text-slate-300 transition-colors hover:border-sky-400/50 hover:text-white"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
