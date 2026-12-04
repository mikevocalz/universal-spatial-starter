// Screens where session replay must not record (owner's spec, "Privacy"):
// authentication, payment, account management and customer design or camera
// screens. Paths use the file-system spelling of the navigation registry
// (packages/app/navigation/registry.ts); a dynamic segment matches any value
// and a trailing `/**` matches the path and everything under it.
// Screens that are not routes (the Camera Lab overlay) call
// useSensitiveScreen(true) instead.

export type SensitiveReason = 'auth' | 'payment' | 'account' | 'room-design' | 'camera';

export const SENSITIVE_ROUTES = [
  // `/**` covers the path and everything under it, so a new screen in these
  // sections is private from the day it lands.
  { path: '/account/sign-in', reason: 'auth' },
  { path: '/account/sign-up', reason: 'auth' },
  { path: '/account/verify-email', reason: 'auth' },
  { path: '/account/forgot-password', reason: 'auth' },
  { path: '/account/reset-password', reason: 'auth' },
  { path: '/account/**', reason: 'account' },
  { path: '/admin/**', reason: 'account' },
  { path: '/checkout/**', reason: 'payment' },
  { path: '/studio-plus/**', reason: 'payment' },
  { path: '/gift-cards/**', reason: 'payment' },
  { path: '/find-order', reason: 'account' },
  { path: '/settings/**', reason: 'account' },
  { path: '/orders/**', reason: 'account' },
  { path: '/track/**', reason: 'account' },
  { path: '/returns/**', reason: 'account' },
  { path: '/inbox/**', reason: 'account' },
  { path: '/quotes/**', reason: 'account' },
  { path: '/consultations/[id]/call', reason: 'camera' },
  { path: '/consultations/**', reason: 'account' },
  { path: '/spaces/**', reason: 'room-design' },
  { path: '/products/[slug]/configure', reason: 'room-design' },
  { path: '/products/[slug]/ar', reason: 'camera' },
  { path: '/immersive/**', reason: 'camera' },
] as const satisfies readonly { readonly path: `/${string}`; readonly reason: SensitiveReason }[];

export type SensitiveRoutePath = (typeof SENSITIVE_ROUTES)[number]['path'];

function segments(path: string): string[] {
  return path.split('/').filter(Boolean);
}

/**
 * The reason a concrete path (`/orders/123`) is sensitive, or undefined. The
 * first matching entry wins. Route groups such as `(tabs)` are ignored, so
 * expo-router segments match too.
 */
export function sensitiveReason(path: string): SensitiveReason | undefined {
  const actual = segments(path.split(/[?#]/, 1)[0] ?? '').filter((s) => !/^\(.*\)$/.test(s));
  for (const route of SENSITIVE_ROUTES) {
    const pattern = segments(route.path);
    const subtree = pattern[pattern.length - 1] === '**';
    const fixed = subtree ? pattern.slice(0, -1) : pattern;
    if (subtree ? actual.length < fixed.length : actual.length !== fixed.length) continue;
    if (fixed.every((part, i) => /^\[.+\]$/.test(part) || part === actual[i])) return route.reason;
  }
  return undefined;
}
