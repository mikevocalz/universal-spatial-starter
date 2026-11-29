'use server';
import { quoteBag, type BagLineInput, type BagQuote } from '@acme/app/storefront/quote';

/** Prices the bag on the server from the client's choices (law 9). */
export async function quoteBagAction(_previous: BagQuote, lines: readonly BagLineInput[]): Promise<BagQuote> {
  const safe = Array.isArray(lines) ? lines.slice(0, 50) : [];
  return quoteBag(
    safe.map((line) => ({ slug: String(line?.slug ?? ''), material: String(line?.material ?? ''), quantity: Number(line?.quantity) })),
  );
}
