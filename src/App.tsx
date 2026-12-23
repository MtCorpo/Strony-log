import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  Code2,
  Columns2,
  ExternalLink,
  Github,
  Link2,
  Maximize2,
  MessageSquareCode,
  Minimize2,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { AppCategory, CATEGORIES, LOGIN_APPS, Lang, LoginAppConfig } from './data/apps';
import { LoginPanel } from './components/LoginPanel';
import { ReplaceCodeModal } from './components/ReplaceCodeModal';
import { AiEditModal } from './components/AiEditModal';
import { CreatePanelModal } from './components/CreatePanelModal';
import { ChatGptModal } from './components/ChatGptModal';
import { GitHubAuthButton } from './components/GitHubAuthButton';
import { GitHubLinksModal, getDirectPanelUrl } from './components/GitHubLinksModal';
import { AiStatus } from './types/ai';
import { GitHubAuthState, GitHubRepoItem } from './types/github';
import { resolveAssetUrl } from './utils/assetUrl';
import { RepoConfig, buildGitHubEditUrl, sanitizeExternalUrl } from './utils/githubUrls';

type ViewMode = 'gallery' | 'stage' | 'compare' | 'fullscreen';

const REPO_LEGACY_KEY = 'mtc_login_github_urls_v1';
const REPO_CONFIG_KEY = 'mtc_login_repo_configs_v2';
const CUSTOM_PANELS_KEY = 'mtc_login_custom_panels_v1';
const OVERRIDES_KEY = 'mtc_login_panel_overrides_v1';
const CODE_OVERRIDES_KEY = 'mtc_login_code_overrides_v1';

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function saveJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

function parseRouteFromLocation(allApps: LoginAppConfig[]): { appId: string; view: ViewMode } | null {
  if (typeof window === 'undefined') return null;

  const params = new URLSearchParams(window.location.search);
  const queryApp = params.get('app')?.trim().toLowerCase();
  const queryView = params.get('view')?.trim().toLowerCase();

  if (queryApp) {
    const match = allApps.find((a) => a.id === queryApp || a.repoSlug === queryApp);
    if (match) {
      const view: ViewMode =
        queryView === 'stage' || queryView === 'compare' || queryView === 'fullscreen'
          ? queryView
          : 'fullscreen';
      return { appId: match.id, view };
    }
  }

  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (!hash) return null;
  const parts = hash.split('/').filter(Boolean);
  const hashApp = parts[0]?.toLowerCase();
  const hashView = parts[1]?.toLowerCase();
  const match = allApps.find((a) => a.id === hashApp || a.repoSlug === hashApp);
  if (!match) return null;
  const view: ViewMode =
    hashView === 'fullscreen' || hashView === 'compare' || hashView === 'stage'
      ? hashView
      : 'stage';
  return { appId: match.id, view };
}

