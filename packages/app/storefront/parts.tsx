'use client';
import { startTransition, useActionState, useEffect } from 'react';
import { Link } from 'solito/link';
import { Pressable, Text, View } from '@acme/ui/tw';
import { Photo } from '@acme/ui/Photo';
import { swatchImage } from '@acme/assets/images';
import { useBagStore } from './bag-store.ts';
import { bagCopy } from './copy/bag.ts';
import { productCopy } from './copy/product.ts';
import type { Product } from './catalog.ts';
import type { Material } from './materials.ts';
import { formatMoney, type Money } from './money.ts';
import type { BagLineInput, BagQuote } from './quote.ts';

/** A server action that prices the bag. The page passes it in; the client never prices. */
export type QuoteAction = (previous: BagQuote, lines: readonly BagLineInput[]) => Promise<BagQuote>;

export const EMPTY_QUOTE: BagQuote = { lines: [], count: 0, subtotal: { amount: 0, currency: 'USD' } };

/** Rehydrates the session bag once on the client; the server render is always empty. */
export function useHydratedBag() {
  useEffect(() => {
    void useBagStore.persist.rehydrate();
  }, []);
  return useBagStore((s) => s.lines);
}

export function useBagCount(): number {
  const lines = useHydratedBag();
  return lines.reduce((n, l) => n + l.quantity, 0);
}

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

export const pieceCount = (n: number) => (n === 1 ? bagCopy.countOne : bagCopy.countMany(n));

/** Prices are set in tabular lining figures so a column of them aligns. */
export function Price({ money, from, className }: { money: Money; from?: boolean; className?: string }) {
  return (
    <Text className={`tabular-nums lining-nums ${className ?? ''}`}>
      {from ? `${productCopy.fromPrefix} ` : ''}
      {formatMoney(money)}
    </Text>
  );
}

/**
 * One material choice. A 44pt target holding the swatch photograph; selection
 * is a 2pt accent ring outside a 2pt ground gap, so it reads on any cloth.
 */
export function SwatchButton({
  material,
  selected,
  onSelect,
  size = 'md',
  shape = 'round',
}: {
  material: Material;
  selected: boolean;
  onSelect: () => void;
  size?: 'md' | 'lg';
  shape?: 'round' | 'square';
}) {
  const box = size === 'lg' ? 'h-16 w-16' : 'h-11 w-11';
  const round = shape === 'round' ? 'rounded-full' : '';
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-label={material.name}
      onPress={onSelect}
      className={`${box} ${round} items-center justify-center border-2 p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${selected ? 'border-accent' : 'border-transparent hover:border-border'}`}
    >
      <Photo image={swatchImage(material.id)} alt="" className={`h-full w-full ${round}`} sizes="64px" />
    </Pressable>
  );
}

export function QuantityStepper({ quantity, onChange, label }: { quantity: number; onChange: (next: number) => void; label: string }) {
  const step = 'h-11 w-11 items-center justify-center border border-border text-text hover:bg-surface-sunken focus-visible:outline-2 focus-visible:outline-focus disabled:opacity-40';
  return (
    <View role="group" aria-label={`${bagCopy.quantityLabel}, ${label}`} className="flex-row items-center">
      <Pressable role="button" aria-label={`${bagCopy.decrease}: ${label}`} disabled={quantity <= 1} onPress={() => onChange(quantity - 1)} className={step}>
        <Text aria-hidden className="text-lg text-text">{'−'}</Text>
      </Pressable>
      <Text aria-live="polite" className="w-10 text-center tabular-nums text-base text-text">{quantity}</Text>
      <Pressable role="button" aria-label={`${bagCopy.increase}: ${label}`} onPress={() => onChange(quantity + 1)} className={step}>
        <Text aria-hidden className="text-lg text-text">+</Text>
      </Pressable>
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
