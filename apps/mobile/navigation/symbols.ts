import type { AndroidSymbol, SFSymbol } from 'expo-symbols';
import { NAV_SYMBOLS } from '@acme/app/navigation/nav-symbols';

/**
 * Typecheck gate: every registry symbol is a real SF Symbol and Material
 * Symbols name in the installed expo-symbols (58.0.5). `@acme/app` cannot
 * import expo-symbols (web and Node load it), so the check lives here.
 */
export const CHECKED_NAV_SYMBOLS = NAV_SYMBOLS satisfies Readonly<Record<string, { readonly sf: SFSymbol; readonly md: AndroidSymbol }>>;
