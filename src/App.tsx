import React, { useEffect, useMemo, useState } from 'react';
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
  Minimize2,
  Search,
  Smartphone,
} from 'lucide-react';
import { AppCategory, CATEGORIES, LOGIN_APPS, Lang, LoginAppConfig } from './data/apps';
import { LoginPanel } from './components/LoginPanel';
import { CodeExportModal } from './components/CodeExportModal';
import {
  GitHubLinksModal,
  getDirectPanelUrl,
  sanitizeExternalUrl,
} from './components/GitHubLinksModal';
import { resolveAssetUrl } from './utils/assetUrl';

type ViewMode = 'gallery' | 'stage' | 'compare' | 'fullscreen';

const REPO_STORAGE_KEY = 'mtc_login_github_urls_v1';

function parseRouteFromLocation(): { appId: string; view: ViewMode } | null {
  if (typeof window === 'undefined') return null;

  const params = new URLSearchParams(window.location.search);
  const queryApp = params.get('app')?.trim().toLowerCase();
  const queryView = params.get('view')?.trim().toLowerCase();

  if (queryApp) {
    const match = LOGIN_APPS.find((a) => a.id === queryApp || a.repoSlug === queryApp);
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
  const match = LOGIN_APPS.find((a) => a.id === hashApp || a.repoSlug === hashApp);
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
  const initialRoute = useMemo(() => parseRouteFromLocation(), []);
  const [lang, setLang] = useState<Lang>('pl');
  const [category, setCategory] = useState<AppCategory>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(initialRoute?.appId ?? LOGIN_APPS[0].id);
  const [viewMode, setViewMode] = useState<ViewMode>(initialRoute?.view ?? 'gallery');
  const [exportApp, setExportApp] = useState<LoginAppConfig | null>(null);
  const [showGithubModal, setShowGithubModal] = useState(false);
  const [copiedDirectId, setCopiedDirectId] = useState<string | null>(null);
  const [repoUrls, setRepoUrls] = useState<Record<string, string>>(() => {
    try {
      const saved = window.localStorage.getItem(REPO_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, string>) : {};
    } catch {
      return {};
    }
  });

  // Sync URL hash so every panel has a permanent, GitHub-safe direct link
  useEffect(() => {
    writeHashRoute(selectedId, viewMode);
  }, [selectedId, viewMode]);

  // Listen to browser hash navigation (when clicking links or using Back/Forward)
  useEffect(() => {
    const onHashChange = () => {
      const route = parseRouteFromLocation();
      if (route) {
        setSelectedId(route.appId);
        setViewMode(route.view);
      } else {
        setViewMode('gallery');
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleSaveRepoUrl = (appId: string, url: string) => {
    setRepoUrls((prev) => {
      const next = { ...prev, [appId]: url };
      try {
        window.localStorage.setItem(REPO_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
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
    () => LOGIN_APPS.find((a) => a.id === selectedId) ?? LOGIN_APPS[0],
    [selectedId],
  );

  const selectedIndex = useMemo(
    () => LOGIN_APPS.findIndex((a) => a.id === selectedApp.id),
    [selectedApp.id],
  );

  const selectedRepoUrl = sanitizeExternalUrl(repoUrls[selectedApp.id] ?? '');

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LOGIN_APPS.filter((app) => {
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
  }, [category, search]);

  const openAppStage = (id: string, mode: ViewMode = 'stage') => {
    setSelectedId(id);
    setViewMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const stepApp = (delta: number) => {
    const nextIdx = (selectedIndex + delta + LOGIN_APPS.length) % LOGIN_APPS.length;
    setSelectedId(LOGIN_APPS[nextIdx].id);
  };

  // Fullscreen pure start page view (exact standalone preview for the selected app)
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

        {/* Minimal floating exit control */}
        <div className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-white/15 bg-black/75 p-1.5 text-white shadow-2xl backdrop-blur-xl">
          <button
            type="button"
            onClick={() => stepApp(-1)}
            aria-label={lang === 'pl' ? 'Poprzednia aplikacja' : 'Previous app'}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/12 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <span className="px-2 text-xs font-semibold whitespace-nowrap">
            {String(selectedApp.order).padStart(2, '0')} / {LOGIN_APPS.length} ·{' '}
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
            onClick={() => handleCopyDirectLink(selectedApp.id, 'fullscreen')}
            className="flex h-8 items-center gap-1 rounded-lg bg-white/10 px-2.5 text-xs font-medium text-white transition-colors hover:bg-white/20 whitespace-nowrap shrink-0"
          >
            {copiedDirectId === selectedApp.id ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{lang === 'pl' ? 'Link' : 'Link'}</span>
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

        <div className="relative z-10 w-full max-w-[440px] pb-14">
          <LoginPanel app={selectedApp} lang={lang} onLangChange={setLang} variant="stage" />
        </div>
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
                {cat.label[lang]}
              </button>
            ))}
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => setViewMode(viewMode === 'gallery' ? 'stage' : 'gallery')}
              className="flex h-10 items-center gap-2 rounded-lg bg-slate-100 px-4 text-xs font-semibold text-slate-950 transition-colors hover:bg-white whitespace-nowrap shrink-0"
            >
              {viewMode === 'gallery' ? (
                <>
                  <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'pl' ? 'Otwórz podgląd' : 'Open preview'}</span>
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

      {/* Gallery View: All 10 redesigned start pages / login panels */}
      {viewMode === 'gallery' && (
        <main className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8">
          {/* Intro section */}
          <div className="flex flex-col justify-between gap-6 border-b border-white/8 pb-8 lg:flex-row lg:items-end">
            <div className="max-w-2xl">
              <h1 className="font-[var(--font-display)] text-3xl font-bold tracking-tight text-white sm:text-4xl">
                {lang === 'pl'
                  ? 'Nowe panele logowania dla 10 aplikacji'
                  : 'New login panels for all 10 apps'}
              </h1>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-400 sm:text-base">
                {lang === 'pl'
                  ? 'Ścieżki JPG i routing hash są dostosowane pod GitHub Pages (base: "./") bez zmian układu folderów. Połącz adresy repozytoriów GitHub, aby mieć bezpośrednie linki do każdego panelu.'
                  : 'JPG paths and hash routes are configured for GitHub Pages (base: "./") with zero folder changes. Link your GitHub repos for one-click access to each panel.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowGithubModal(true)}
                className="flex h-10 items-center gap-2 rounded-lg border border-sky-400/30 bg-sky-500/12 px-3.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/20 whitespace-nowrap shrink-0"
              >
                <Github className="h-4 w-4" aria-hidden="true" />
                <span>{lang === 'pl' ? 'Linki GitHub' : 'GitHub links'}</span>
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
                  className="h-10 w-52 rounded-lg border border-white/12 bg-[#111820] pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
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

          {/* Filter row for mobile & complete 5-category access */}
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
                {cat.label[lang]}
              </button>
            ))}
          </div>

          {/* 10-App Gallery Grid */}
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
                const appRepoUrl = sanitizeExternalUrl(repoUrls[app.id] ?? '');
                return (
                  <article key={app.id} className="group flex flex-col">
                    {/* Clickable 9:16 crisp artwork preview */}
                    <button
                      type="button"
                      onClick={() => openAppStage(app.id, 'stage')}
                      className="relative aspect-[9/16] w-full overflow-hidden rounded-2xl bg-[#101720] text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:ring-2 focus-visible:ring-sky-400"
                      style={{
                        boxShadow: '0 20px 45px -20px rgba(0,0,0,0.85)',
                      }}
                    >
                      <img
                        src={resolveAssetUrl(app.image)}
                        alt={`${app.name} — ${app.tagline[lang]}`}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                      <span className="pointer-events-none absolute bottom-3 left-3 right-3 rounded-lg bg-black/75 px-3 py-2 text-center text-xs font-semibold text-white opacity-0 backdrop-blur-md transition-opacity duration-200 group-hover:opacity-100">
                        {lang === 'pl' ? 'Uruchom panel na żywo' : 'Launch live panel'}
                      </span>
                    </button>

                    {/* Clean unboxed metadata (zero pill clutter) */}
                    <div className="mt-3 flex flex-col flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-400 tabular-nums">
                        <span>{String(app.order).padStart(2, '0')}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{app.categoryLabel[lang]}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {app.theme === 'light'
                            ? lang === 'pl'
                              ? 'Jasny'
                              : 'Light'
                            : lang === 'pl'
                              ? 'Ciemny'
                              : 'Dark'}
                        </span>
                      </div>

                      <h2 className="mt-1 font-[var(--font-display)] text-base font-bold text-white truncate">
                        {app.name}
                      </h2>

                      <div className="mt-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openAppStage(app.id, 'stage')}
                          className="h-9 flex-1 rounded-lg bg-white/8 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/15 whitespace-nowrap"
                        >
                          {lang === 'pl' ? 'Podgląd' : 'Preview'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyDirectLink(app.id, 'fullscreen')}
                          title={
                            lang === 'pl'
                              ? 'Kopiuj bezpośredni link do panelu'
                              : 'Copy direct link to panel'
                          }
                          aria-label={`${lang === 'pl' ? 'Link do' : 'Direct link to'} ${app.name}`}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#111820] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
                        >
                          {copiedDirectId === app.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                        {appRepoUrl ? (
                          <a
                            href={appRepoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={lang === 'pl' ? 'Otwórz repozytorium GitHub' : 'Open GitHub repo'}
                            aria-label={`${app.name} GitHub`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#111820] text-sky-400 transition-colors hover:border-sky-400/40 hover:text-sky-300"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setExportApp(app)}
                            title={lang === 'pl' ? 'Pobierz gotowy kod' : 'Get standalone code'}
                            aria-label={`${lang === 'pl' ? 'Kod dla' : 'Code for'} ${app.name}`}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#111820] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
                          >
                            <Code2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Simple footer */}
          <footer className="mt-16 flex flex-wrap items-center justify-between gap-4 border-t border-white/8 pt-6 text-xs text-slate-500">
            <span>
              {lang === 'pl'
                ? '10 nowych stron startowych i paneli logowania · Ścieżki względne zgodne z GitHub Pages'
                : '10 redesigned start pages & login panels · GitHub Pages relative asset paths'}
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

      {/* Interactive Stage / Side-by-Side Comparison View */}
      {(viewMode === 'stage' || viewMode === 'compare') && (
        <main className="mx-auto max-w-[1440px] px-5 py-6 sm:px-8">
          {/* App Selector Strip */}
          <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-2">
            {LOGIN_APPS.map((app) => {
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
          </div>

          {/* Stage Layout */}
          <div
            className={`grid items-start gap-8 ${
              viewMode === 'compare'
                ? 'grid-cols-1 lg:grid-cols-2'
                : 'grid-cols-1 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]'
            }`}
          >
            {/* Left Details Column (in stage mode) */}
            {viewMode === 'stage' && (
              <aside className="flex flex-col gap-6 lg:sticky lg:top-24">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
                    <span>
                      {String(selectedApp.order).padStart(2, '0')} / {LOGIN_APPS.length}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedApp.categoryLabel[lang]}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {selectedApp.theme === 'light'
                        ? lang === 'pl'
                          ? 'Jasny motyw'
                          : 'Light theme'
                        : lang === 'pl'
                          ? 'Ciemny motyw'
                          : 'Dark theme'}
                    </span>
                  </div>
                  <h1 className="mt-2 font-[var(--font-display)] text-3xl font-bold tracking-tight text-white">
                    {selectedApp.name}
                  </h1>
                  <p className="mt-1 text-xs font-medium tracking-wider text-slate-400">
                    {selectedApp.tagline[lang]}
                  </p>
                  <p className="mt-4 text-sm leading-relaxed text-slate-300">
                    {selectedApp.description[lang]}
                  </p>
                </div>

                {/* Spec hairline list */}
                <dl className="divide-y divide-white/8 border-y border-white/8 text-xs">
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-slate-400">
                      {lang === 'pl' ? 'Docelowy plik' : 'Target file'}
                    </dt>
                    <dd className="font-[var(--font-mono)] text-slate-200">
                      {selectedApp.targetFileHint}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-slate-400">
                      {lang === 'pl' ? 'Bezpośredni hash' : 'Direct hash'}
                    </dt>
                    <dd className="font-[var(--font-mono)] text-sky-300">
                      #/{selectedApp.id}/fullscreen
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-4 py-3">
                    <dt className="text-slate-400">
                      {lang === 'pl' ? 'Grafika JPG' : 'JPG asset'}
                    </dt>
                    <dd className="truncate font-[var(--font-mono)] text-slate-200">
                      .{selectedApp.image}
                    </dd>
                  </div>
                  {selectedApp.version && (
                    <div className="flex items-center justify-between gap-4 py-3">
                      <dt className="text-slate-400">
                        {lang === 'pl' ? 'Oznaczenie' : 'Label'}
                      </dt>
                      <dd className="font-[var(--font-mono)] text-slate-200 tabular-nums">
                        {selectedApp.version}
                      </dd>
                    </div>
                  )}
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
                      value={repoUrls[selectedApp.id] ?? ''}
                      onChange={(e) => handleSaveRepoUrl(selectedApp.id, e.target.value)}
                      placeholder="https://github.com/..."
                      className="h-10 flex-1 rounded-xl border border-white/12 bg-[#111820] px-3 text-xs text-white placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                    />
                    {selectedRepoUrl && (
                      <a
                        href={selectedRepoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={lang === 'pl' ? 'Otwórz repozytorium' : 'Open repository'}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/12 bg-[#111820] text-sky-400 transition-colors hover:border-sky-400/50 hover:text-sky-300"
                      >
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Primary Actions */}
                <div className="flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleCopyDirectLink(selectedApp.id, 'fullscreen')}
                    className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-sky-500 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400"
                  >
                    {copiedDirectId === selectedApp.id ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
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

                  <button
                    type="button"
                    onClick={() => setExportApp(selectedApp)}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/14 bg-white/6 text-xs font-semibold text-white transition-colors hover:bg-white/12"
                  >
                    <Code2 className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {lang === 'pl'
                        ? 'Kopiuj gotowy kod (.tsx / .json)'
                        : 'Copy standalone code (.tsx / .json)'}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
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
                </div>

                {/* Prev / Next navigation */}
                <div className="flex items-center justify-between gap-3 pt-2">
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

            {/* Right Interactive Preview Stage (or Compare Columns) */}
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
                    <button
                      type="button"
                      onClick={() => setExportApp(selectedApp)}
                      className="text-sky-400 hover:underline"
                    >
                      {lang === 'pl' ? 'Kopiuj kod' : 'Copy code'}
                    </button>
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

      {/* Standalone Code Export Modal */}
      {exportApp && (
        <CodeExportModal app={exportApp} lang={lang} onClose={() => setExportApp(null)} />
      )}

      {/* GitHub Direct Links & Repo Manager Modal */}
      {showGithubModal && (
        <GitHubLinksModal
          lang={lang}
          repoUrls={repoUrls}
          onSaveRepoUrl={handleSaveRepoUrl}
          onOpenPanel={(id) => openAppStage(id, 'fullscreen')}
          onClose={() => setShowGithubModal(false)}
        />
      )}
    </div>
  );
}
