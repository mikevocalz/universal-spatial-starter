'use client';
// Payload admin provider (`admin.components.providers` in payload.config.ts).
// Keeps the panel's theme on the system scheme while the root theme is in
// auto mode; see root-theme.ts for what was broken.
import { useRootTheme } from '@payloadcms/ui';
import { type ReactNode, useEffect } from 'react';
import { DARK_SCHEME_QUERY, followSystemScheme } from './root-theme.ts';

export function RootThemeSync({ children }: { children?: ReactNode }) {
  const { autoMode, setTheme } = useRootTheme();
  useEffect(
    () => followSystemScheme({ autoMode, setTheme }, typeof window.matchMedia === 'function' ? window.matchMedia(DARK_SCHEME_QUERY) : undefined),
    [autoMode, setTheme],
  );
  return children;
}
