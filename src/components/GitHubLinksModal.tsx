import React, { useState } from 'react';
import { Check, Code2, Copy, ExternalLink, Github, Link2, Sparkles, Wand2, X } from 'lucide-react';
import { Lang, LoginAppConfig } from '../data/apps';
import { GitHubAuthState, GitHubRepoItem } from '../types/github';
import { RepoConfig, buildGitHubEditUrl, sanitizeExternalUrl } from '../utils/githubUrls';
import { GitHubAuthButton } from './GitHubAuthButton';

interface GitHubLinksModalProps {
  apps: LoginAppConfig[];
  lang: Lang;
  repoConfigs: Record<string, RepoConfig>;
  githubAuth: GitHubAuthState;
  githubRepos: GitHubRepoItem[];
  onRefreshGithubAuth: () => void;
  onLogoutGithub: () => Promise<void>;
  onSaveRepoConfig: (appId: string, config: RepoConfig) => void;
  onOpenPanel: (appId: string) => void;
  onOpenReplaceCode: (app: LoginAppConfig) => void;
  onOpenAiEdit: (app: LoginAppConfig) => void;
  onClose: () => void;
}

export function getDirectPanelUrl(appId: string, view: 'fullscreen' | 'stage' = 'fullscreen'): string {
  if (typeof window === 'undefined') return `#/${appId}/${view}`;
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}#/${appId}${view === 'fullscreen' ? '/fullscreen' : ''}`;
}

function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findBestRepoMatch(app: LoginAppConfig, repos: GitHubRepoItem[]): GitHubRepoItem | null {
  const candidates = [
    normalizeToken(app.id),
    normalizeToken(app.repoSlug),
    normalizeToken(app.name),
    normalizeToken(app.shortName),
  ].filter((t) => t.length >= 2);

  let best: { repo: GitHubRepoItem; score: number } | null = null;
  for (const repo of repos) {
    const rName = normalizeToken(repo.name);
    let score = 0;
    for (const c of candidates) {
      if (rName === c) score = Math.max(score, 100);
      else if (rName.includes(c) || c.includes(rName)) score = Math.max(score, 60);
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { repo, score };
    }
  }
  return best?.repo ?? null;
}

