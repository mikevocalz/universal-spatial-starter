// The fabric a shopper picked, shared by the product page, the configurator
// and AR placement through M6's `selectionStore`. The 3D views start from
// the product page's pick and write theirs back, so going back to the page
// shows the fabric last looked at.
import { selectionStore } from '@acme/commerce/storefront/selection-store';
import { defaultChoice, type ProductDetail, type VariantView } from './product-detail.ts';

/** The stored pick when it is still one of this product's variants, else the product page's default. */
export function initialChoice(detail: ProductDetail, requested?: string): Record<string, string> {
  const named = requested && detail.variants.find((v) => v.id === requested || v.optionValueIds.includes(requested) || Object.values(v.options).includes(requested));
  if (named) return { ...named.options };
  const stored = selectionStore.getState().byHandle[detail.content.handle];
  const variant = stored ? detail.variants.find((v) => v.id === stored.variantId) : undefined;
  return variant ? { ...variant.options } : defaultChoice(detail);
}

export function rememberChoice(handle: string, variant: VariantView | null): void {
  if (variant) selectionStore.getState().select(handle, { variantId: variant.id, options: variant.options, optionValueIds: variant.optionValueIds });
}

/** What the customer reads for a variant: its option labels, else Medusa's title. */
export function variantLabel(detail: ProductDetail, variant: VariantView | null): string | null {
  if (!variant) return null;
  const labels = detail.options.flatMap((o) => {
    const value = variant.options[o.id];
    const found = o.values.find((v) => v.value === value);
    return found ? [found.label] : value ? [value] : [];
  });
  return labels.length ? labels.join(', ') : variant.title || null;
}
