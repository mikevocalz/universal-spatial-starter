'use client';
import { useUniwind } from 'uniwind';
import { Host, isDynamicColorAvailable, type HostProps } from '@expo/ui/jetpack-compose';
import { composeColorOverrides, schemeOf } from './material-theme.ts';

// Both schemes resolved once: dynamic colour availability is fixed for the process.
const OVERRIDES = {
  light: composeColorOverrides('light', isDynamicColorAvailable),
  dark: composeColorOverrides('dark', isDynamicColorAvailable),
};

/**
 * The Compose `Host` every kit control on Android renders in. It themes its
 * children with the wallpaper palette on Android 12 and up, or with the
 * ATELIER Material 3 roles (`MATERIAL_ROLES`, packages/theme/native-roles.ts)
 * where dynamic colour is missing. Controls inside take their colours from
 * that theme rather than from props, so dynamic colour reaches them too.
 *
 * The scheme is Uniwind's, not the bare system one: it follows the system
 * (W1 decision 12) and also honours a `NightScope`, so a control inside a
 * night facade draws its dark scheme on a light page.
 *
 * Imported from `@expo/ui/jetpack-compose` because the universal `Host` type
 * has no `colorOverrides` (`build/universal/Host/types.d.ts`); on Android the
 * universal `Host` is this same component (`src/universal/Host/index.android.tsx`).
 */
export function MaterialHost(props: HostProps) {
  const scheme = schemeOf(useUniwind().theme);
  return <Host colorScheme={scheme} colorOverrides={OVERRIDES[scheme]} {...props} />;
}
