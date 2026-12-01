'use client';
import { useMemo } from 'react';
// Image is used only for its static resolveAssetSource (a Metro asset id to a URI), never rendered.
// eslint-disable-next-line no-restricted-imports
import { Image } from 'react-native';
import { slotTexturesForVariant } from '@acme/commerce/storefront/spatial';
import { imageByKey } from '@acme/assets/images';
import { useInstanceStore, useStore } from '@acme/ui';
import { useMaterialSwap } from '@acme/ui/motion-recipes';
import type { ViroCloth } from '@acme/spatial/product-model';
import type { ImageRef, MaterialMapping } from './model';
import { variantOptionsFor, type VariantView } from '../storefront/product-detail';

/** A tile's address for a 3D scene to fetch: the CDN file, else the bundled copy's URL on this platform. */
export function tileUrl(mapping: MaterialMapping): string | null {
  if (mapping.swatchUrl) return mapping.swatchUrl;
  const ref: ImageRef | null = mapping.swatch;
  if (ref?.kind !== 'bundled') return null;
  const src = imageByKey(ref.key).src;
  // Native: a Metro asset id, resolved to the packager or embedded file URI.
  return typeof src === 'number' ? (Image.resolveAssetSource(src)?.uri ?? null) : src.src;
}

/**
 * The picked variant's cloth for the Viro model viewer, with its crossfade on
 * the material-blend beat (motion-recipes `useMaterialSwap`). The scene reports
 * each cloth once the model names its materials; that restarts the fade, and
 * the scene writes `mix()` to the blend uniform every frame.
 */
export function useModelCloth(mappings: readonly MaterialMapping[], variant: VariantView | null): ViroCloth {
  const store = useInstanceStore(() => ({ shown: '' }));
  const shown = useStore(store, (s) => s.shown);
  const swap = useMaterialSwap(shown);
  const slots = useMemo(() => slotTexturesForVariant(mappings, variantOptionsFor(variant), tileUrl), [mappings, variant]);
  return useMemo(
    () => ({ slots, mix: swap.mix, clothKey: shown, onCloth: (next: string) => store.setState({ shown: next }) }),
    [slots, swap.mix, shown, store],
  );
}
