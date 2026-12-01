'use client';

import { useSyncExternalStore } from 'react';

const DARK = '(prefers-color-scheme: dark)';
type EffectiveScheme = 'light' | 'dark';

export function resolveEffectiveScheme(preference: string | null, systemDark: boolean): EffectiveScheme {
  if (preference === 'light' || preference === 'dark') return preference;
  return systemDark ? 'dark' : 'light';
}

function readBrowserScheme(): EffectiveScheme {
  return resolveEffectiveScheme(
    document.documentElement.getAttribute('data-theme'),
    typeof window.matchMedia === 'function' && window.matchMedia(DARK).matches,
  );
}

function watchBrowserScheme(onChange: () => void) {
  const system = typeof window.matchMedia === 'function' ? window.matchMedia(DARK) : undefined;
  const html = typeof MutationObserver === 'undefined' ? undefined : new MutationObserver(onChange);
  html?.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  system?.addEventListener?.('change', onChange);
  return () => {
    html?.disconnect();
    system?.removeEventListener?.('change', onChange);
  };
}

const readServerScheme = (): EffectiveScheme => 'light';

/** Web-only JS colors follow the same explicit/system scheme as light-dark() in CSS. */
export function useEffectiveScheme(): EffectiveScheme {
  return useSyncExternalStore(watchBrowserScheme, readBrowserScheme, readServerScheme);
}
