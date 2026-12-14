export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

/**
 * Resolves relative backend paths (e.g. `/api/...`, `/uploads/...`) against
 * `VITE_API_BASE_URL` when deployed on a separate frontend host like Netlify.
 */
export function resolveApiUrl(path?: string | null): string {
  if (!path) return '';
  if (!API_BASE_URL) return path;
  if (/^https?:\/\//i.test(path) || path.startsWith('data:') || path.startsWith('blob:')) {
    return path;
  }
  return path.startsWith('/') ? `${API_BASE_URL}${path}` : `${API_BASE_URL}/${path}`;
}
