'use client';
import { startTransition, useActionState, useEffect } from 'react';
import { Link } from 'solito/link';
import { Text, View } from '@acme/ui/tw';
import { useBagStore } from './bag-store.ts';
import { pieceCount, useBagCount, useHydratedBag } from './bag-count.ts';
import { bagCopy } from './copy/bag.ts';
import { productCopy } from './copy/product.ts';
import { formatMoney, type Money } from './money.ts';
import type { BagLineInput, BagQuote } from './quote.ts';

/** A server action that prices the bag. The page passes it in; the client never prices. */
export type QuoteAction = (previous: BagQuote, lines: readonly BagLineInput[]) => Promise<BagQuote>;

export const EMPTY_QUOTE: BagQuote = { lines: [], count: 0, subtotal: { amount: 0, currency: 'USD' } };

/** Re-prices on the server whenever the bag's choices change. */
export function useBagQuote(action: QuoteAction): { quote: BagQuote; pending: boolean; hydrated: boolean } {
  const lines = useHydratedBag();
  const hydrated = useBagStore.persist.hasHydrated();
  const [quote, dispatch, pending] = useActionState(action, EMPTY_QUOTE);
  useEffect(() => {
    startTransition(() => dispatch(lines));
  }, [lines, dispatch]);
  return { quote, pending, hydrated };
}

/** Prices are set in tabular lining figures so a column of them aligns. */
export function Price({ money, from, className }: { money: Money; from?: boolean; className?: string }) {
  return (
    <Text className={`tabular-nums lining-nums ${className ?? ''}`}>
      {from ? `${productCopy.fromPrefix} ` : ''}
      {formatMoney(money)}
    </Text>
  );
}

/** The bag link every direction's header carries, with the live piece count. */
export function BagLink({ href, className, labelClassName }: { href: string; className?: string; labelClassName?: string }) {
  const count = useBagCount();
  return (
    <Link href={href}>
      <View aria-label={`${bagCopy.heading}, ${pieceCount(count)}`} className={`min-h-11 flex-row items-center gap-2 px-2 ${className ?? ''}`}>
        <Text className={labelClassName}>{bagCopy.heading.replace('Your ', '')}</Text>
        <Text className={`tabular-nums ${labelClassName ?? ''}`}>({count})</Text>
      </View>
    </Link>
  );
}

export { directionLinks, type DirectionLinks } from './direction-links';
