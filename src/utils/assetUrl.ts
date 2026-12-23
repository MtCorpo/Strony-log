/**
 * Converts a root-relative public asset path (e.g. "/assets/aistudio/file.jpg")
 * into a base-safe relative URL that works both on AI Studio dev/prod and on
 * GitHub Pages subpaths (https://user.github.io/repo-name/) without changing
 * any folder layout or filenames. Passes data: and https: URLs through untouched.
 */
export function resolveAssetUrl(path: string): string {
  const trimmed = (path || '').trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('./')
  ) {
    return trimmed;
  }
  const clean = trimmed.replace(/^\/+/, '');
  const base = import.meta.env.BASE_URL || './';
  return base.endsWith('/') ? `${base}${clean}` : `${base}/${clean}`;
}
