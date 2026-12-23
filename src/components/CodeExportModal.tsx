import React, { useState } from 'react';
import { Check, Code2, Copy, Download, FileJson, X } from 'lucide-react';
import { Lang, LoginAppConfig } from '../data/apps';
import { buildConfigJson, buildStandaloneReactCode } from '../utils/codeExport';

interface CodeExportModalProps {
  app: LoginAppConfig;
  lang: Lang;
  onClose: () => void;
}

export const CodeExportModal: React.FC<CodeExportModalProps> = ({ app, lang, onClose }) => {
  const [tab, setTab] = useState<'tsx' | 'json'>('tsx');
  const [copied, setCopied] = useState(false);

  const codeContent = tab === 'tsx' ? buildStandaloneReactCode(app) : buildConfigJson(app);
  const fileName =
    tab === 'tsx'
      ? `${app.repoSlug}-LoginPage.tsx`
      : `${app.repoSlug}-login-config.json`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(codeContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = codeContent;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleDownload = () => {
    const blob = new Blob([codeContent], { type: 'text/plain;charset=utf-8' });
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
      aria-labelledby="export-modal-title"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/12 bg-[#0e151d] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2
              id="export-modal-title"
              className="font-[var(--font-display)] text-lg font-bold text-white"
            >
              {app.name} — {lang === 'pl' ? 'Gotowy kod panelu' : 'Ready-to-drop-in code'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              {lang === 'pl'
                ? `Wklej jako osobny plik (${app.targetFileHint}) bez nadpisywania logiki aplikacji.`
                : `Drop in as a standalone file (${app.targetFileHint}) without overwriting app logic.`}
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

        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 bg-[#0b1118] px-6 py-3">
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

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownload}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/14 bg-white/5 px-3 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{lang === 'pl' ? 'Pobierz plik' : 'Download'}</span>
            </button>
            <button
              type="button"
              onClick={handleCopy}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'pl' ? 'Skopiowano' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'pl' ? 'Kopiuj kod' : 'Copy code'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Code Body */}
        <div className="flex-1 overflow-auto bg-[#070b10] p-5">
          <pre className="font-[var(--font-mono)] text-xs leading-relaxed text-slate-200">
            <code>{codeContent}</code>
          </pre>
        </div>

        {/* Footer hint */}
        <div className="flex items-center justify-between gap-4 border-t border-white/10 px-6 py-3 text-[11px] text-slate-400">
          <span>
            {lang === 'pl'
              ? `Plik graficzny: public${app.image}`
              : `Image asset: public${app.image}`}
          </span>
          <span className="font-[var(--font-mono)] text-slate-500">{fileName}</span>
        </div>
      </div>
    </div>
  );
};
