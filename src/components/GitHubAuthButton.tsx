import React, { useEffect, useRef, useState } from 'react';
import { Github, Loader2, LogOut } from 'lucide-react';
import { Lang } from '../data/apps';
import { GitHubAuthState } from '../types/github';

interface GitHubAuthButtonProps {
  auth: GitHubAuthState;
  lang: Lang;
  onAuthChange: () => void;
  onLogout: () => Promise<void>;
  compact?: boolean;
}

function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export const GitHubAuthButton: React.FC<GitHubAuthButtonProps> = ({
  auth,
  lang,
  onAuthChange,
  onLogout,
  compact = false,
}) => {
  const [connecting, setConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(null);
        onAuthChange();
      } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        setError(
          typeof event.data.error === 'string'
            ? event.data.error
            : lang === 'pl'
              ? 'Błąd logowania GitHub.'
              : 'GitHub sign-in failed.',
        );
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [lang, onAuthChange]);

  const handleConnect = async () => {
    setError(null);
    setConnecting(true);
    try {
      const response = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await response.json().catch(() => ({}))) as {
        url?: string;
        error?: string;
      };
      if (!response.ok || !data.url) {
        throw new Error(
          data.error ||
            (lang === 'pl'
              ? 'Nie udało się pobrać adresu logowania GitHub.'
              : 'Failed to retrieve GitHub authorization URL.'),
        );
      }

      // Open the OAuth provider URL directly (never a container route)
      const popup = window.open(data.url, 'github_oauth_popup', 'width=640,height=740');
      if (!popup) {
        setConnecting(false);
        setError(
          lang === 'pl'
            ? 'Przeglądarka zablokowała okno logowania. Zezwól na wyskakujące okna.'
            : 'Popup was blocked. Please allow popups for this site.',
        );
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnecting(false);
        try {
          const statusRes = await fetch('/api/auth/status', { credentials: 'include' });
          if (statusRes.ok) {
            const status = (await statusRes.json()) as { connected?: boolean };
            if (status.connected) onAuthChange();
          }
        } catch {
          // Ignore transient polling error
        }
      }, 500);
    } catch (err) {
      setConnecting(false);
      setError(
        err instanceof Error
          ? err.message
          : lang === 'pl'
            ? 'Błąd połączenia z GitHub.'
            : 'GitHub connection error.',
      );
    }
  };

  if (auth.connected && auth.user) {
    return (
      <div className="flex items-center gap-2">
        <a
          href={auth.user.htmlUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-10 items-center gap-2 rounded-lg border border-emerald-400/30 bg-emerald-500/12 px-2.5 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-500/20 whitespace-nowrap shrink-0"
        >
          {auth.user.avatarUrl ? (
            <img
              src={auth.user.avatarUrl}
              alt={auth.user.login}
              referrerPolicy="no-referrer"
              className="h-5 w-5 rounded-full object-cover"
            />
          ) : (
            <Github className="h-4 w-4" aria-hidden="true" />
          )}
          <span>@{auth.user.login}</span>
        </a>
        {!compact && (
          <button
            type="button"
            onClick={() => void onLogout()}
            title={lang === 'pl' ? 'Wyloguj z GitHub' : 'Disconnect GitHub'}
            aria-label={lang === 'pl' ? 'Wyloguj z GitHub' : 'Disconnect GitHub'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/12 bg-[#111820] text-slate-300 transition-colors hover:border-white/25 hover:text-white"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1.5">
      <button
        type="button"
        onClick={() => void handleConnect()}
        disabled={connecting || auth.loading}
        className="flex h-10 items-center gap-2 rounded-lg bg-[#24292f] px-3.5 text-xs font-semibold text-white border border-white/18 transition-colors hover:bg-[#2f363d] disabled:opacity-60 whitespace-nowrap shrink-0"
      >
        {connecting ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Github className="h-4 w-4" aria-hidden="true" />
        )}
        <span>
          {connecting
            ? lang === 'pl'
              ? 'Łączenie...'
              : 'Connecting...'
            : lang === 'pl'
              ? 'Zaloguj przez GitHub'
              : 'Sign in with GitHub'}
        </span>
      </button>
      {error && (
        <p role="alert" className="max-w-xs text-[11px] leading-snug text-red-300">
          {error}
        </p>
      )}
    </div>
  );
};
