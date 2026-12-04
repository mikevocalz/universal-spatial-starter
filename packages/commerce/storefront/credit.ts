/**
 * Reads the gift cards and store credit on a cart. It lives apart from
 * client.ts so a screen can show them without pulling the Medusa JS SDK into
 * its first load (the SDK loads on demand through bag.ts).
 */

/** A gift card or store credit on the bag, as Medusa's cart credit line carries it. */
export interface CartCredit {
  readonly id: string;
  readonly amount: number;
  readonly reference_id: string;
  readonly kind: 'gift_card' | 'store_credit';
  readonly last4: string | null;
}

/** The gift cards and store credit on a cart (credit lines with reference "store-credit", apps/medusa/src/store-credit.ts). */
export function cartCredits(cart: object | null | undefined): CartCredit[] {
  // Medusa's StoreCart type (HttpTypes 2.23) does not declare credit_lines, though the Store API returns them when asked.
  const lines = ((cart as { credit_lines?: unknown } | null | undefined)?.credit_lines ?? []) as readonly { id: string; amount: number | string; reference?: string | null; reference_id?: string | null; metadata?: Record<string, unknown> | null }[];
  return lines
    .filter((l) => l.reference === 'store-credit' && l.reference_id)
    .map((l) => ({
      id: l.id,
      amount: Number(l.amount),
      reference_id: l.reference_id!,
      kind: l.metadata?.kind === 'store_credit' ? 'store_credit' : 'gift_card',
      last4: typeof l.metadata?.last4 === 'string' ? l.metadata.last4 : null,
    }));
}
