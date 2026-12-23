import React from 'react';
import { Wallet } from 'lucide-react';

export interface SocialProvider {
  id: string;
  label: string;
}

export const SOCIAL_PROVIDERS: SocialProvider[] = [
  { id: 'google', label: 'Google' },
  { id: 'apple', label: 'Apple' },
  { id: 'facebook', label: 'Facebook' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'x', label: 'X' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'wallet', label: 'Web3 Wallet' },
];

interface SocialIconRowProps {
  theme: 'dark' | 'light';
  iconStyle: 'circle' | 'rounded-square';
  onSelect: (providerLabel: string) => void;
}

export const SocialIconRow: React.FC<SocialIconRowProps> = ({ theme, iconStyle, onSelect }) => {
  const isLight = theme === 'light';
  const radiusClass = iconStyle === 'circle' ? 'rounded-full' : 'rounded-xl';
  const surfaceClass = isLight
    ? 'bg-white/95 border border-slate-900/10 hover:border-emerald-600/40 shadow-sm text-slate-800'
    : 'bg-[#1a2430]/90 border border-white/12 hover:border-white/30 text-white';

  return (
    <div className="grid grid-cols-7 gap-2">
      {SOCIAL_PROVIDERS.map((p) => (
        <button
          key={p.id}
          type="button"
          onClick={() => onSelect(p.label)}
          title={p.label}
          aria-label={p.label}
          className={`flex h-11 w-full items-center justify-center transition-all duration-150 hover:-translate-y-0.5 active:scale-95 ${radiusClass} ${surfaceClass}`}
        >
          {p.id === 'google' && (
            <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12S6.8 21.5 12 21.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12Z"
              />
              <path
                fill="#34A853"
                d="M3.6 7.4l3.2 2.3C7.7 7.6 9.7 6 12 6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5c-3.7 0-6.9 2.1-8.4 4.9Z"
              />
              <path
                fill="#FBBC05"
                d="M12 21.5c2.5 0 4.6-.8 6.2-2.2l-2.9-2.4c-.8.5-1.9.9-3.3.9-2.5 0-4.7-1.7-5.5-4l-3.2 2.5c1.6 3.1 4.8 5.2 8.7 5.2Z"
              />
              <path
                fill="#4285F4"
                d="M21.1 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.2-1 2.2-2.2 2.9l2.9 2.4c1.7-1.6 2.9-4 2.9-7.6Z"
              />
            </svg>
          )}
          {p.id === 'apple' && (
            <svg
              viewBox="0 0 24 24"
              className={`h-5 w-5 ${isLight ? 'fill-slate-900' : 'fill-white'}`}
              aria-hidden="true"
            >
              <path d="M16.36 12.7c.02 2.12 1.86 2.82 1.88 2.83-.02.05-.29 1.01-.97 2-.59.86-1.2 1.71-2.16 1.73-.94.02-1.25-.56-2.33-.56s-1.42.54-2.31.58c-.93.03-1.64-.93-2.24-1.78-1.22-1.76-2.15-4.96-.9-7.13.62-1.08 1.73-1.76 2.94-1.78.92-.02 1.78.62 2.34.62.56 0 1.6-.77 2.7-.66.46.02 1.75.19 2.58 1.4-.07.04-1.54.9-1.53 2.75ZM14.58 6.45c.49-.6.83-1.43.74-2.26-.71.03-1.58.47-2.09 1.07-.46.53-.86 1.38-.75 2.19.79.06 1.61-.4 2.1-1Z" />
            </svg>
          )}
          {p.id === 'facebook' && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#1877F2] text-sm font-bold text-white">
              f
            </span>
          )}
          {p.id === 'whatsapp' && (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#25D366] text-white">
              <svg viewBox="0 0 24 24" className="h-3.5 w-3.5 fill-current" aria-hidden="true">
                <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.6 14.1c-.2.6-1.4 1.2-1.9 1.2-.5 0-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8 0-1.3.7-2 1-2.3.2-.2.6-.3.8-.3h.5c.2 0 .4 0 .6.5l.8 1.9c.1.2.1.3 0 .5l-.4.6-.3.4c-.1.1-.2.3-.1.5.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.4.2.1.4.1.6-.1l.7-.9c.2-.2.4-.2.6-.1l1.8.8c.2.1.4.2.4.3.1.2.1.7-.1 1.3Z" />
              </svg>
            </span>
          )}
          {p.id === 'x' && (
            <svg
              viewBox="0 0 24 24"
              className={`h-4 w-4 ${isLight ? 'fill-slate-900' : 'fill-white'}`}
              aria-hidden="true"
            >
              <path d="M18.9 2H22l-6.8 7.8L23 22h-6.1l-4.8-6.3L6.6 22H3.5l7.2-8.2L3 2h6.3l4.3 5.7L18.9 2Zm-1.1 18h1.7L8.4 3.9H6.6L17.8 20Z" />
            </svg>
          )}
          {p.id === 'instagram' && (
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-tr from-[#feda75] via-[#d62976] to-[#4f5bd5] text-white">
              <span className="h-3.5 w-3.5 rounded border-[1.5px] border-white flex items-center justify-center">
                <span className="h-1.5 w-1.5 rounded-full border border-white" />
              </span>
            </span>
          )}
          {p.id === 'wallet' && (
            <Wallet
              className={`h-4 w-4 ${isLight ? 'text-slate-700' : 'text-sky-300'}`}
              aria-hidden="true"
            />
          )}
        </button>
      ))}
    </div>
  );
};
