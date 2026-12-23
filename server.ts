import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { Request, Response } from 'express';
import cookieParser from 'cookie-parser';
import { GoogleGenAI } from '@google/genai';
import {
  GitHubUserSummary,
  SESSION_COOKIE_NAME,
  STATE_COOKIE_NAME,
  consumeOAuthState,
  createOAuthState,
  deleteSession,
  getRedirectUri,
  getSession,
  isAllowedRequestOrigin,
  renderOAuthCallbackHtml,
  saveSession,
} from './server/oauthHelpers.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT']) || 3000;
const isProd = process.env['NODE_ENV'] === 'production';

const GITHUB_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const GITHUB_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_SCOPE = 'read:user repo';

const BASE_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/',
};

const STATE_COOKIE_BASE = {
  httpOnly: true,
  secure: true,
  sameSite: 'none' as const,
  path: '/auth/callback',
};

const ai = new GoogleGenAI({
  apiKey: process.env['GEMINI_API_KEY'],
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const PANEL_EDIT_SCHEMA = {
  type: 'object',
  properties: {
    summary: {
      type: 'string',
      description: 'Short 1-sentence Polish explanation of what was changed.',
    },
    name: { type: 'string', description: 'Brand/application display name.' },
    theme: { type: 'string', enum: ['dark', 'light'] },
    accentColor: { type: 'string', description: 'Hex color like #e5a428 or #0b7dff.' },
    accentText: { type: 'string', description: 'High-contrast hex text color for accent button.' },
    canvasBg: { type: 'string', description: 'Dark or light background hex color.' },
    cardBg: { type: 'string', description: 'RGBA card background color with 0.88-0.94 alpha.' },
    cardBorder: { type: 'string', description: 'RGBA card border color.' },
    inputBg: { type: 'string', description: 'RGBA input background color.' },
    inputBorder: { type: 'string', description: 'RGBA input border color.' },
    ctaStyle: { type: 'string', enum: ['solid', 'gold-gradient', 'cyan-gradient'] },
    ctaUppercase: { type: 'boolean' },
    guestUppercase: { type: 'boolean' },
    taglinePl: { type: 'string' },
    taglineEn: { type: 'string' },
    poweredBy: { type: 'string' },
    headingPl: { type: 'string' },
    headingEn: { type: 'string' },
    subheadingPl: { type: 'string' },
    subheadingEn: { type: 'string' },
    identifierLabelPl: { type: 'string' },
    identifierLabelEn: { type: 'string' },
    identifierPlaceholderPl: { type: 'string' },
    identifierPlaceholderEn: { type: 'string' },
    ctaLabelPl: { type: 'string' },
    ctaLabelEn: { type: 'string' },
    guestLabelPl: { type: 'string' },
    guestLabelEn: { type: 'string' },
    dividerLabelPl: { type: 'string' },
    dividerLabelEn: { type: 'string' },
    registerPromptPl: { type: 'string' },
    registerPromptEn: { type: 'string' },
    registerCtaPl: { type: 'string' },
    registerCtaEn: { type: 'string' },
    descriptionPl: { type: 'string' },
    descriptionEn: { type: 'string' },
  },
  required: [
    'summary',
    'name',
    'theme',
    'accentColor',
    'accentText',
    'canvasBg',
    'cardBg',
    'cardBorder',
    'inputBg',
    'inputBorder',
    'ctaStyle',
    'taglinePl',
    'taglineEn',
    'headingPl',
    'headingEn',
    'subheadingPl',
    'subheadingEn',
    'identifierLabelPl',
    'identifierLabelEn',
    'identifierPlaceholderPl',
    'identifierPlaceholderEn',
    'ctaLabelPl',
    'ctaLabelEn',
    'guestLabelPl',
    'guestLabelEn',
    'dividerLabelPl',
    'dividerLabelEn',
    'registerPromptPl',
    'registerPromptEn',
    'registerCtaPl',
    'registerCtaEn',
    'descriptionPl',
    'descriptionEn',
  ],
} as const;

const HEX_RE = /^#[0-9a-fA-F]{3,8}$/;
const RGBA_RE = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0?\.\d+|1|0))?\s*\)$/;
const GH_NAME_RE = /^[a-zA-Z0-9._-]{1,100}$/;
const GH_BRANCH_RE = /^[a-zA-Z0-9._/-]{1,120}$/;

