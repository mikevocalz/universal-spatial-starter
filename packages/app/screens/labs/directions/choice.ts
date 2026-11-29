'use client';
import { useEffect } from 'react';
import { useInstanceStore, useStore } from '@acme/ui';
import { useBagStore } from '../../../storefront/bag-store';
import type { Product } from '../../../storefront/catalog';
import { currentMaterialParam, replaceMaterialParam } from '../../../storefront/material-param';
import type { MaterialId } from '../../../storefront/materials';

/**
 * The buy box's state: the selected material and whether this visit added it
 * to the bag. The first material is the photographed one and the default; a
 * `?material=` in the web URL (from a home filter, a bag line or a shared
 * link) overrides it after mount, and each choice is written back to the URL.
 */
export function useProductChoice(product: Product) {
  const store = useInstanceStore<{ material: MaterialId | undefined; added: boolean }>(() => ({ material: product.materials[0]?.id, added: false }));
  const material = useStore(store, (s) => s.material);
  const added = useStore(store, (s) => s.added);
  const add = useBagStore((s) => s.add);
  useEffect(() => {
    const fromUrl = currentMaterialParam(product.materials.map((m) => m.id));
    if (fromUrl) store.setState({ material: fromUrl });
  }, [product, store]);
  return {
    material,
    added,
    select: (id: MaterialId) => {
      store.setState({ material: id, added: false });
      replaceMaterialParam(id);
    },
    addToBag: () => {
      if (!material) return;
      add(product.slug, material);
      store.setState({ added: true });
    },
  };
}
