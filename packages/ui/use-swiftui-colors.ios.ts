import { swiftUIColors, type Scheme } from '@acme/theme';
import { useUniwind } from 'uniwind';
import { schemeOf } from './material-theme.ts';

/**
 * The SwiftUI colour roles for the scheme the subtree is showing. The scheme
 * is Uniwind's, as on Android (`material-host.android.tsx`): outside a scope
 * it is the system scheme, since the app follows the system (W1 decision 12)
 * and never calls `Uniwind.setTheme`; inside a `NightScope` it is dark, so a
 * SwiftUI control on a night facade draws its dark scheme on a light page.
 */
export function useSwiftUIColors(): { scheme: Scheme; colors: ReturnType<typeof swiftUIColors> } {
  const scheme = schemeOf(useUniwind().theme);
  return { scheme, colors: swiftUIColors(scheme) };
}
