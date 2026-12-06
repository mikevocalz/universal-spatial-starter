// User theme override, web. apps/web/app/Document.tsx runs THEME_BOOTSTRAP as
// a classic script in <head>: it reads the cookie while the HTML is parsed and
// sets <html data-theme=...> before first paint, so the static pages need no
// request-time cookie read and show no flash.
export type ThemePreference = 'light' | 'dark' | 'system';

export const THEME_COOKIE = 'app-theme';

/** The code Document.tsx runs before first paint. Plain ES5: it runs before any polyfill. */
export const THEME_BOOTSTRAP =
  `try{var m=document.cookie.match(/(?:^|;\\s*)${THEME_COOKIE}=(light|dark|system)(?:;|$)/);` +
  "if(m)document.documentElement.setAttribute('data-theme',m[1]);}catch(e){}";

export function setThemePreference(pref: ThemePreference) {
  const root = document.documentElement;
  // Storefront documents open on the walnut board; keep the selected override across visits.
  root.setAttribute('data-theme', pref);
  document.cookie = `${THEME_COOKIE}=${pref}; path=/; max-age=31536000; samesite=lax`;
}