export const GitHubLinksModal: React.FC<GitHubLinksModalProps> = ({
  apps,
  lang,
  repoConfigs,
  githubAuth,
  githubRepos,
  onRefreshGithubAuth,
  onLogoutGithub,
  onSaveRepoConfig,
  onOpenPanel,
  onOpenReplaceCode,
  onOpenAiEdit,
  onClose,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedReadme, setCopiedReadme] = useState(false);
  const [autoMatchedNotice, setAutoMatchedNotice] = useState<string | null>(null);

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

  const handleAutoMatchAll = () => {
    let matchedCount = 0;
    for (const app of apps) {
      const best = findBestRepoMatch(app, githubRepos);
      if (best) {
        const current = repoConfigs[app.id];
        onSaveRepoConfig(app.id, {
          url: best.htmlUrl,
          branch: best.defaultBranch,
          filePath: current?.filePath || app.targetFileHint,
        });
        matchedCount += 1;
      }
    }
    setAutoMatchedNotice(
      lang === 'pl'
        ? `Automatycznie dopasowano ${matchedCount} z ${apps.length} aplikacji na podstawie nazw repozytoriów.`
        : `Automatically matched ${matchedCount} of ${apps.length} apps to repositories.`,
    );
  };

  const buildMarkdownList = () => {
    const lines = [
      lang === 'pl'
        ? '| Aplikacja | Nowy panel logowania | Repozytorium GitHub | Podmień plik |'
        : '| Application | New login panel | GitHub repository | Replace file |',
      '| --- | --- | --- | --- |',
    ];
    for (const app of apps) {
      const cfg = repoConfigs[app.id] ?? { url: '', branch: 'main', filePath: app.targetFileHint };
      const panelUrl = getDirectPanelUrl(app.id, 'fullscreen');
      const safeRepo = sanitizeExternalUrl(cfg.url);
      const editUrl = buildGitHubEditUrl(cfg);
      const repoCell = safeRepo ? `[GitHub](${safeRepo})` : '—';
      const editCell = editUrl ? `[Edytuj plik](${editUrl})` : '—';
      lines.push(
        `| **${app.name}** | [${lang === 'pl' ? 'Otwórz panel' : 'Open panel'}](${panelUrl}) | ${repoCell} | ${editCell} |`,
      );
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
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0e151d] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2
              id="github-modal-title"
              className="flex items-center gap-2 font-[var(--font-display)] text-lg font-bold text-white"
            >
              <Github className="h-5 w-5 text-sky-400" aria-hidden="true" />
              <span>
                {lang === 'pl'
                  ? 'Połączone repozytoria GitHub i podmiana kodu'
                  : 'Connected GitHub repositories & code swap'}
              </span>
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'pl'
                ? 'Zaloguj się przez GitHub, aby automatycznie wykryć wszystkie repozytoria z Twojego profilu i jednym kliknięciem przypisać je do paneli.'
                : 'Sign in with GitHub to auto-detect repositories in your profile and match them to panels in one click.'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <GitHubAuthButton
              auth={githubAuth}
              lang={lang}
              onAuthChange={onRefreshGithubAuth}
              onLogout={onLogoutGithub}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'pl' ? 'Zamknij' : 'Close'}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Status / Auto-match Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-[#0b1118] px-6 py-3 text-xs">
          <div className="text-slate-300">
            {githubAuth.connected ? (
              <span>
                <span className="font-semibold text-emerald-400">
                  {lang === 'pl' ? 'Wykryto:' : 'Detected:'}
                </span>{' '}
                {githubRepos.length}{' '}
                {lang === 'pl' ? 'repozytoriów na profilu GitHub' : 'repositories on GitHub profile'}
              </span>
            ) : (
              <span>
                {lang === 'pl'
                  ? 'Callback URL OAuth: '
                  : 'OAuth callback URL: '}
                <span className="font-[var(--font-mono)] text-sky-300">
                  {typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : '/auth/callback'}
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {githubAuth.connected && githubRepos.length > 0 && (
              <button
                type="button"
                onClick={handleAutoMatchAll}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap"
              >
                <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {lang === 'pl'
                    ? 'Auto-dopasuj repozytoria'
                    : 'Auto-match repos'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void copyText(buildMarkdownList(), 'readme')}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-sky-500 px-3 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap"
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
                    {lang === 'pl' ? 'Kopiuj linki README.md' : 'Copy README.md table'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>

        {autoMatchedNotice && (
          <div className="border-b border-emerald-400/20 bg-emerald-500/12 px-6 py-2 text-xs font-medium text-emerald-200">
            {autoMatchedNotice}
          </div>
        )}

        {/* List */}
        <div className="flex-1 overflow-auto divide-y divide-white/8 px-6">
          {apps.map((app) => {
            const cfg = repoConfigs[app.id] ?? {
              url: '',
              branch: 'main',
              filePath: app.targetFileHint,
            };
            const directUrl = getDirectPanelUrl(app.id, 'fullscreen');
            const editUrl = buildGitHubEditUrl(cfg);

            return (
              <div
                key={app.id}
                className="grid grid-cols-1 items-center gap-3 py-3.5 lg:grid-cols-[180px_1fr_auto]"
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
                    {cfg.filePath || app.targetFileHint}
                  </p>
                </div>

                {githubAuth.connected && githubRepos.length > 0 ? (
                  <select
                    value={cfg.url}
                    onChange={(e) => {
                      const picked = githubRepos.find((r) => r.htmlUrl === e.target.value);
                      onSaveRepoConfig(app.id, {
                        url: e.target.value,
                        branch: picked?.defaultBranch || cfg.branch || 'main',
                        filePath: cfg.filePath || app.targetFileHint,
                      });
                    }}
                    aria-label={`Select GitHub repo for ${app.name}`}
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
                  >
                    <option value="">
                      {lang === 'pl' ? '— Wybierz repozytorium z profilu —' : '— Select repository —'}
                    </option>
                    {githubRepos.map((repo) => (
                      <option key={repo.id} value={repo.htmlUrl}>
                        {repo.fullName} ({repo.defaultBranch}){repo.isPrivate ? ' · private' : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="url"
                    value={cfg.url}
                    onChange={(e) =>
                      onSaveRepoConfig(app.id, { ...cfg, url: e.target.value })
                    }
                    placeholder="https://github.com/uzytkownik/repo"
                    aria-label={`GitHub URL ${app.name}`}
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#080d12] px-3 text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                  />
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenReplaceCode(app);
                    }}
                    className="flex h-9 items-center gap-1 rounded-lg border border-white/12 bg-white/6 px-2.5 text-xs font-medium text-white transition-colors hover:bg-white/12 whitespace-nowrap"
                  >
                    <Code2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Podmień kod' : 'Replace code'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAiEdit(app);
                    }}
                    className="flex h-9 items-center gap-1 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/20 whitespace-nowrap"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText(directUrl, app.id)}
                    title={lang === 'pl' ? 'Kopiuj bezpośredni link' : 'Copy direct link'}
                    aria-label={`${lang === 'pl' ? 'Link' : 'Link'} ${app.name}`}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#111820] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
                  >
                    {copiedId === app.id ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                  {editUrl && (
                    <a
                      href={editUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={lang === 'pl' ? 'Edytuj plik w GitHub' : 'Edit file in GitHub'}
                      aria-label={`${app.name} GitHub Edit`}
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-400/35 bg-sky-500/10 text-sky-300 transition-colors hover:bg-sky-500/20"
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
