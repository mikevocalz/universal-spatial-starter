// User theme override — web. An inline script in apps/web/app/Document.tsx
// reads the cookie before paint and sets <html data-theme=...>, so there is
// no flash despite it being client-side.
export type ThemePreference = 'light' | 'dark' | 'system';

export const THEME_COOKIE = 'app-theme';

export function setThemePreference(pref: ThemePreference) {
  const root = document.documentElement;
  // Storefront documents default to system; keep the selected override across visits.
  root.setAttribute('data-theme', pref);
  document.cookie = `${THEME_COOKIE}=${pref}; path=/; max-age=31536000; samesite=lax`;
}
