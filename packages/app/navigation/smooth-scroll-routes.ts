/**
 * Which web routes scroll through Lenis (prompt §3.1, docs/motion/GRAMMAR.md
 * "Lenis and the single ticker"). The web shell mounts one
 * `SmoothScrollArea scroller="document"` and turns it on only for these.
 *
 * Keyed by path pattern, not by screen, so a route keeps its setting when the
 * screen behind it changes (`/` becomes the store home; `/collections/[slug]`
 * gets a route file). A `[param]` segment matches one path segment.
 */

/** The storefront set. `/home` is where the store home lives until `/` takes it over. */
export const SMOOTH_SCROLL_ROUTES = [
  '/',
  '/home',
  '/shop',
  '/products/[slug]',
  '/products/[slug]/configure',
  '/collections/[slug]',
  '/showroom',
  '/showroom/[slug]',
  '/spaces',
  '/spaces/[id]',
  '/search',
  '/wishlist',
  '/bag',
] as const;

/**
 * Routes that keep the browser's own scroll, and why. Anything not in either
 * list also keeps native scroll; these are the ones the prompt names.
 */
export const NATIVE_SCROLL_ROUTES = [
  { prefix: '/checkout', reason: 'Forms and payment: a field, an error or the card iframe must land exactly where the browser puts it; smoothing would trail behind focus moves and validation jumps.' },
  { prefix: '/account', reason: 'Sign-in, sign-up, password, privacy and membership forms: same reason as checkout, and password managers scroll the page themselves.' },
  { prefix: '/inbox', reason: 'A conversation pins to its newest message and scrolls a nested thread; wheel smoothing on the page would fight the thread scroller.' },
  { prefix: '/consultations', reason: 'Video calls are a full-screen tool surface with their own controls, not a page to read.' },
  { prefix: '/labs', reason: 'Developer previews behind the labs flag; they are not storefront pages and keep their own canvases.' },
  { prefix: '/orders', reason: 'Account records (signed-in tables and detail): read with the keyboard and find-in-page more than the wheel.' },
  { prefix: '/track', reason: 'Account record, as /orders.' },
  { prefix: '/returns', reason: 'A form flow, as checkout.' },
] as const;

const segments = (path: string) => path.split('?')[0]!.split('#')[0]!.split('/').filter(Boolean);

/** True when `pathname` matches `pattern` segment for segment. */
export function matchesRoutePattern(pathname: string, pattern: string): boolean {
  const have = segments(pathname);
  const want = segments(pattern);
  if (have.length !== want.length) return false;
  return want.every((part, i) => (part.startsWith('[') && part.endsWith(']') ? have[i]!.length > 0 : part === have[i]));
}

/** Whether the shell should smooth this route's scrolling. */
export function smoothScrollRoute(pathname: string): boolean {
  if (NATIVE_SCROLL_ROUTES.some(({ prefix }) => matchesPrefix(pathname, prefix))) return false;
  return SMOOTH_SCROLL_ROUTES.some((pattern) => matchesRoutePattern(pathname, pattern));
}

function matchesPrefix(pathname: string, prefix: string) {
  const have = segments(pathname);
  const want = segments(prefix);
  return want.every((part, i) => have[i] === part);
}