function writeHashRoute(appId: string, view: ViewMode) {
  if (typeof window === 'undefined') return;
  const nextHash =
    view === 'gallery'
      ? ''
      : view === 'stage'
        ? `#/${appId}`
        : `#/${appId}/${view}`;
  if (window.location.hash !== nextHash) {
    if (nextHash) {
      window.history.replaceState(null, '', nextHash);
    } else {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }
}

export default function App() {
  const [lang, setLang] = useState<Lang>('pl');
  const [category, setCategory] = useState<AppCategory>('all');
  const [search, setSearch] = useState('');

  const [customPanels, setCustomPanels] = useState<LoginAppConfig[]>(() =>
    loadJson<LoginAppConfig[]>(CUSTOM_PANELS_KEY, []),
  );
  const [overrides, setOverrides] = useState<Record<string, Partial<LoginAppConfig>>>(() =>
    loadJson<Record<string, Partial<LoginAppConfig>>>(OVERRIDES_KEY, {}),
  );
  const [codeOverrides, setCodeOverrides] = useState<Record<string, string>>(() =>
    loadJson<Record<string, string>>(CODE_OVERRIDES_KEY, {}),
  );
  const [repoConfigs, setRepoConfigs] = useState<Record<string, RepoConfig>>(() => {
    const v2 = loadJson<Record<string, RepoConfig>>(REPO_CONFIG_KEY, {});
    if (Object.keys(v2).length > 0) return v2;
    const legacy = loadJson<Record<string, string>>(REPO_LEGACY_KEY, {});
    const migrated: Record<string, RepoConfig> = {};
    for (const [id, url] of Object.entries(legacy)) {
      if (url) {
        migrated[id] = { url, branch: 'main', filePath: 'src/pages/LoginPage.tsx' };
      }
    }
    return migrated;
  });

  const allApps = useMemo<LoginAppConfig[]>(() => {
    const mergedBuiltIns = LOGIN_APPS.map((base) =>
      overrides[base.id] ? { ...base, ...overrides[base.id] } : base,
    );
    const mergedCustom = customPanels.map((base, idx) => {
      const withOrder = { ...base, order: LOGIN_APPS.length + idx + 1 };
      return overrides[base.id] ? { ...withOrder, ...overrides[base.id] } : withOrder;
    });
    return [...mergedBuiltIns, ...mergedCustom];
  }, [customPanels, overrides]);

  const initialRoute = useMemo(() => parseRouteFromLocation(allApps), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedId, setSelectedId] = useState<string>(initialRoute?.appId ?? LOGIN_APPS[0].id);
  const [viewMode, setViewMode] = useState<ViewMode>(initialRoute?.view ?? 'gallery');

  const [replaceCodeAppId, setReplaceCodeAppId] = useState<string | null>(null);
  const [aiEditAppId, setAiEditAppId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showGithubModal, setShowGithubModal] = useState(false);
  const [showChatGptModal, setShowChatGptModal] = useState(false);
  const [copiedDirectId, setCopiedDirectId] = useState<string | null>(null);

  const [githubAuth, setGithubAuth] = useState<GitHubAuthState>({
    loading: true,
    configured: false,
    connected: false,
    user: null,
  });
  const [githubRepos, setGithubRepos] = useState<GitHubRepoItem[]>([]);
  const [reposLoading, setReposLoading] = useState(false);

  const [aiStatus, setAiStatus] = useState<AiStatus>({
    loading: true,
    geminiConfigured: true,
    openaiConfigured: false,
    openaiModel: 'gpt-4o-mini',
  });

  const fetchGithubRepos = useCallback(async () => {
    setReposLoading(true);
    try {
      const res = await fetch('/api/github/repos', { credentials: 'include' });
      if (!res.ok) {
        setGithubRepos([]);
        return;
      }
      const data = (await res.json()) as { repos?: GitHubRepoItem[] };
      setGithubRepos(Array.isArray(data.repos) ? data.repos : []);
    } catch {
      setGithubRepos([]);
    } finally {
      setReposLoading(false);
    }
  }, []);

  const refreshGithubAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/status', { credentials: 'include' });
      if (!res.ok) {
        setGithubAuth({ loading: false, configured: false, connected: false, user: null });
        setGithubRepos([]);
        return;
      }
      const data = (await res.json()) as {
        configured?: boolean;
        connected?: boolean;
        user?: GitHubAuthState['user'];
      };
      const connected = Boolean(data.connected && data.user);
      setGithubAuth({
        loading: false,
        configured: Boolean(data.configured),
        connected,
        user: connected ? (data.user ?? null) : null,
      });
      if (connected) {
        void fetchGithubRepos();
      } else {
        setGithubRepos([]);
      }
    } catch {
      setGithubAuth({ loading: false, configured: false, connected: false, user: null });
      setGithubRepos([]);
    }
  }, [fetchGithubRepos]);

  const handleLogoutGithub = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // Ignore network errors while clearing local state
    }
    setGithubAuth((prev) => ({ ...prev, loading: false, connected: false, user: null }));
    setGithubRepos([]);
  }, []);

  useEffect(() => {
    void refreshGithubAuth();
  }, [refreshGithubAuth]);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: Partial<AiStatus> | null) => {
        if (!active || !data) return;
        setAiStatus({
          loading: false,
          geminiConfigured: Boolean(data.geminiConfigured),
          openaiConfigured: Boolean(data.openaiConfigured),
          openaiModel: typeof data.openaiModel === 'string' ? data.openaiModel : 'gpt-4o-mini',
        });
      })
      .catch(() => {
        if (!active) return;
        setAiStatus((prev) => ({ ...prev, loading: false }));
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    saveJson(CUSTOM_PANELS_KEY, customPanels);
  }, [customPanels]);

  useEffect(() => {
    saveJson(OVERRIDES_KEY, overrides);
  }, [overrides]);

  useEffect(() => {
    saveJson(CODE_OVERRIDES_KEY, codeOverrides);
  }, [codeOverrides]);

  useEffect(() => {
    saveJson(REPO_CONFIG_KEY, repoConfigs);
  }, [repoConfigs]);

  useEffect(() => {
    writeHashRoute(selectedId, viewMode);
  }, [selectedId, viewMode]);

  useEffect(() => {
    const onHashChange = () => {
      const route = parseRouteFromLocation(allApps);
      if (route) {
        setSelectedId(route.appId);
        setViewMode(route.view);
      } else {
        setViewMode('gallery');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [allApps]);

  const getRepoConfig = (app: LoginAppConfig): RepoConfig =>
    repoConfigs[app.id] ?? { url: '', branch: 'main', filePath: app.targetFileHint };

  const handleSaveRepoConfig = (appId: string, config: RepoConfig) => {
    setRepoConfigs((prev) => ({ ...prev, [appId]: config }));
  };

  const handleApplyAiPatch = (appId: string, patch: Partial<LoginAppConfig>) => {
    setOverrides((prev) => ({
      ...prev,
      [appId]: { ...(prev[appId] ?? {}), ...patch },
    }));
  };

  const handleResetOverride = (appId: string) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[appId];
      return next;
    });
  };

  const handleSaveCustomCode = (appId: string, code: string | null) => {
    setCodeOverrides((prev) => {
      const next = { ...prev };
      if (code === null) {
        delete next[appId];
      } else {
        next[appId] = code;
      }
      return next;
    });
  };

  const handleCreatePanel = (panel: LoginAppConfig, repoUrl: string) => {
    setCustomPanels((prev) => [...prev, panel]);
    if (repoUrl) {
      setRepoConfigs((prev) => ({
        ...prev,
        [panel.id]: { url: repoUrl, branch: 'main', filePath: panel.targetFileHint },
      }));
    }
    setSelectedId(panel.id);
    setViewMode('stage');
  };

  const handleDeleteCustomPanel = (appId: string) => {
    setCustomPanels((prev) => prev.filter((p) => p.id !== appId));
    handleResetOverride(appId);
    handleSaveCustomCode(appId, null);
    setSelectedId(LOGIN_APPS[0].id);
    setViewMode('gallery');
  };

  const handleCopyDirectLink = async (appId: string, view: 'fullscreen' | 'stage' = 'fullscreen') => {
    const url = getDirectPanelUrl(appId, view);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedDirectId(appId);
    window.setTimeout(() => setCopiedDirectId(null), 1600);
  };

  const selectedApp = useMemo(
    () => allApps.find((a) => a.id === selectedId) ?? allApps[0],
    [allApps, selectedId],
  );

  const selectedIndex = useMemo(
    () => allApps.findIndex((a) => a.id === selectedApp.id),
    [allApps, selectedApp.id],
  );

  const replaceCodeApp = useMemo(
    () => allApps.find((a) => a.id === replaceCodeAppId) ?? null,
    [allApps, replaceCodeAppId],
  );

  const aiEditApp = useMemo(
    () => allApps.find((a) => a.id === aiEditAppId) ?? null,
    [allApps, aiEditAppId],
  );

  const selectedRepoConfig = getRepoConfig(selectedApp);
  const selectedRepoUrl = sanitizeExternalUrl(selectedRepoConfig.url);
  const selectedEditUrl = buildGitHubEditUrl(selectedRepoConfig);

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allApps.filter((app) => {
      const catMatch = category === 'all' || app.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.shortName.toLowerCase().includes(q) ||
        app.tagline.pl.toLowerCase().includes(q) ||
        app.tagline.en.toLowerCase().includes(q) ||
        app.repoSlug.toLowerCase().includes(q)
      );
    });
  }, [allApps, category, search]);

  const openAppStage = (id: string, mode: ViewMode = 'stage') => {
    setSelectedId(id);
    setViewMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const stepApp = (delta: number) => {
    const nextIdx = (selectedIndex + delta + allApps.length) % allApps.length;
    setSelectedId(allApps[nextIdx].id);
  };

  // Fullscreen pure start page view
  if (viewMode === 'fullscreen') {
    const isLight = selectedApp.theme === 'light';
    return (
      <div
        className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-x-hidden px-4 py-8"
        style={{ backgroundColor: selectedApp.canvasBg }}
      >
        <img
          src={resolveAssetUrl(selectedApp.image)}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="pointer-events-none fixed inset-0 h-full w-full scale-110 object-cover blur-[28px]"
          style={{ opacity: isLight ? 0.5 : 0.42 }}
        />

        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-white/15 bg-black/80 p-1.5 text-white shadow-2xl backdrop-blur-xl">
          <button
            type="button"
            onClick={() => stepApp(-1)}
            aria-label={lang === 'pl' ? 'Poprzednia aplikacja' : 'Previous app'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/12 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="px-2 text-xs font-semibold whitespace-nowrap">
            {String(selectedApp.order).padStart(2, '0')} / {allApps.length} ·{' '}
            {selectedApp.shortName}
          </span>
          <button
            type="button"
            onClick={() => stepApp(1)}
            aria-label={lang === 'pl' ? 'Następna aplikacja' : 'Next app'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/12 hover:text-white"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="mx-1 h-4 w-px bg-white/15" />
          <button
            type="button"
            onClick={() => setAiEditAppId(selectedApp.id)}
            className="flex h-8 items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/30 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>AI</span>
          </button>
          <button
            type="button"
            onClick={() => setReplaceCodeAppId(selectedApp.id)}
            className="flex h-8 items-center gap-1 rounded-lg bg-sky-500/20 px-2.5 text-xs font-medium text-sky-200 transition-colors hover:bg-sky-500/30 whitespace-nowrap shrink-0"
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'pl' ? 'Kod' : 'Code'}</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('stage')}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-white/12 px-2.5 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'pl' ? 'Zamknij' : 'Exit'}</span>
          </button>
        </div>

        <div className="relative z-10 w-full max-w-[440px] pb-16">
          <LoginPanel app={selectedApp} lang={lang} onLangChange={setLang} variant="stage" />
        </div>

        {replaceCodeApp && (
          <ReplaceCodeModal
            app={replaceCodeApp}
            lang={lang}
            repoConfig={getRepoConfig(replaceCodeApp)}
            savedCustomCode={codeOverrides[replaceCodeApp.id]}
            githubAuth={githubAuth}
            githubRepos={githubRepos}
            reposLoading={reposLoading}
            onRefreshGithubAuth={() => void refreshGithubAuth()}
            onLogoutGithub={handleLogoutGithub}
            onRefreshRepos={fetchGithubRepos}
            onSaveRepoConfig={(cfg) => handleSaveRepoConfig(replaceCodeApp.id, cfg)}
            onSaveCustomCode={(code) => handleSaveCustomCode(replaceCodeApp.id, code)}
            onClose={() => setReplaceCodeAppId(null)}
          />
        )}
        {aiEditApp && (
          <AiEditModal
            app={aiEditApp}
            lang={lang}
            hasOverride={Boolean(overrides[aiEditApp.id])}
            aiStatus={aiStatus}
            onApplyPatch={(patch) => handleApplyAiPatch(aiEditApp.id, patch)}
            onResetOverride={() => handleResetOverride(aiEditApp.id)}
            onClose={() => setAiEditAppId(null)}
          />
        )}
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090d11] text-slate-100">
      {/* Clean 3-zone top bar */}
      <header className="sticky top-0 z-30 border-b border-white/8 bg-[#090d11]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-8">
          <button
            type="button"
            onClick={() => setViewMode('gallery')}
            className="font-[var(--font-display)] text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            MTC Login Hub
          </button>

          <nav className="hidden items-center gap-6 md:flex">
            {CATEGORIES.slice(0, 4).map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategory(cat.id);
                  setViewMode('gallery');
                }}
                className={`text-sm transition-colors whitespace-nowrap shrink-0 ${
                  viewMode === 'gallery' && category === cat.id
                    ? 'font-semibold text-white underline underline-offset-8 decoration-sky-400'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {cat.id === 'all'
                  ? lang === 'pl'
                    ? `Wszystkie (${allApps.length})`
                    : `All (${allApps.length})`
                  : cat.label[lang]}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() =>
                viewMode === 'gallery' ? setShowCreateModal(true) : setViewMode('gallery')
              }
              className="flex h-10 items-center gap-2 rounded-lg bg-slate-100 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-white whitespace-nowrap shrink-0"
            >
              {viewMode === 'gallery' ? (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'pl' ? 'Nowy panel' : 'New panel'}</span>
                </>
              ) : (
                <>
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'pl' ? 'Wszystkie panele' : 'All panels'}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Gallery View */}
      {viewMode === 'gallery' && (
        <main className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8">
          <div className="flex flex-col justify-between gap-6 border-b border-white/8 pb-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h1 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {lang === 'pl'
                  ? `Nowe panele logowania (${allApps.length})`
                  : `New login panels (${allApps.length})`}
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-400 sm:text-base">
                {lang === 'pl'
                  ? 'Zaloguj się przez GitHub, wybierz repozytorium z listy i podmień kod jednym kliknięciem — albo edytuj dowolny panel z pomocą Gemini lub ChatGPT.'
                  : 'Sign in with GitHub to auto-list repositories and replace code directly, or refine any panel using Gemini or ChatGPT.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <GitHubAuthButton
                auth={githubAuth}
                lang={lang}
                onAuthChange={() => void refreshGithubAuth()}
                onLogout={handleLogoutGithub}
              />
              <button
                type="button"
                onClick={() => setShowGithubModal(true)}
                className="flex h-10 items-center gap-2 rounded-lg border border-sky-400/30 bg-sky-500/12 px-3.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/20 whitespace-nowrap shrink-0"
              >
                <Github className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'pl' ? 'Linki GitHub' : 'GitHub links'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowChatGptModal(true)}
                className="flex h-10 items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/12 px-3.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/20 whitespace-nowrap shrink-0"
              >
                <MessageSquareCode className="h-4 w-4" aria-hidden="true" />
                <span>ChatGPT</span>
              </button>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={lang === 'pl' ? 'Szukaj aplikacji...' : 'Search apps...'}
                  className="h-10 w-48 rounded-lg border border-white/12 bg-[#111820] pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setLang(lang === 'pl' ? 'en' : 'pl')}
                className="h-10 rounded-lg border border-white/12 bg-[#111820] px-3.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
              >
                {lang === 'pl' ? 'PL / EN' : 'EN / PL'}
              </button>
            </div>
          </div>

          {/* Filter row */}
          <div className="mt-6 flex flex-wrap items-center gap-1.5 rounded-xl bg-[#10161d] p-1 w-fit max-w-full">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat.id
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {cat.id === 'all'
                  ? lang === 'pl'
                    ? `Wszystkie (${allApps.length})`
                    : `All (${allApps.length})`
                  : cat.label[lang]}
              </button>
            ))}
          </div>

          {/* Grid of all panels + "Nowy panel" tile at end */}
          {filteredApps.length === 0 ? (
            <div className="mt-16 rounded-2xl border border-white/8 bg-[#0e141b] p-10 text-center">
              <p className="text-sm text-slate-300">
                {lang === 'pl'
                  ? 'Brak aplikacji pasujących do wyszukiwania.'
                  : 'No applications match your filter.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('all');
                  setSearch('');
                }}
                className="mt-4 h-9 rounded-lg bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/15"
              >
                {lang === 'pl' ? 'Wyczyść filtry' : 'Reset filters'}
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {filteredApps.map((app) => {
                const isEdited = Boolean(overrides[app.id]);
                const hasCustomCode = Boolean(codeOverrides[app.id]);
                const cfg = getRepoConfig(app);
                const appEditUrl = buildGitHubEditUrl(cfg);
                const showLiveMiniCard = Boolean(app.isCustom || isEdited);

                return (
                  <article key={app.id} className="group flex flex-col">
                    {/* Clickable 9:16 preview */}
                    <button
                      type="button"
                      onClick={() => openAppStage(app.id, 'stage')}
                      className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-sky-400"
                      style={{
                        backgroundColor: app.canvasBg,
                        boxShadow: '0 20px 45px -20px rgba(0,0,0,0.85)',
                      }}
                    >
                      {showLiveMiniCard ? (
                        <div className="relative flex h-full w-full flex-col justify-between p-4">
                          <img
                            src={resolveAssetUrl(app.image)}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover blur-[8px]"
                            style={{ opacity: app.theme === 'light' ? 0.5 : 0.45 }}
                          />
                          <div className="relative z-10 flex flex-1 flex-col items-center justify-center text-center">
                            <div
                              className="mb-2.5 flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-bold shadow-lg"
                              style={{ backgroundColor: app.accentColor, color: app.accentText }}
                            >
                              {app.name.trim().slice(0, 2).toUpperCase()}
                            </div>
                            <div
                              className={`font-[var(--font-display)] text-base font-bold ${
                                app.theme === 'light' ? 'text-slate-900' : 'text-white'
                              }`}
                            >
                              {app.name}
                            </div>
                            <div
                              className={`mt-1 text-[10px] tracking-wider ${
                                app.theme === 'light' ? 'text-slate-700' : 'text-slate-300'
                              }`}
                            >
                              {app.tagline[lang]}
                            </div>
                          </div>
                          <div
                            className="relative z-10 rounded-xl p-3 backdrop-blur-md"
                            style={{
                              backgroundColor: app.cardBg,
                              border: `1px solid ${app.cardBorder}`,
                            }}
                          >
                            <div
                              className={`text-xs font-bold ${
                                app.theme === 'light' ? 'text-slate-900' : 'text-white'
                              }`}
                            >
                              {app.heading[lang]}
                            </div>
                            <div
                              className="mt-2 h-7 w-full rounded-lg flex items-center justify-center text-[10px] font-bold"
                              style={{ backgroundColor: app.accentColor, color: app.accentText }}
                            >
                              {app.ctaLabel[lang]}
                            </div>
                          </div>
                        </div>
                      ) : (
                        <img
                          src={resolveAssetUrl(app.image)}
                          alt={`${app.name} — ${app.tagline[lang]}`}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      )}

                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                      <span className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-lg bg-black/75 px-3 py-2 text-center text-xs font-semibold text-white opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100">
                        {lang === 'pl' ? 'Uruchom panel na żywo' : 'Launch live panel'}
                      </span>
                    </button>

                    {/* Clean metadata */}
                    <div className="mt-3 flex flex-col flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                        <span>{String(app.order).padStart(2, '0')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{app.categoryLabel[lang]}</span>
                        {(isEdited || hasCustomCode || app.isCustom) && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-sky-400">
                              {app.isCustom
                                ? lang === 'pl'
                                  ? 'Nowy'
                                  : 'Custom'
                                : hasCustomCode
                                  ? lang === 'pl'
                                    ? 'Kod'
                                    : 'Code'
                                  : 'AI'}
                            </span>
                          </>
                        )}
                      </div>

                      <h2 className="mt-1 font-[var(--font-display)] text-base font-bold text-white truncate">
                        {app.name}
                      </h2>

                      {/* Required "Podmień kod" tile + "Edycja AI" + quick actions */}
                      <div className="mt-3 flex flex-col gap-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setReplaceCodeAppId(app.id)}
                            className="flex h-9 items-center justify-center gap-1 rounded-lg border border-sky-400/25 bg-sky-500/12 px-2 text-xs font-semibold text-sky-200 transition-colors hover:bg-sky-500/22 whitespace-nowrap"
                          >
                            <Code2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{lang === 'pl' ? 'Podmień kod' : 'Replace code'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setAiEditAppId(app.id)}
                            className="flex h-9 items-center justify-center gap-1 rounded-lg border border-amber-400/25 bg-amber-500/10 px-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 whitespace-nowrap"
                          >
                            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span>{lang === 'pl' ? 'Edycja AI' : 'AI Edit'}</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openAppStage(app.id, 'stage')}
                            className="h-8 flex-1 rounded-lg bg-white/7 px-3 text-[11px] font-semibold text-slate-200 transition-colors hover:bg-white/14 whitespace-nowrap"
                          >
                            {lang === 'pl' ? 'Podgląd' : 'Preview'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleCopyDirectLink(app.id, 'fullscreen')}
                            title={lang === 'pl' ? 'Kopiuj bezpośredni link' : 'Copy direct link'}
                            aria-label={`${lang === 'pl' ? 'Link do' : 'Link to'} ${app.name}`}
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#111820] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
                          >
                            {copiedDirectId === app.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                            ) : (
                              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                            )}
                          </button>
                          {appEditUrl && (
                            <a
                              href={appEditUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title={lang === 'pl' ? 'Edytuj plik w GitHub' : 'Edit file in GitHub'}
                              aria-label={`${app.name} GitHub`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#111820] text-sky-400 transition-colors hover:border-sky-400/40"
                            >
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}

              {/* Add New Panel Card */}
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="flex aspect-[9/16] min-h-[280px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/18 bg-[#0d131a] p-6 text-center transition-colors hover:border-sky-400/50 hover:bg-[#101822]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/8 text-sky-300">
                  <Plus className="h-6 w-6" aria-hidden="true" />
                </div>
                <div>
                  <p className="font-[var(--font-display)] text-sm font-bold text-white">
                    {lang === 'pl' ? 'Utwórz nowy panel' : 'Create new panel'}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    {lang === 'pl'
                      ? 'Ręcznie lub wygeneruj z opisu AI'
                      : 'Manually or generate with AI'}
                  </p>
                </div>
              </button>
            </div>
          )}

          <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-white/8 pt-6 text-xs text-slate-500">
            <span>
              {lang === 'pl'
                ? `${allApps.length} paneli logowania · Ścieżki względne zgodne z GitHub Pages`
                : `${allApps.length} login panels · GitHub Pages relative asset paths`}
            </span>
            <button
              type="button"
              onClick={() => setShowGithubModal(true)}
              className="text-sky-400 hover:underline"
            >
              {lang === 'pl'
                ? 'Zarządzaj linkami do repozytoriów GitHub'
                : 'Manage GitHub repository links'}
            </button>
          </footer>
        </main>
      )}

      {/* Stage / Side-by-Side Comparison View */}
      {(viewMode === 'stage' || viewMode === 'compare') && (
        <main className="mx-auto max-w-[1440px] px-5 py-6 sm:px-8">
          {/* App Selector Strip */}
          <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-2">
            {allApps.map((app) => {
              const active = app.id === selectedApp.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedId(app.id)}
                  className={`flex h-10 items-center gap-2 rounded-lg px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-slate-100 text-slate-950 font-semibold'
                      : 'bg-[#121922] text-slate-300 hover:bg-[#1a2430] hover:text-white'
                  }`}
                >
                  <span className="tabular-nums opacity-65">
                    {String(app.order).padStart(2, '0')}
                  </span>
                  <span>{app.shortName}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="flex h-10 items-center gap-1.5 rounded-lg border border-dashed border-white/25 px-3 text-xs font-medium text-sky-300 transition-colors hover:border-sky-400 hover:bg-sky-500/10 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'pl' ? 'Nowy panel' : 'New panel'}</span>
            </button>
          </div>

          <div
            className={`grid items-start gap-8 ${
              viewMode === 'compare'
                ? 'grid-cols-1 lg:grid-cols-2'
                : 'grid-cols-1 lg:grid-cols-[minmax(0,390px)_minmax(0,1fr)]'
            }`}
          >
            {viewMode === 'stage' && (
              <aside className="flex flex-col gap-5 lg:sticky lg:top-24">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                    <span>
                      {String(selectedApp.order).padStart(2, '0')} / {allApps.length}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedApp.categoryLabel[lang]}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedApp.theme === 'light'
                        ? lang === 'pl'
                          ? 'Jasny'
                          : 'Light'
                        : lang === 'pl'
                          ? 'Ciemny'
                          : 'Dark'}
                    </span>
                  </div>
                  <h1 className="mt-2 font-[var(--font-display)] text-3xl font-bold tracking-tight text-white">
                    {selectedApp.name}
                  </h1>
                  <p className="mt-1 text-xs font-medium tracking-wider text-slate-400">
                    {selectedApp.tagline[lang]}
                  </p>
                  <p className="mt-3 text-sm leading-relaxed text-slate-300">
                    {selectedApp.description[lang]}
                  </p>
                </div>

                {/* Primary Tile Actions: Podmień kod + Edycja AI + ChatGPT */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setReplaceCodeAppId(selectedApp.id)}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl bg-sky-500 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400"
                  >
                    <Code2 className="h-4 w-4" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Podmień kod' : 'Replace code'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiEditAppId(selectedApp.id)}
                    className="flex h-12 items-center justify-center gap-2 rounded-xl border border-amber-400/35 bg-amber-500/14 text-sm font-semibold text-amber-200 transition-colors hover:bg-amber-500/24"
                  >
                    <Sparkles className="h-4 w-4" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Edycja AI' : 'AI Edit'}</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowChatGptModal(true)}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/18"
                >
                  <MessageSquareCode className="h-4 w-4" aria-hidden="true" />
                  <span>{lang === 'pl' ? 'Zapytaj ChatGPT o ten panel' : 'Ask ChatGPT about this panel'}</span>
                </button>

                {/* Spec hairline list */}
                <dl className="divide-y divide-white/8 border-y border-white/8 text-xs">
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-400">
                      {lang === 'pl' ? 'Docelowy plik' : 'Target file'}
                    </dt>
                    <dd className="font-[var(--font-mono)] text-slate-200">
                      {selectedRepoConfig.filePath || selectedApp.targetFileHint}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-400">
                      {lang === 'pl' ? 'Bezpośredni link' : 'Direct hash'}
                    </dt>
                    <dd className="font-[var(--font-mono)] text-sky-300">
                      #/{selectedApp.id}/fullscreen
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-2.5">
                    <dt className="text-slate-400">
                      {lang === 'pl' ? 'Grafika JPG' : 'JPG asset'}
                    </dt>
                    <dd className="truncate max-w-[200px] font-[var(--font-mono)] text-slate-200">
                      {selectedApp.image.startsWith('data:image/')
                        ? lang === 'pl'
                          ? 'Wgrany plik'
                          : 'Uploaded file'
                        : `.${selectedApp.image}`}
                    </dd>
                  </div>
                </dl>

                {/* GitHub repo URL connector */}
                <div className="flex flex-col gap-2">
                  <label
                    htmlFor="stage-repo-url"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
                  >
                    <Github className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span>
                      {lang === 'pl'
                        ? 'Repozytorium GitHub tej aplikacji'
                        : 'GitHub repository for this app'}
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="stage-repo-url"
                      type="url"
                      value={selectedRepoConfig.url}
                      onChange={(e) =>
                        handleSaveRepoConfig(selectedApp.id, {
                          ...selectedRepoConfig,
                          url: e.target.value,
                        })
                      }
                      placeholder="https://github.com/uzytkownik/repo"
                      className="h-10 flex-1 rounded-xl border border-white/12 bg-[#111820] px-3 text-xs text-white placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                    />
                    {(selectedEditUrl || selectedRepoUrl) && (
                      <a
                        href={selectedEditUrl ?? selectedRepoUrl ?? '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={
                          selectedEditUrl
                            ? lang === 'pl'
                              ? 'Otwórz plik w edytorze GitHub'
                              : 'Open file in GitHub editor'
                            : lang === 'pl'
                              ? 'Otwórz repozytorium'
                              : 'Open repository'
                        }
                        aria-label={lang === 'pl' ? 'Otwórz w GitHub' : 'Open in GitHub'}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-500/12 text-sky-300 transition-colors hover:bg-sky-500/22"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Secondary Actions */}
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => handleCopyDirectLink(selectedApp.id, 'fullscreen')}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/14 bg-white/6 text-xs font-semibold text-white transition-colors hover:bg-white/12"
                  >
                    {copiedDirectId === selectedApp.id ? (
                      <>
                        <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                        <span>
                          {lang === 'pl'
                            ? 'Skopiowano bezpośredni link'
                            : 'Direct link copied'}
                        </span>
                      </>
                    ) : (
                      <>
                        <Link2 className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {lang === 'pl'
                            ? 'Kopiuj bezpośredni link (z GitHuba)'
                            : 'Copy direct link (for GitHub)'}
                        </span>
                      </>
                    )}
                  </button>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setViewMode('compare')}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#111820] text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
                    >
                      <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'pl' ? 'Porównaj' : 'Compare'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('fullscreen')}
                      className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-[#111820] text-xs font-semibold text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
                    >
                      <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'pl' ? 'Pełny ekran' : 'Fullscreen'}</span>
                    </button>
                  </div>

                  {selectedApp.isCustom && (
                    <button
                      type="button"
                      onClick={() => handleDeleteCustomPanel(selectedApp.id)}
                      className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-red-400/25 bg-red-500/10 text-xs font-medium text-red-300 transition-colors hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'pl' ? 'Usuń własny panel' : 'Delete custom panel'}</span>
                    </button>
                  )}
                </div>

                {/* Prev / Next */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => stepApp(-1)}
                    className="flex h-10 items-center gap-1.5 rounded-lg bg-white/6 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/12 whitespace-nowrap"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    <span>{lang === 'pl' ? 'Poprzednia' : 'Previous'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stepApp(1)}
                    className="flex h-10 items-center gap-1.5 rounded-lg bg-white/6 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/12 whitespace-nowrap"
                  >
                    <span>{lang === 'pl' ? 'Następna' : 'Next'}</span>
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </aside>
            )}

            {viewMode === 'stage' ? (
              <section
                className="relative flex min-h-[820px] items-center justify-center overflow-hidden rounded-3xl border border-white/8 p-5 sm:p-8"
                style={{ backgroundColor: selectedApp.canvasBg }}
              >
                <img
                  src={resolveAssetUrl(selectedApp.image)}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover blur-[26px]"
                  style={{ opacity: selectedApp.theme === 'light' ? 0.42 : 0.36 }}
                />
                <div className="relative z-10 flex w-full justify-center">
                  <LoginPanel
                    app={selectedApp}
                    lang={lang}
                    onLangChange={setLang}
                    variant="stage"
                  />
                </div>
              </section>
            ) : (
              <>
                <div className="flex flex-col items-center gap-3">
                  <div className="flex w-full max-w-[440px] items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold text-white">
                      {lang === 'pl' ? 'Oryginalny projekt' : 'Reference mockup'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewMode('stage')}
                      className="text-sky-400 hover:underline"
                    >
                      {lang === 'pl' ? 'Wróć do widoku pojedynczego' : 'Back to single view'}
                    </button>
                  </div>
                  <div className="w-full max-w-[440px] overflow-hidden rounded-[28px] border border-white/10 shadow-2xl">
                    <img
                      src={resolveAssetUrl(selectedApp.image)}
                      alt={`${selectedApp.name} — ${lang === 'pl' ? 'projekt referencyjny' : 'reference mockup'}`}
                      referrerPolicy="no-referrer"
                      className="block h-auto w-full"
                    />
                  </div>
                </div>

                <div className="flex flex-col items-center gap-3">
                  <div className="flex w-full max-w-[440px] items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold text-white">
                      {lang === 'pl' ? 'Nowy panel interaktywny' : 'Live interactive panel'}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setAiEditAppId(selectedApp.id)}
                        className="text-amber-300 hover:underline"
                      >
                        {lang === 'pl' ? 'Edycja AI' : 'AI Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setReplaceCodeAppId(selectedApp.id)}
                        className="text-sky-400 hover:underline"
                      >
                        {lang === 'pl' ? 'Podmień kod' : 'Replace code'}
                      </button>
                    </div>
                  </div>
                  <LoginPanel
                    app={selectedApp}
                    lang={lang}
                    onLangChange={setLang}
                    variant="stage"
                  />
                </div>
              </>
            )}
          </div>
        </main>
      )}

      {/* Modals */}
      {replaceCodeApp && (
        <ReplaceCodeModal
          app={replaceCodeApp}
          lang={lang}
          repoConfig={getRepoConfig(replaceCodeApp)}
          savedCustomCode={codeOverrides[replaceCodeApp.id]}
          githubAuth={githubAuth}
          githubRepos={githubRepos}
          reposLoading={reposLoading}
          onRefreshGithubAuth={() => void refreshGithubAuth()}
          onLogoutGithub={handleLogoutGithub}
          onRefreshRepos={fetchGithubRepos}
          onSaveRepoConfig={(cfg) => handleSaveRepoConfig(replaceCodeApp.id, cfg)}
          onSaveCustomCode={(code) => handleSaveCustomCode(replaceCodeApp.id, code)}
          onClose={() => setReplaceCodeAppId(null)}
        />
      )}

      {aiEditApp && (
        <AiEditModal
          app={aiEditApp}
          lang={lang}
          hasOverride={Boolean(overrides[aiEditApp.id])}
          aiStatus={aiStatus}
          onApplyPatch={(patch) => handleApplyAiPatch(aiEditApp.id, patch)}
          onResetOverride={() => handleResetOverride(aiEditApp.id)}
          onClose={() => setAiEditAppId(null)}
        />
      )}

      {showCreateModal && (
        <CreatePanelModal
          lang={lang}
          nextOrder={allApps.length + 1}
          existingIds={allApps.map((a) => a.id)}
          aiStatus={aiStatus}
          onCreate={handleCreatePanel}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {showGithubModal && (
        <GitHubLinksModal
          apps={allApps}
          lang={lang}
          repoConfigs={repoConfigs}
          githubAuth={githubAuth}
          githubRepos={githubRepos}
          onRefreshGithubAuth={() => void refreshGithubAuth()}
          onLogoutGithub={handleLogoutGithub}
          onSaveRepoConfig={handleSaveRepoConfig}
          onOpenPanel={(id) => openAppStage(id, 'fullscreen')}
          onOpenReplaceCode={(app) => setReplaceCodeAppId(app.id)}
          onOpenAiEdit={(app) => setAiEditAppId(app.id)}
          onClose={() => setShowGithubModal(false)}
        />
      )}

      {showChatGptModal && (
        <ChatGptModal
          apps={allApps}
          initialAppId={selectedApp.id}
          lang={lang}
          repoConfigs={repoConfigs}
          aiStatus={aiStatus}
          onClose={() => setShowChatGptModal(false)}
        />
      )}
    </div>
  );
}