function safeColor(val: unknown, fallback: string, allowRgba = true): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (HEX_RE.test(trimmed)) return trimmed;
  if (allowRgba && RGBA_RE.test(trimmed)) return trimmed;
  return fallback;
}

function safeStr(val: unknown, fallback: string, maxLen = 220): string {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

function sanitizeRepoFilePath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/^\/+/, '').replace(/\\/g, '/');
  if (!cleaned || cleaned.length > 260) return null;
  const segments = cleaned.split('/');
  for (const seg of segments) {
    if (!seg || seg === '.' || seg === '..') return null;
    if (!/^[a-zA-Z0-9._()[\]-]+$/.test(seg)) return null;
  }
  return segments.join('/');
}

function encodeRepoPath(filePath: string): string {
  return filePath
    .split('/')
    .map((s) => encodeURIComponent(s))
    .join('/');
}

async function githubFetch(apiPath: string, accessToken: string, init?: RequestInit) {
  return fetch(`${GITHUB_API_BASE}${apiPath}`, {
    ...init,
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${accessToken}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'mtc-login-hub',
      ...(init?.headers ?? {}),
    },
  });
}

async function putGitHubFile(
  accessToken: string,
  owner: string,
  repo: string,
  branch: string,
  filePath: string,
  contentText: string,
  commitMessage: string,
): Promise<{
  ok: boolean;
  updated: boolean;
  commitUrl?: string;
  fileUrl?: string;
  error?: string;
  status: number;
}> {
  const encodedPath = encodeRepoPath(filePath);
  const existingRes = await githubFetch(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}?ref=${encodeURIComponent(branch)}`,
    accessToken,
  );

  let sha: string | undefined;
  if (existingRes.ok) {
    const existingData = (await existingRes.json()) as { sha?: string };
    sha = existingData.sha;
  } else if (existingRes.status !== 404) {
    const errBody = (await existingRes.json().catch(() => ({}))) as { message?: string };
    return {
      ok: false,
      updated: false,
      status: existingRes.status,
      error: errBody.message || 'Nie udało się sprawdzić istniejącego pliku w repozytorium.',
    };
  }

  const encodedContent = Buffer.from(contentText, 'utf8').toString('base64');
  const putRes = await githubFetch(
    `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/${encodedPath}`,
    accessToken,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: commitMessage,
        content: encodedContent,
        branch,
        ...(sha ? { sha } : {}),
      }),
    },
  );

  const putData = (await putRes.json().catch(() => ({}))) as {
    message?: string;
    commit?: { html_url?: string };
    content?: { html_url?: string };
  };

  if (!putRes.ok) {
    return {
      ok: false,
      updated: false,
      status: putRes.status,
      error: putData.message || 'Nie udało się zapisać pliku w repozytorium GitHub.',
    };
  }

  return {
    ok: true,
    updated: Boolean(sha),
    status: putRes.status,
    commitUrl: putData.commit?.html_url,
    fileUrl: putData.content?.html_url,
  };
}

async function createServer() {
  const app = express();
  // Trust Nginx TLS termination so Secure SameSite=None cookies work inside the preview iframe
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use(cookieParser());

  // ---------------------------------------------------------------------------
  // 1. GitHub OAuth 2.0 (Popup flow, browser-bound CSRF state, server sessions)
  // ---------------------------------------------------------------------------
  app.get('/api/auth/url', (_req: Request, res: Response) => {
    const clientId = process.env['GITHUB_CLIENT_ID']?.trim();
    if (!clientId) {
      res.status(500).json({
        configured: false,
        error:
          'Aplikacja GitHub OAuth nie jest jeszcze skonfigurowana (Settings > Secrets: GITHUB_CLIENT_ID i GITHUB_CLIENT_SECRET).',
      });
      return;
    }

    const { state, nonce } = createOAuthState();
    res.cookie(STATE_COOKIE_NAME, nonce, {
      ...STATE_COOKIE_BASE,
      maxAge: 10 * 60 * 1000,
    });

    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: getRedirectUri('/auth/callback'),
      response_type: 'code',
      scope: GITHUB_SCOPE,
      state,
    });
    res.json({ url: `${GITHUB_AUTHORIZE_URL}?${params.toString()}` });
  });

  app.get(['/auth/callback', '/auth/callback/'], async (req: Request, res: Response) => {
    const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
    const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
    const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
    const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

    res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

    if (error || !code || !consumeOAuthState(state, stateNonce)) {
      res
        .status(400)
        .type('html')
        .send(renderOAuthCallbackHtml(false, error || 'Nieprawidłowy stan sesji OAuth.'));
      return;
    }

    try {
      const clientId = process.env['GITHUB_CLIENT_ID']?.trim() || '';
      const clientSecret = process.env['GITHUB_CLIENT_SECRET']?.trim() || '';

      const tokenResp = await fetch(GITHUB_TOKEN_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          code,
          redirect_uri: getRedirectUri('/auth/callback'),
        }),
      });

      const tokenData = (await tokenResp.json()) as {
        access_token?: string;
        error?: string;
        error_description?: string;
      };
      if (!tokenResp.ok || !tokenData.access_token) {
        throw new Error(tokenData.error_description || tokenData.error || 'Token exchange failed');
      }

      // Fetch authenticated GitHub profile for display
      const profileRes = await githubFetch('/user', tokenData.access_token);
      if (!profileRes.ok) {
        throw new Error('Failed to fetch GitHub profile');
      }
      const profile = (await profileRes.json()) as {
        login?: string;
        name?: string;
        avatar_url?: string;
        html_url?: string;
      };

      const userSummary: GitHubUserSummary = {
        login: profile.login || 'github-user',
        name: profile.name || profile.login || 'GitHub User',
        avatarUrl: profile.avatar_url || '',
        htmlUrl: profile.html_url || 'https://github.com',
      };

      const sessionId = crypto.randomBytes(32).toString('hex');
      saveSession(sessionId, tokenData.access_token, userSummary);

      res.cookie(SESSION_COOKIE_NAME, sessionId, {
        ...BASE_COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.type('html').send(renderOAuthCallbackHtml(true));
    } catch (err) {
      console.error('GitHub OAuth callback error:', err);
      // Avoid 502/503/504: AI Studio Nginx proxy intercepts them with warmup.html
      res
        .status(500)
        .type('html')
        .send(renderOAuthCallbackHtml(false, 'Nie udało się zakończyć logowania GitHub.'));
    }
  });

  app.get('/api/auth/status', (req: Request, res: Response) => {
    const configured = Boolean(
      process.env['GITHUB_CLIENT_ID']?.trim() && process.env['GITHUB_CLIENT_SECRET']?.trim(),
    );
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSession(sid);
    res.json({
      configured,
      connected: Boolean(session),
      user: session ? session.user : null,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    deleteSession(sid);
    res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // 2. GitHub Repository Auto-Discovery & Direct Login Panel Code Replacement
  // ---------------------------------------------------------------------------
  app.get('/api/github/repos', async (req: Request, res: Response) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSession(sid);
    if (!session) {
      res.status(401).json({ error: 'Zaloguj się przez GitHub, aby wczytać repozytoria.' });
      return;
    }

    try {
      const ghRes = await githubFetch(
        '/user/repos?per_page=100&sort=updated&affiliation=owner,collaborator,organization_member',
        session.accessToken,
      );
      if (!ghRes.ok) {
        const errData = (await ghRes.json().catch(() => ({}))) as { message?: string };
        res.status(ghRes.status).json({
          error: errData.message || 'Nie udało się pobrać listy repozytoriów z GitHub.',
        });
        return;
      }

      const rawRepos = (await ghRes.json()) as Array<{
        id: number;
        name: string;
        full_name: string;
        owner?: { login?: string };
        default_branch?: string;
        private?: boolean;
        html_url?: string;
        description?: string | null;
        updated_at?: string;
      }>;

      const repos = rawRepos.map((r) => ({
        id: r.id,
        name: r.name,
        fullName: r.full_name,
        owner: r.owner?.login || session.user.login,
        defaultBranch: r.default_branch || 'main',
        isPrivate: Boolean(r.private),
        htmlUrl: r.html_url || '',
        description: r.description || '',
        updatedAt: r.updated_at || '',
      }));

      res.json({ repos });
    } catch (err) {
      console.error('GitHub repos error:', err);
      res.status(500).json({ error: 'Błąd połączenia z API GitHub.' });
    }
  });

  app.get('/api/github/detect-login', async (req: Request, res: Response) => {
    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSession(sid);
    if (!session) {
      res.status(401).json({ error: 'Wymagane logowanie przez GitHub.' });
      return;
    }

    const owner = typeof req.query['owner'] === 'string' ? req.query['owner'].trim() : '';
    const repo = typeof req.query['repo'] === 'string' ? req.query['repo'].trim() : '';
    const branch = typeof req.query['branch'] === 'string' ? req.query['branch'].trim() : 'main';

    if (!GH_NAME_RE.test(owner) || !GH_NAME_RE.test(repo) || !GH_BRANCH_RE.test(branch)) {
      res.status(400).json({ error: 'Nieprawidłowa nazwa właściciela, repozytorium lub gałęzi.' });
      return;
    }

    try {
      const treeRes = await githubFetch(
        `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/git/trees/${encodeURIComponent(branch)}?recursive=1`,
        session.accessToken,
      );

      if (!treeRes.ok) {
        res.json({
          candidates: [],
          hasViteConfig: false,
          hasNojekyll: false,
          detectedDefault: 'src/pages/LoginPage.tsx',
        });
        return;
      }

      const treeData = (await treeRes.json()) as {
        tree?: Array<{ path?: string; type?: string }>;
      };

      const files = (treeData.tree ?? [])
        .filter((item) => item.type === 'blob' && typeof item.path === 'string')
        .map((item) => item.path as string);

      const loginPattern = /(login|signin|sign-in|logowanie|authpage|authview|authscreen)/i;
      const codeExtPattern = /\.(tsx|jsx|ts|js|html|vue|svelte)$/i;
      const scored = files
        .filter((f) => loginPattern.test(f) && codeExtPattern.test(f) && !f.includes('node_modules'))
        .sort((a, b) => {
          const score = (p: string) =>
            (/loginpage/i.test(p) ? 0 : /login/i.test(p) ? 1 : 2) +
            (p.startsWith('src/pages/') ? 0 : p.startsWith('src/components/') ? 1 : 2);
          return score(a) - score(b);
        })
        .slice(0, 12);

      const hasViteConfig = files.some((f) => /^vite\.config\.(ts|js|mjs)$/i.test(f));
      const hasNojekyll = files.some((f) => f === 'public/.nojekyll' || f === '.nojekyll');

      res.json({
        candidates: scored,
        hasViteConfig,
        hasNojekyll,
        detectedDefault: scored[0] || 'src/pages/LoginPage.tsx',
      });
    } catch (err) {
      console.error('GitHub detect-login error:', err);
      res.status(500).json({ error: 'Nie udało się przeanalizować struktury repozytorium.' });
    }
  });

  app.post('/api/github/replace-login', async (req: Request, res: Response) => {
    // Enforce exact Origin match on all cookie-authenticated mutations
    if (!isAllowedRequestOrigin(req.headers.origin)) {
      res.status(403).json({ error: 'Forbidden origin' });
      return;
    }

    const sid = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const session = getSession(sid);
    if (!session) {
      res.status(401).json({ error: 'Sesja GitHub wygasła. Zaloguj się ponownie.' });
      return;
    }

    const owner = typeof req.body?.owner === 'string' ? req.body.owner.trim() : '';
    const repo = typeof req.body?.repo === 'string' ? req.body.repo.trim() : '';
    const branch = typeof req.body?.branch === 'string' ? req.body.branch.trim() : 'main';
    const filePath = sanitizeRepoFilePath(req.body?.filePath);
    const content = typeof req.body?.content === 'string' ? req.body.content : '';
    const ensureNojekyll = Boolean(req.body?.ensureNojekyll);
    const rawMsg =
      typeof req.body?.commitMessage === 'string' && req.body.commitMessage.trim()
        ? req.body.commitMessage.trim().slice(0, 160)
        : `Update login panel (${filePath || 'LoginPage.tsx'})`;

    if (!GH_NAME_RE.test(owner) || !GH_NAME_RE.test(repo) || !GH_BRANCH_RE.test(branch)) {
      res.status(400).json({ error: 'Nieprawidłowe dane repozytorium lub gałęzi.' });
      return;
    }
    if (!filePath) {
      res.status(400).json({ error: 'Nieprawidłowa ścieżka docelowego pliku.' });
      return;
    }
    if (!content.trim() || content.length > 500_000) {
      res.status(400).json({ error: 'Kod panelu jest pusty lub przekracza limit rozmiaru.' });
      return;
    }

    try {
      const result = await putGitHubFile(
        session.accessToken,
        owner,
        repo,
        branch,
        filePath,
        content,
        rawMsg,
      );

      if (!result.ok) {
        res.status(result.status >= 400 ? result.status : 500).json({ error: result.error });
        return;
      }

      let addedNojekyll = false;
      if (ensureNojekyll) {
        const njRes = await putGitHubFile(
          session.accessToken,
          owner,
          repo,
          branch,
          'public/.nojekyll',
          '',
          'Ensure GitHub Pages serves static JPG assets (public/.nojekyll)',
        );
        addedNojekyll = njRes.ok;
      }

      res.json({
        ok: true,
        updated: result.updated,
        path: filePath,
        commitUrl: result.commitUrl,
        fileUrl: result.fileUrl,
        addedNojekyll,
      });
    } catch (err) {
      console.error('GitHub replace-login error:', err);
      res.status(500).json({ error: 'Błąd podczas podmiany pliku na GitHubie.' });
    }
  });

  // ---------------------------------------------------------------------------
  // 3. Server-Side AI Integration: Gemini + ChatGPT (OpenAI)
  // ---------------------------------------------------------------------------
  const OPENAI_API_URL = 'https://api.openai.com/v1/chat/completions';

  function getOpenAiConfig() {
    const apiKey = process.env['OPENAI_API_KEY']?.trim() || '';
    const model = process.env['OPENAI_MODEL']?.trim() || 'gpt-4o-mini';
    return { apiKey, model };
  }

  function normalizePanelPatchResponse(parsed: Record<string, unknown>) {
    const fallbackTheme: 'dark' | 'light' =
      parsed.theme === 'light' ? 'light' : parsed.theme === 'dark' ? 'dark' : 'dark';
    const fallbackAccent = fallbackTheme === 'light' ? '#19a959' : '#0b7dff';
    const fallbackAccentText = '#ffffff';
    const fallbackCanvas = fallbackTheme === 'light' ? '#f0f7f2' : '#090d11';
    const fallbackCard =
      fallbackTheme === 'light' ? 'rgba(246, 251, 247, 0.92)' : 'rgba(13, 21, 32, 0.91)';
    const fallbackBorder =
      fallbackTheme === 'light' ? 'rgba(25, 169, 89, 0.28)' : 'rgba(56, 189, 248, 0.30)';
    const fallbackInput =
      fallbackTheme === 'light' ? 'rgba(255, 255, 255, 0.95)' : 'rgba(20, 31, 45, 0.90)';
    const fallbackInputBorder =
      fallbackTheme === 'light' ? 'rgba(15, 23, 42, 0.14)' : 'rgba(148, 163, 184, 0.24)';

    const ctaStyle =
      parsed.ctaStyle === 'gold-gradient' || parsed.ctaStyle === 'cyan-gradient'
        ? parsed.ctaStyle
        : 'solid';

    return {
      summary: safeStr(parsed.summary, 'Zastosowano zmiany zaproponowane przez AI.', 260),
      patch: {
        name: safeStr(parsed.name, 'Nowa aplikacja', 60),
        theme: fallbackTheme,
        accentColor: safeColor(parsed.accentColor, fallbackAccent, false),
        accentText: safeColor(parsed.accentText, fallbackAccentText, false),
        canvasBg: safeColor(parsed.canvasBg, fallbackCanvas, false),
        cardBg: safeColor(parsed.cardBg, fallbackCard, true),
        cardBorder: safeColor(parsed.cardBorder, fallbackBorder, true),
        inputBg: safeColor(parsed.inputBg, fallbackInput, true),
        inputBorder: safeColor(parsed.inputBorder, fallbackInputBorder, true),
        inputFocus: safeColor(parsed.accentColor, fallbackAccent, false),
        ctaStyle,
        ctaUppercase: Boolean(parsed.ctaUppercase),
        guestUppercase: Boolean(parsed.guestUppercase),
        poweredBy:
          typeof parsed.poweredBy === 'string' && parsed.poweredBy.trim()
            ? parsed.poweredBy.trim().slice(0, 80)
            : undefined,
        tagline: {
          pl: safeStr(parsed.taglinePl, 'NOWA PLATFORMA', 90),
          en: safeStr(parsed.taglineEn, 'NEW PLATFORM', 90),
        },
        heading: {
          pl: safeStr(parsed.headingPl, 'Logowanie', 60),
          en: safeStr(parsed.headingEn, 'Sign in', 60),
        },
        subheading: {
          pl: safeStr(parsed.subheadingPl, 'Zaloguj się do swojego konta', 120),
          en: safeStr(parsed.subheadingEn, 'Sign in to your account', 120),
        },
        identifierLabel: {
          pl: safeStr(parsed.identifierLabelPl, 'E-mail lub login', 60),
          en: safeStr(parsed.identifierLabelEn, 'Email or username', 60),
        },
        identifierPlaceholder: {
          pl: safeStr(parsed.identifierPlaceholderPl, 'Wpisz swój e-mail lub login', 80),
          en: safeStr(parsed.identifierPlaceholderEn, 'Enter your email or username', 80),
        },
        ctaLabel: {
          pl: safeStr(parsed.ctaLabelPl, 'Zaloguj się', 40),
          en: safeStr(parsed.ctaLabelEn, 'Sign in', 40),
        },
        guestLabel: {
          pl: safeStr(parsed.guestLabelPl, 'Wejdź jako gość', 70),
          en: safeStr(parsed.guestLabelEn, 'Continue as guest', 70),
        },
        dividerLabel: {
          pl: safeStr(parsed.dividerLabelPl, 'lub połącz przez:', 40),
          en: safeStr(parsed.dividerLabelEn, 'or connect with:', 40),
        },
        registerPrompt: {
          pl: safeStr(parsed.registerPromptPl, 'Nie masz konta?', 40),
          en: safeStr(parsed.registerPromptEn, 'No account yet?', 40),
        },
        registerCta: {
          pl: safeStr(parsed.registerCtaPl, 'Zarejestruj się', 40),
          en: safeStr(parsed.registerCtaEn, 'Register', 40),
        },
        description: {
          pl: safeStr(parsed.descriptionPl, 'Nowy panel logowania.', 240),
          en: safeStr(parsed.descriptionEn, 'Custom login panel.', 240),
        },
      },
    };
  }

  async function callOpenAiChat(
    apiKey: string,
    model: string,
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    jsonMode: boolean,
  ): Promise<string> {
    const body: Record<string, unknown> = {
      model,
      messages,
      temperature: jsonMode ? 0.4 : 0.6,
    };
    if (jsonMode) {
      body['response_format'] = { type: 'json_object' };
    }

    const resp = await fetch(OPENAI_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(body),
    });

    const data = (await resp.json().catch(() => ({}))) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };

    if (!resp.ok) {
      throw new Error(data.error?.message || `OpenAI API returned status ${resp.status}`);
    }

    const content = data.choices?.[0]?.message?.content?.trim();
    if (!content) {
      throw new Error('ChatGPT nie zwrócił odpowiedzi.');
    }
    return content;
  }

  app.get('/api/ai/status', (_req: Request, res: Response) => {
    const geminiConfigured = Boolean(process.env['GEMINI_API_KEY']?.trim());
    const { apiKey: openaiKey, model: openaiModel } = getOpenAiConfig();
    res.json({
      geminiConfigured,
      openaiConfigured: Boolean(openaiKey),
      openaiModel,
    });
  });

  app.post('/api/ai/edit-panel', async (req: Request, res: Response) => {
    try {
      const provider = req.body?.provider === 'openai' ? 'openai' : 'gemini';
      const rawInstruction = req.body?.instruction;
      const mode = req.body?.mode === 'create' ? 'create' : 'edit';
      const panel = req.body?.panel;

      if (typeof rawInstruction !== 'string' || rawInstruction.trim().length < 2) {
        res.status(400).json({ error: 'Wpisz krótkie polecenie dla AI (min. 2 znaki).' });
        return;
      }

      const instruction = rawInstruction.trim().slice(0, 1200);
      const safeContext =
        panel && typeof panel === 'object' ? JSON.stringify(panel).slice(0, 4500) : '{}';

      const systemInstruction =
        mode === 'create'
          ? 'You are a senior product UI designer crafting a brand-new Polish/English mobile login panel configuration. Respond ONLY with valid JSON matching the schema. Pick harmonious, accessible high-contrast colors (WCAG AA). Keep cardBg opaque enough (alpha 0.88-0.94) and ensure accentText strongly contrasts with accentColor. Write natural Polish and English copy.'
          : 'You are a senior product UI designer updating an existing Polish/English mobile login panel configuration according to the user instruction. Preserve every field the user did not ask to change, and apply crisp, accessible high-contrast updates for the requested changes. Respond ONLY with valid JSON matching the schema. Ensure accentText strongly contrasts with accentColor.';

      const userPrompt =
        mode === 'create'
          ? `Utwórz nowy panel logowania na podstawie opisu:\n"${instruction}"\n\nOpcjonalny punkt wyjścia:\n${safeContext}`
          : `Aktualna konfiguracja panelu:\n${safeContext}\n\nPolecenie zmiany od użytkownika:\n"${instruction}"`;

      let rawText: string | undefined;

      if (provider === 'openai') {
        const { apiKey: openaiKey, model: openaiModel } = getOpenAiConfig();
        if (!openaiKey) {
          res.status(503).json({
            error:
              'Klucz ChatGPT / OpenAI nie jest jeszcze skonfigurowany w środowisku serwera (Settings > Secrets: OPENAI_API_KEY). Możesz użyć silnika Gemini lub otworzyć prompt w ChatGPT.com.',
            code: 'OPENAI_NOT_CONFIGURED',
          });
          return;
        }
        const jsonSchemaHint = JSON.stringify(PANEL_EDIT_SCHEMA.properties);
        rawText = await callOpenAiChat(
          openaiKey,
          openaiModel,
          [
            {
              role: 'system',
              content: `${systemInstruction}\nRequired JSON keys (use exact camelCase names): ${jsonSchemaHint}`,
            },
            { role: 'user', content: userPrompt },
          ],
          true,
        );
      } else {
        const apiKey = process.env['GEMINI_API_KEY']?.trim();
        if (!apiKey) {
          res.status(503).json({
            error:
              'Klucz Gemini API nie jest skonfigurowany w środowisku serwera (Settings > Secrets).',
          });
          return;
        }
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: systemInstruction,
          input: userPrompt,
          store: false,
          generation_config: {
            thinking_level: 'low',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: PANEL_EDIT_SCHEMA,
          },
        });
        rawText = interaction.output_text?.trim();
      }

      if (!rawText) {
        res.status(502).json({ error: 'Model AI nie zwrócił poprawnej konfiguracji panelu.' });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        res.status(502).json({ error: 'Nie udało się odczytać odpowiedzi JSON z modelu AI.' });
        return;
      }

      res.json({
        provider,
        ...normalizePanelPatchResponse(parsed),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Nieoczekiwany błąd komunikacji z API AI.';
      console.error('AI edit error:', message);
      res.status(500).json({ error: `Błąd edycji AI: ${message}` });
    }
  });

  app.post('/api/ai/chatgpt-assistant', async (req: Request, res: Response) => {
    try {
      const requestedProvider = req.body?.provider === 'gemini' ? 'gemini' : 'openai';
      const rawMessage = req.body?.message;
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
      const appContext =
        req.body?.appContext && typeof req.body.appContext === 'object'
          ? JSON.stringify(req.body.appContext).slice(0, 3500)
          : '';

      if (typeof rawMessage !== 'string' || rawMessage.trim().length < 2) {
        res.status(400).json({ error: 'Wpisz pytanie lub polecenie (min. 2 znaki).' });
        return;
      }

      const userMessage = rawMessage.trim().slice(0, 4000);
      const safeHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
      for (const item of rawHistory.slice(-10) as unknown[]) {
        if (
          item &&
          typeof item === 'object' &&
          ((item as { role?: unknown }).role === 'user' ||
            (item as { role?: unknown }).role === 'assistant') &&
          typeof (item as { content?: unknown }).content === 'string'
        ) {
          const text = (item as { content: string }).content.trim().slice(0, 3000);
          if (text.length > 0) {
            safeHistory.push({
              role: (item as { role: 'user' | 'assistant' }).role,
              content: text,
            });
          }
        }
      }

      const systemPrompt = [
        'Jesteś doświadczonym inżynierem frontendu i UX wspierającym narzędzie MTC Login Hub do podmiany ekranów logowania w repozytoriach GitHub (React, Vite, Tailwind CSS, GitHub Pages z base: "./" i public/.nojekyll).',
        'Zawsze odpowiadaj zwięźle i konkretnie po polsku (chyba że użytkownik poprosi o angielski).',
        'Nie sugeruj przenoszenia folderów ani zmiany nazw plików w public/assets/aistudio/*.jpg — zawsze używaj ścieżek względnych (import.meta.env.BASE_URL lub "./assets/...").',
        appContext ? `Kontekst aktualnie wybranej aplikacji:\n${appContext}` : '',
      ]
        .filter(Boolean)
        .join('\n\n');

      if (requestedProvider === 'openai') {
        const { apiKey: openaiKey, model: openaiModel } = getOpenAiConfig();
        if (!openaiKey) {
          res.status(503).json({
            error:
              'Klucz ChatGPT / OpenAI nie jest jeszcze skonfigurowany w środowisku serwera (Settings > Secrets: OPENAI_API_KEY). Przełącz na silnik Gemini albo użyj przycisku „Otwórz w ChatGPT.com”.',
            code: 'OPENAI_NOT_CONFIGURED',
          });
          return;
        }

        const reply = await callOpenAiChat(
          openaiKey,
          openaiModel,
          [
            { role: 'system', content: systemPrompt },
            ...safeHistory,
            { role: 'user', content: userMessage },
          ],
          false,
        );

        res.json({ reply, provider: 'openai', model: openaiModel });
        return;
      }

      // Gemini fallback / choice
      const geminiKey = process.env['GEMINI_API_KEY']?.trim();
      if (!geminiKey) {
        res.status(503).json({
          error: 'Klucz Gemini API nie jest skonfigurowany w środowisku serwera.',
        });
        return;
      }

      const transcript = safeHistory
        .map((m) => `${m.role === 'user' ? 'Użytkownik' : 'Asystent'}: ${m.content}`)
        .join('\n\n');
      const fullInput = transcript
        ? `Historia rozmowy:\n${transcript}\n\nNowe pytanie użytkownika:\n${userMessage}`
        : userMessage;

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: systemPrompt,
        input: fullInput,
        store: false,
        generation_config: { thinking_level: 'low' },
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'Asystent nie zwrócił odpowiedzi.' });
        return;
      }

      res.json({ reply, provider: 'gemini', model: 'gemini-helium' });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Nieoczekiwany błąd komunikacji z asystentem AI.';
      console.error('ChatGPT assistant error:', message);
      res.status(500).json({ error: `Błąd asystenta: ${message}` });
    }
  });


  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get(/.*/, (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
