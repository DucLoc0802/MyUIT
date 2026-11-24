const trackedPages = new Set([
  '/',
  '/dashboard',
  '/campus-map',
  '/academic',
  '/calendar',
  '/courses',
  '/goals',
  '/registration-plans',
  '/settings',
  '/study-resources',
  '/login',
  '/register',
]);

// Analytics measures page traffic, never personal records or URL search input.
export function analyticsPageUrl(raw: string): string | null {
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    let path = url.pathname.replace(/\/$/, '') || '/';
    if (/^\/goals\/[^/]+$/.test(path)) path = '/goals/[goalId]';
    else if (/^\/courses\/[^/]+$/.test(path)) path = '/courses/[courseCode]';
    else if (!trackedPages.has(path)) return null;
    return url.origin + path;
  } catch {
    return null;
  }
}
