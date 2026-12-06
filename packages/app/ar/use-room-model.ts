import { useEffect, useMemo } from 'react';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { mappingsForVariant } from '@acme/commerce/storefront/spatial';
import { contentOrigin } from '../content/origin';
import { variantOptionsFor, type ProductDetail, type VariantView } from '../storefront/product-detail';
import { authoredFinish } from '../configurator/authored-finish';
import { applyFinish } from './finish-glb';
import { finishFile } from './finish-file';

export function useRoomModel(detail: ProductDetail | null, variant: VariantView | null, enabled = true) {
  const source = detail?.content.model?.url;
  const tiles = useMemo(() => mappingsForVariant(detail?.content.materialMappings ?? [], variantOptionsFor(variant)).flatMap((mapping) => {
    const swatch = mapping.swatch;
    const url = mapping.swatchUrl || (swatch?.kind === 'bundled' && swatch.key.startsWith('swatches/')
      ? `${contentOrigin()}/api/material-tiles/${swatch.key.slice('swatches/'.length)}` : swatch?.kind === 'remote' ? swatch.url : null);
    const tint = detail && authoredFinish(detail.content.handle, mapping.slot, variant);
    return url || tint ? [{ slot: mapping.slot, url, tint }] : [];
  }), [detail, variant]);
  const tileSpec = JSON.stringify(tiles);
  const key = JSON.stringify([source, tileSpec]);
  const store = useInstanceStore(() => ({ key: '', url: '', failed: false, attempt: 0 }));
  const saved = useStore(store, (s) => s);
  useEffect(() => {
    const bindings: typeof tiles = JSON.parse(tileSpec);
    if (!source || !enabled || !bindings.length) return;
    const controller = new AbortController();
    let file: ReturnType<typeof finishFile> | undefined;
    async function read(url: string) {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) throw new Error('Model asset unavailable');
      return response.arrayBuffer();
    }
    async function prepare(url: string) {
      const [bytes, finishes] = await Promise.all([read(url), Promise.all(bindings.map(async (tile) => {
        if (tile.tint) return { slot: tile.slot, tint: tile.tint };
        if (!tile.url) throw new Error('Missing material texture');
        const bytes = await read(tile.url);
        const magic = new Uint8Array(bytes, 0, 4);
        const mime = magic[0] === 255 ? 'image/jpeg' : magic[0] === 137 ? 'image/png' : magic[0] === 82 ? 'image/webp' : null;
        if (!mime) throw new Error('Unsupported material image');
        return { slot: tile.slot, bytes, mime };
      }))]);
      if (controller.signal.aborted) return;
      file = finishFile(applyFinish(bytes, finishes));
      store.setState({ key, url: file.url, failed: false });
    }
    void prepare(source).catch(() => { if (!controller.signal.aborted) store.setState({ key, failed: true, url: '' }); });
    return () => { controller.abort(); file?.release(); };
  }, [enabled, key, source, store, tileSpec, saved.attempt]);
  return { retry: () => store.setState((s) => ({ failed: false, attempt: s.attempt + 1 })), url: tiles.length && enabled ? (saved.key === key ? saved.url : '') : source, failed: saved.key === key && saved.failed };
}
