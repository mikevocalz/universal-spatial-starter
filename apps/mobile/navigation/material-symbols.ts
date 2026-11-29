import { useEffect } from 'react';
import { Platform, type ImageSourcePropType } from 'react-native';
import { unstable_getMaterialSymbolSourceAsync, type AndroidSymbol } from 'expo-symbols';
import { useShallow } from 'zustand/react/shallow';
import { create } from 'zustand';

const useSources = create<Record<string, ImageSourcePropType | null>>(() => ({}));
const requested = new Set<string>();

/**
 * Material Symbols as image sources, for header toolbar buttons: on Android
 * `Stack.Toolbar.Button` takes only an image source
 * (StackToolbarButton/types.d.ts:89, "On Android, only image source is
 * supported"), and expo-symbols renders one
 * (`unstable_getMaterialSymbolSourceAsync`, build/materialImageSource.d.ts).
 * Each entry is `undefined` until it resolves, and always on other platforms,
 * which draw SF Symbols.
 */
export function useMaterialSymbolSources(symbols: readonly AndroidSymbol[], color: string): readonly (ImageSourcePropType | undefined)[] {
  const keys = symbols.map((symbol) => `${symbol}:${color}`);
  const sources = useSources(useShallow((s) => keys.map((key) => s[key] ?? undefined)));
  const joined = keys.join('|');
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    for (const symbol of symbols) {
      const key = `${symbol}:${color}`;
      if (requested.has(key)) continue;
      requested.add(key);
      void unstable_getMaterialSymbolSourceAsync(symbol, 24, color).then((image) => useSources.setState({ [key]: image }));
    }
    // `joined` stands for `symbols` and `color`, which callers rebuild every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [joined]);
  return sources;
}
