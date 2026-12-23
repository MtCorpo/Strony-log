export interface RepoConfig {
  url: string;
  branch: string;
  filePath: string;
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

export function parseGitHubRepo(rawUrl: string): { owner: string; repo: string; baseUrl: string } | null {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (parsed.hostname !== 'github.com' && parsed.hostname !== 'www.github.com') {
      return null;
    }
    const parts = parsed.pathname.split('/').filter(Boolean);
    if (parts.length < 2) return null;
    const owner = parts[0];
    const repo = parts[1].replace(/\.git$/i, '');
    if (!owner || !repo) return null;
    return {
      owner,
      repo,
      baseUrl: `https://github.com/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    };
  } catch {
    return null;
  }
}

export function buildGitHubEditUrl(config: RepoConfig): string | null {
  const parsed = parseGitHubRepo(config.url);
  if (!parsed) return null;
  const branch = (config.branch || 'main').trim() || 'main';
  const cleanPath = (config.filePath || 'src/pages/LoginPage.tsx')
    .trim()
    .replace(/^\/+/, '');
  const encodedPath = cleanPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${parsed.baseUrl}/edit/${encodeURIComponent(branch)}/${encodedPath}`;
}

export function buildGitHubBlobUrl(config: RepoConfig): string | null {
  const parsed = parseGitHubRepo(config.url);
  if (!parsed) return null;
  const branch = (config.branch || 'main').trim() || 'main';
  const cleanPath = (config.filePath || 'src/pages/LoginPage.tsx')
    .trim()
    .replace(/^\/+/, '');
  const encodedPath = cleanPath
    .split('/')
    .filter(Boolean)
    .map((segment) => encodeURIComponent(segment))
    .join('/');
  return `${parsed.baseUrl}/blob/${encodeURIComponent(branch)}/${encodedPath}`;
}

export function buildGitHubNewFileUrl(config: RepoConfig): string | null {
  const parsed = parseGitHubRepo(config.url);
  if (!parsed) return null;
  const branch = (config.branch || 'main').trim() || 'main';
  const cleanPath = (config.filePath || 'src/pages/LoginPage.tsx')
    .trim()
    .replace(/^\/+/, '');
  return `${parsed.baseUrl}/new/${encodeURIComponent(branch)}?filename=${encodeURIComponent(cleanPath)}`;
}

export function slugifyAppId(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || `panel-${Date.now()}`;
}
