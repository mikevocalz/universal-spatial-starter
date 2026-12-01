import type { ImageURISource } from 'react-native';
import type { CHECKED_NAV_SYMBOLS } from './symbols';

type NavigationSymbol = (typeof CHECKED_NAV_SYMBOLS)[keyof typeof CHECKED_NAV_SYMBOLS]['md'];

/**
 * Use the vectors already compiled into atelier-navigation (covered by
 * native-nav.test.ts). Expo Router's Android Stack.Toolbar.Button accepts an
 * image source, not a symbol name; Expo UI resolves bare drawable names.
 */
export function materialToolbarSource(symbol: NavigationSymbol): ImageURISource {
  return { uri: `atelier_symbol_${symbol}` };
}
