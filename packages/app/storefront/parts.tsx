'use client';
import { startTransition, useActionState, useEffect } from 'react';
import { Link } from 'solito/link';
import { IconButton } from '@acme/ui';
import { Pressable, Text, View } from '@acme/ui/tw';
import { useBagStore } from './bag-store.ts';
import { pieceCount, useBagCount, useHydratedBag } from './bag-count.ts';
import { bagCopy } from './copy/bag.ts';
import { productCopy } from './copy/product.ts';
import type { Product } from './catalog.ts';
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

export function QuantityStepper({ quantity, onChange, label }: { quantity: number; onChange: (next: number) => void; label: string }) {
  return (
    <View role="group" aria-label={`${bagCopy.quantityLabel}, ${label}`} className="flex-row items-center gap-1">
      <IconButton
        variant="outline"
        aria-label={`${bagCopy.decrease}: ${label}`}
        disabled={quantity <= 1}
        onPress={() => onChange(quantity - 1)}
        icon={<Text aria-hidden className="text-lg text-text">{'−'}</Text>}
      />
      <Text aria-live="polite" className="w-10 text-center font-sans tabular-nums lining-nums text-base text-text">{quantity}</Text>
      <IconButton variant="outline" aria-label={`${bagCopy.increase}: ${label}`} onPress={() => onChange(quantity + 1)} icon={<Text aria-hidden className="text-lg text-text">+</Text>} />
    </View>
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

export interface DirectionLinks {
  home: string;
  bag: string;
  product: (slug: Product['slug']) => string;
}

export const directionLinks = (base: string): DirectionLinks => ({
  home: base,
  bag: `${base}/bag`,
  product: (slug) => `${base}/products/${slug}`,
});
