'use client';
import { useInstanceStore, useStore } from '@acme/ui';
import { useBagStore } from '../../../storefront/bag-store';
import type { Product } from '../../../storefront/catalog';
import type { MaterialId } from '../../../storefront/materials';

/** The buy box's state: the selected material and whether this visit added it to the bag. */
export function useProductChoice(product: Product) {
  const store = useInstanceStore<{ material: MaterialId | undefined; added: boolean }>(() => ({ material: product.materials[0]?.id, added: false }));
  const material = useStore(store, (s) => s.material);
  const added = useStore(store, (s) => s.added);
  const add = useBagStore((s) => s.add);
  return {
    material,
    added,
    select: (id: MaterialId) => store.setState({ material: id, added: false }),
    addToBag: () => {
      if (!material) return;
      add(product.slug, material);
      store.setState({ added: true });
    },
  };
}
