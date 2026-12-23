import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Github,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  UploadCloud,
  X,
} from 'lucide-react';
import { Lang, LoginAppConfig } from '../data/apps';
import { GitHubAuthState, GitHubRepoItem } from '../types/github';
import { buildConfigJson, buildStandaloneReactCode } from '../utils/codeExport';
import {
  RepoConfig,
  buildGitHubEditUrl,
  parseGitHubRepo,
} from '../utils/githubUrls';
import { GitHubAuthButton } from './GitHubAuthButton';

interface ReplaceCodeModalProps {
  app: LoginAppConfig;
  lang: Lang;
  repoConfig: RepoConfig;
  savedCustomCode?: string;
  githubAuth: GitHubAuthState;
  githubRepos: GitHubRepoItem[];
  reposLoading: boolean;
  onRefreshGithubAuth: () => void;
  onLogoutGithub: () => Promise<void>;
  onRefreshRepos: () => Promise<void>;
  onSaveRepoConfig: (config: RepoConfig) => void;
  onSaveCustomCode: (code: string | null) => void;
  onClose: () => void;
}

export const ReplaceCodeModal: React.FC<ReplaceCodeModalProps> = ({
  app,
  lang,
  repoConfig,
  savedCustomCode,
  githubAuth,
  githubRepos,
  reposLoading,
  onRefreshGithubAuth,
  onLogoutGithub,
  onRefreshRepos,
  onSaveRepoConfig,
  onSaveCustomCode,
  onClose,
}) => {
  const [tab, setTab] = useState<'tsx' | 'json'>('tsx');
  const [repoUrl, setRepoUrl] = useState(repoConfig.url);
  const [branch, setBranch] = useState(repoConfig.branch || 'main');
  const [filePath, setFilePath] = useState(repoConfig.filePath || app.targetFileHint);
  const [repoSearch, setRepoSearch] = useState('');
  const [detecting, setDetecting] = useState(false);
  const [detectedFiles, setDetectedFiles] = useState<string[]>([]);
  const [hasNojekyll, setHasNojekyll] = useState<boolean | null>(null);
  const [ensureNojekyll, setEnsureNojekyll] = useState(true);
  const [committing, setCommitting] = useState(false);
  const [commitError, setCommitError] = useState<string | null>(null);
  const [commitResult, setCommitResult] = useState<{
    commitUrl?: string;
    fileUrl?: string;
    path: string;
    updated: boolean;
    addedNojekyll?: boolean;
  } | null>(null);

  const generatedTsx = buildStandaloneReactCode(app);
  const generatedJson = buildConfigJson(app);
  const [draftCode, setDraftCode] = useState(savedCustomCode ?? generatedTsx);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    setRepoUrl(repoConfig.url);
    setBranch(repoConfig.branch || 'main');
    setFilePath(repoConfig.filePath || app.targetFileHint);
    setDraftCode(savedCustomCode ?? generatedTsx);
    setSavedNotice(null);
    setCommitError(null);
    setCommitResult(null);
  }, [app.id, repoConfig.url, repoConfig.branch, repoConfig.filePath, savedCustomCode, generatedTsx]);

  const activeContent = tab === 'tsx' ? draftCode : generatedJson;
  const parsedRepo = parseGitHubRepo(repoUrl);
  const editUrl = buildGitHubEditUrl({ url: repoUrl, branch, filePath });

  const fileName =
    tab === 'tsx'
      ? filePath.split('/').filter(Boolean).pop() || `${app.repoSlug}-LoginPage.tsx`
      : `${app.repoSlug}-login-config.json`;

  const filteredRepos = useMemo(() => {
    const q = repoSearch.trim().toLowerCase();
    if (!q) return githubRepos;
    return githubRepos.filter(
      (r) =>
        r.fullName.toLowerCase().includes(q) ||
        r.name.toLowerCase().includes(q) ||
        r.description.toLowerCase().includes(q),
    );
  }, [githubRepos, repoSearch]);

  const runDetectLoginFiles = useCallback(
    async (owner: string, repo: string, targetBranch: string) => {
      if (!githubAuth.connected) return;
      setDetecting(true);
      try {
        const params = new URLSearchParams({ owner, repo, branch: targetBranch });
        const res = await fetch(`/api/github/detect-login?${params.toString()}`, {
          credentials: 'include',
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          candidates?: string[];
          hasNojekyll?: boolean;
          detectedDefault?: string;
        };
        const candidates = data.candidates ?? [];
        setDetectedFiles(candidates);
        setHasNojekyll(Boolean(data.hasNojekyll));
        setEnsureNojekyll(!data.hasNojekyll);
        if (candidates.length > 0) {
          setFilePath(candidates[0]);
          onSaveRepoConfig({
            url: `https://github.com/${owner}/${repo}`,
            branch: targetBranch,
            filePath: candidates[0],
          });
        }
      } catch {
        // Leave user file path untouched on network error
      } finally {
        setDetecting(false);
      }
    },
    [githubAuth.connected, onSaveRepoConfig],
  );

  // Auto-detect login files when modal opens with a connected repo
  useEffect(() => {
    if (githubAuth.connected && parsedRepo) {
      void runDetectLoginFiles(parsedRepo.owner, parsedRepo.repo, branch || 'main');
    }
    // Run only when connection state or repo identity changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [githubAuth.connected, parsedRepo?.owner, parsedRepo?.repo]);

  const handleSelectRepo = (repo: GitHubRepoItem) => {
    setRepoUrl(repo.htmlUrl);
    setBranch(repo.defaultBranch);
    setCommitError(null);
    setCommitResult(null);
    onSaveRepoConfig({
      url: repo.htmlUrl,
      branch: repo.defaultBranch,
      filePath,
    });
    void runDetectLoginFiles(repo.owner, repo.name, repo.defaultBranch);
  };

  const persistRepoFields = (nextUrl: string, nextBranch: string, nextPath: string) => {
    onSaveRepoConfig({
      url: nextUrl,
      branch: nextBranch || 'main',
      filePath: nextPath || app.targetFileHint,
    });
  };

  const handleDirectCommit = async () => {
    if (!githubAuth.connected) {
      setCommitError(
        lang === 'pl'
          ? 'Najpierw zaloguj się przez GitHub powyżej.'
          : 'Please sign in with GitHub first.',
      );
      return;
    }
    if (!parsedRepo) {
      setCommitError(
        lang === 'pl'
          ? 'Wybierz repozytorium z listy powyżej.'
          : 'Please select a repository from the list above.',
      );
      return;
    }
    setCommitting(true);
    setCommitError(null);
    setCommitResult(null);

    try {
      const res = await fetch('/api/github/replace-login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          owner: parsedRepo.owner,
          repo: parsedRepo.repo,
          branch: branch || 'main',
          filePath: filePath.trim() || app.targetFileHint,
          content: draftCode,
          ensureNojekyll: ensureNojekyll && hasNojekyll === false,
          commitMessage: `Replace login panel for ${app.name} (${filePath.trim() || app.targetFileHint})`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        commitUrl?: string;
        fileUrl?: string;
        path?: string;
        updated?: boolean;
        addedNojekyll?: boolean;
      };
      if (!res.ok || !data.ok) {
        throw new Error(
          data.error ||
            (lang === 'pl'
              ? 'Nie udało się podmienić pliku w GitHubie.'
              : 'Failed to replace file on GitHub.'),
        );
      }

      onSaveCustomCode(draftCode);
      setCommitResult({
        commitUrl: data.commitUrl,
        fileUrl: data.fileUrl,
        path: data.path || filePath,
        updated: Boolean(data.updated),
        addedNojekyll: Boolean(data.addedNojekyll),
      });
      if (data.addedNojekyll) setHasNojekyll(true);
    } catch (err) {
      setCommitError(
        err instanceof Error
          ? err.message
          : lang === 'pl'
            ? 'Błąd podczas wysyłania zmian na GitHub.'
            : 'Error committing changes to GitHub.',
      );
    } finally {
      setCommitting(false);
    }
  };

  const handleSaveCode = () => {
    onSaveCustomCode(draftCode);
    setSavedNotice(
      lang === 'pl' ? 'Zapisano nową wersję kodu lokalnie.' : 'Custom panel code saved locally.',
    );
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleResetCode = () => {
    setDraftCode(generatedTsx);
    onSaveCustomCode(null);
    setSavedNotice(
      lang === 'pl'
        ? 'Przywrócono kod wygenerowany z ustawień panelu.'
        : 'Restored generated panel code.',
    );
    window.setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeContent);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = activeContent;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const blob = new Blob([activeContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="replace-code-title"
    >
      <div className="flex max-h-[94vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0e151d] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2
              id="replace-code-title"
              className="flex items-center gap-2 font-[var(--font-display)] text-lg font-bold text-white"
            >
              <Code2 className="h-5 w-5 text-sky-400" aria-hidden="true" />
              <span>
                {lang === 'pl' ? 'Podmień kod' : 'Replace code'} — {app.name}
              </span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === 'pl'
                ? 'Zaloguj się przez GitHub, wybierz repozytorium z listy Twojego profilu i jednym kliknięciem podmień plik logowania — bez kopiowania i bez zmian folderów.'
                : 'Sign in with GitHub, pick a repository from your profile, and commit the replacement login file in one click.'}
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

        {/* Scrollable Content */}
        <div className="flex-1 overflow-auto">
          {/* GitHub Connection & Live Repo Picker */}
          <div className="border-b border-white/8 bg-[#0b1118] px-6 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-slate-300">
                <Github className="h-4 w-4 text-sky-400" aria-hidden="true" />
                <span className="font-semibold text-white">
                  {githubAuth.connected
                    ? lang === 'pl'
                      ? `Połączono z GitHub (${githubRepos.length} repozytoriów)`
                      : `Connected to GitHub (${githubRepos.length} repos)`
                    : lang === 'pl'
                      ? 'Zaloguj się przez GitHub, aby automatycznie wczytać swoje repozytoria'
                      : 'Sign in with GitHub to auto-list your repositories'}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {githubAuth.connected && (
                  <button
                    type="button"
                    disabled={reposLoading}
                    onClick={() => void onRefreshRepos()}
                    className="flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/6 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/12 disabled:opacity-60 whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${reposLoading ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>{lang === 'pl' ? 'Odśwież listę' : 'Refresh'}</span>
                  </button>
                )}
                <GitHubAuthButton
                  auth={githubAuth}
                  lang={lang}
                  onAuthChange={onRefreshGithubAuth}
                  onLogout={onLogoutGithub}
                />
              </div>
            </div>

            {/* Searchable Profile Repositories List when Logged In */}
            {githubAuth.connected && (
              <div className="mt-4">
                <div className="relative mb-2">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={repoSearch}
                    onChange={(e) => setRepoSearch(e.target.value)}
                    placeholder={
                      lang === 'pl'
                        ? 'Szukaj repozytorium na Twoim profilu GitHub...'
                        : 'Filter repositories in your GitHub profile...'
                    }
                    className="h-9 w-full rounded-lg border border-white/12 bg-[#070c11] pl-9 pr-3 text-xs text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                {reposLoading ? (
                  <div className="flex items-center gap-2 py-4 text-xs text-slate-400">
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>
                      {lang === 'pl'
                        ? 'Wczytywanie repozytoriów z Twojego profilu...'
                        : 'Loading repositories from your profile...'}
                    </span>
                  </div>
                ) : filteredRepos.length === 0 ? (
                  <p className="py-3 text-xs text-slate-400">
                    {lang === 'pl'
                      ? 'Nie znaleziono pasujących repozytoriów.'
                      : 'No matching repositories found.'}
                  </p>
                ) : (
                  <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredRepos.map((repo) => {
                      const isSelected =
                        parsedRepo?.owner.toLowerCase() === repo.owner.toLowerCase() &&
                        parsedRepo?.repo.toLowerCase() === repo.name.toLowerCase();
                      return (
                        <button
                          key={repo.id}
                          type="button"
                          onClick={() => handleSelectRepo(repo)}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                            isSelected
                              ? 'border-sky-400 bg-sky-500/18 text-white'
                              : 'border-white/10 bg-[#080d12] text-slate-300 hover:border-white/25 hover:text-white'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-semibold truncate">
                              {repo.isPrivate && (
                                <Lock className="h-3 w-3 shrink-0 text-amber-300" aria-hidden="true" />
                              )}
                              <span className="truncate">{repo.name}</span>
                            </div>
                            <div className="truncate text-[10px] text-slate-500">
                              {repo.owner} · {repo.defaultBranch}
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="h-4 w-4 shrink-0 text-sky-400" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Target Repo / Branch / File Path Fields */}
            <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-[1.4fr_110px_1fr]">
              <div>
                <label
                  htmlFor="replace-repo-url"
                  className="mb-1 block text-[11px] font-semibold text-slate-300"
                >
                  {lang === 'pl' ? 'Wybrane repozytorium' : 'Selected repository'}
                </label>
                <input
                  id="replace-repo-url"
                  type="url"
                  value={repoUrl}
                  onChange={(e) => {
                    setRepoUrl(e.target.value);
                    persistRepoFields(e.target.value, branch, filePath);
                  }}
                  placeholder="https://github.com/uzytkownik/repozytorium"
                  className="h-9 w-full rounded-lg border border-white/12 bg-[#070c11] px-3 text-xs text-white placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="replace-branch"
                  className="mb-1 block text-[11px] font-semibold text-slate-300"
                >
                  {lang === 'pl' ? 'Gałąź' : 'Branch'}
                </label>
                <input
                  id="replace-branch"
                  type="text"
                  value={branch}
                  onChange={(e) => {
                    setBranch(e.target.value);
                    persistRepoFields(repoUrl, e.target.value, filePath);
                  }}
                  placeholder="main"
                  className="h-9 w-full rounded-lg border border-white/12 bg-[#070c11] px-3 font-[var(--font-mono)] text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="replace-file-path"
                  className="mb-1 flex items-center justify-between text-[11px] font-semibold text-slate-300"
                >
                  <span>{lang === 'pl' ? 'Docelowy plik' : 'Target file path'}</span>
                  {detecting && (
                    <span className="flex items-center gap-1 text-[10px] font-normal text-sky-400">
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      {lang === 'pl' ? 'Wykrywam...' : 'Scanning...'}
                    </span>
                  )}
                </label>
                <input
                  id="replace-file-path"
                  type="text"
                  value={filePath}
                  onChange={(e) => {
                    setFilePath(e.target.value);
                    persistRepoFields(repoUrl, branch, e.target.value);
                  }}
                  placeholder="src/pages/LoginPage.tsx"
                  className="h-9 w-full rounded-lg border border-white/12 bg-[#070c11] px-3 font-[var(--font-mono)] text-xs text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Auto-detected login file suggestions */}
            {detectedFiles.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400">
                  {lang === 'pl' ? 'Wykryte pliki logowania:' : 'Detected login files:'}
                </span>
                {detectedFiles.map((candidate) => (
                  <button
                    key={candidate}
                    type="button"
                    onClick={() => {
                      setFilePath(candidate);
                      persistRepoFields(repoUrl, branch, candidate);
                    }}
                    className={`rounded-md border px-2 py-0.5 font-[var(--font-mono)] text-[11px] transition-colors ${
                      filePath === candidate
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-white/12 bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {candidate}
                  </button>
                ))}
              </div>
            )}

            {/* Direct Commit Action Row */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              {githubAuth.connected && hasNojekyll === false ? (
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={ensureNojekyll}
                    onChange={(e) => setEnsureNojekyll(e.target.checked)}
                    className="h-4 w-4 rounded accent-sky-500"
                  />
                  <span>
                    {lang === 'pl'
                      ? 'Dodaj też public/.nojekyll (naprawia JPG na GitHub Pages)'
                      : 'Also add public/.nojekyll for GitHub Pages JPG support'}
                  </span>
                </label>
              ) : (
                <span className="text-[11px] text-slate-400">
                  {lang === 'pl'
                    ? 'Ścieżki JPG w kodzie są względne (./assets/aistudio/...) i nie zmieniają folderów.'
                    : 'JPG asset paths stay relative (./assets/aistudio/...) with zero folder changes.'}
                </span>
              )}

              <div className="flex flex-wrap items-center gap-2">
                {githubAuth.connected && parsedRepo && (
                  <button
                    type="button"
                    disabled={committing}
                    onClick={() => void handleDirectCommit()}
                    className="flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-4 text-xs font-bold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60 whitespace-nowrap"
                  >
                    {committing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        <span>{lang === 'pl' ? 'Wysyłanie...' : 'Committing...'}</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {lang === 'pl'
                            ? 'Podmień kod w GitHub'
                            : 'Commit replacement to GitHub'}
                        </span>
                      </>
                    )}
                  </button>
                )}

                {editUrl && (
                  <a
                    href={editUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => void handleCopy()}
                    className="flex h-10 items-center gap-1.5 rounded-lg border border-white/14 bg-white/6 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/12 whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Otwórz w GitHub' : 'Open in GitHub'}</span>
                  </a>
                )}
              </div>
            </div>

            {commitError && (
              <div
                role="alert"
                className="mt-3 rounded-xl border border-red-400/30 bg-red-500/15 px-4 py-2.5 text-xs text-red-200"
              >
                {commitError}
              </div>
            )}

            {commitResult && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/14 px-4 py-2.5 text-xs text-emerald-100">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                  <span>
                    {commitResult.updated
                      ? lang === 'pl'
                        ? `Podmieniono plik ${commitResult.path} w repozytorium GitHub.`
                        : `Updated ${commitResult.path} on GitHub.`
                      : lang === 'pl'
                        ? `Utworzono plik ${commitResult.path} w repozytorium GitHub.`
                        : `Created ${commitResult.path} on GitHub.`}
                    {commitResult.addedNojekyll ? ' (+ public/.nojekyll)' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  {commitResult.commitUrl && (
                    <a
                      href={commitResult.commitUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-emerald-300 hover:underline"
                    >
                      {lang === 'pl' ? 'Zobacz commit' : 'View commit'}
                    </a>
                  )}
                  {commitResult.fileUrl && (
                    <a
                      href={commitResult.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-sky-300 hover:underline"
                    >
                      {lang === 'pl' ? 'Zobacz plik' : 'View file'}
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Code Editor Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-[#0c1219] px-6 py-2.5">
            <div className="flex items-center gap-1 rounded-lg bg-white/6 p-1">
              <button
                type="button"
                onClick={() => setTab('tsx')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'tsx'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>React (.tsx)</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('json')}
                className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  tab === 'json'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Konfiguracja (.json)</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {tab === 'tsx' && (
                <>
                  <button
                    type="button"
                    onClick={handleResetCode}
                    className="flex h-8 items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white whitespace-nowrap"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Reset' : 'Reset'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCode}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/30 border border-emerald-400/30 whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Zapisz lokalnie' : 'Save locally'}</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleDownload}
                className="flex h-8 items-center gap-1.5 rounded-lg border border-white/14 bg-white/5 px-2.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'pl' ? 'Pobierz' : 'Download'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="flex h-8 items-center gap-1.5 rounded-lg bg-white/14 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/22 whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Skopiowano' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Kopiuj' : 'Copy'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {savedNotice && (
            <div className="border-b border-emerald-500/20 bg-emerald-500/12 px-6 py-2 text-xs font-medium text-emerald-200">
              {savedNotice}
            </div>
          )}

          {/* Code Editor */}
          <div className="bg-[#070b10]">
            {tab === 'tsx' ? (
              <textarea
                value={draftCode}
                onChange={(e) => setDraftCode(e.target.value)}
                spellCheck={false}
                aria-label={`${app.name} TSX source code`}
                className="h-[320px] w-full resize-none bg-transparent p-5 font-[var(--font-mono)] text-xs leading-relaxed text-slate-100 focus:outline-none"
              />
            ) : (
              <pre className="h-[320px] overflow-auto p-5 font-[var(--font-mono)] text-xs leading-relaxed text-slate-200">
                <code>{generatedJson}</code>
              </pre>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
