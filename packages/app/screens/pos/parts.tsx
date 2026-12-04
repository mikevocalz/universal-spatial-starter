import type { ReactNode } from 'react';
import { useWindowDimensions } from 'react-native';
import type { MoneyMinor } from '@acme/commerce/square-pos';
import { formatMoney } from '@acme/commerce/square-pos/copy';
import type { RegisterState } from '@acme/commerce/square-pos/register-store';
import { H2, Text } from '@acme/ui/tw';

/** From this width the catalog and the cart sit side by side. */
export const WIDE_BREAKPOINT = 768;

export function useWide(): boolean {
  return useWindowDimensions().width >= WIDE_BREAKPOINT;
}

export function PanelHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <H2 id={id} className="my-0 font-display text-xl font-semibold text-text">
      {children}
    </H2>
  );
}

/** An amount from the server, in tabular figures so columns line up. */
export function Amount({ value, strong = false }: { value: MoneyMinor; strong?: boolean }) {
  return (
    <Text selectable className={`font-sans tabular-nums text-text ${strong ? 'text-2xl font-semibold' : 'text-base'}`}>
      {formatMoney(value)}
    </Text>
  );
}

/** A discount printed as money taken off, with a minus sign; zero stays zero. */
export function asDeduction(value: MoneyMinor): MoneyMinor {
  return { ...value, amount: value.amount === 0 ? 0 : -Math.abs(value.amount) };
}

/**
 * The store currency, from whatever Medusa has answered so far: the cart,
 * the register session or a priced catalog item. Null before any of them
 * arrived; the capabilities answer carries no currency.
 */
export function storeCurrency(state: Pick<RegisterState, 'cart' | 'session' | 'variants'>): string | null {
  return state.cart?.currency ?? state.session?.opening_float.currency ?? state.variants.find((variant) => variant.price)?.price?.currency ?? null;
}

export function variantName(variant: { product_title: string; variant_title: string | null }): string {
  return variant.variant_title ? `${variant.product_title}, ${variant.variant_title}` : variant.product_title;
}
