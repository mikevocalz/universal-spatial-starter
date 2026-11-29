// The part of RootThemeSync that does not need React, so node:test covers it.
//
// NYC-MON's console called `useTheme().setTheme('auto')`. In
// @payloadcms/ui 4.0.0-beta.12 `useTheme()` reads the nearest
// `ThemeProvider`, whose `setTheme` takes only 'light' | 'dark' and never
// touches `<html>`; 'auto' moved to `useRootTheme()`, the one provider that
// writes the theme cookie and `html[data-theme]`. Separately, the root
// provider resolves 'auto' from `prefers-color-scheme` once, on mount, and
// does not listen for changes, so a panel left open kept the scheme the OS
// had when it loaded.

/** The slice of `useRootTheme()` this module uses. */
export interface RootThemeControl {
  autoMode: boolean;
  setTheme: (theme: 'auto' | 'dark' | 'light') => void;
}

/** The slice of `MediaQueryList` this module uses. */
export interface SchemeQuery {
  addEventListener: (type: 'change', listener: () => void) => void;
  removeEventListener: (type: 'change', listener: () => void) => void;
}

export const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

/**
 * While the root theme is in auto mode, re-resolves it whenever the system
 * scheme changes. An explicit light or dark choice (the account page's theme
 * toggle) is left alone. Returns the unsubscribe function.
 */
export function followSystemScheme(root: RootThemeControl, query: SchemeQuery | undefined): () => void {
  if (!root.autoMode || query === undefined) return () => {};
  const onChange = () => root.setTheme('auto');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
