'use client';
import { KitIconButton as IconButton } from '@acme/ui/KitIconButton';
import { Text, View } from '@acme/ui/tw';
import { bagCopy } from './copy/bag.ts';

/** Keep bag-only controls off storefront pages that only render prices or links. */
export function QuantityStepper({ quantity, onChange, label, max }: { quantity: number; onChange: (next: number) => void; label: string; max?: number }) {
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
      <IconButton variant="outline" aria-label={`${bagCopy.increase}: ${label}`} disabled={max !== undefined && quantity >= max} onPress={() => onChange(quantity + 1)} icon={<Text aria-hidden className="text-lg text-text">+</Text>} />
    </View>
  );
}
