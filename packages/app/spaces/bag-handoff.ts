// "Add this room to bag" and the AR screen's "Add to bag" both end here.
//
// main has no @acme/commerce yet: PR #75 (M5) is building it, and the M6
// lane wires a room's lines into the Medusa cart. Until then the sink is the
// bag store main ships (storefront/bag-store.ts), which holds piece and
// material only and is priced on the server (law 9). M6 replaces the sink
// with one call: `setRoomBagSink(medusaSink)`. Neither screen changes.
import { useBagStore } from '../storefront/bag-store.ts';
import { MAX_QUANTITY } from '../storefront/quote.ts';
import type { RoomBagLine } from './room.ts';

export interface RoomBagOutcome {
  /** Pieces added (a line of two counts two). */
  readonly added: number;
  /** Lines the bag refused, with the reason, e.g. an out-of-stock variant. */
  readonly refused: readonly { readonly line: RoomBagLine; readonly reason: string }[];
}

/** What a bag implementation provides. Sends choices, never prices. */
export interface RoomBagSink {
  add(lines: readonly RoomBagLine[]): Promise<RoomBagOutcome>;
}

/** main's bag store: one `add` per piece, capped by the store's own per-line limit. */
export const localBagSink: RoomBagSink = {
  add(lines) {
    const held = (handle: string, material: string) =>
      useBagStore.getState().lines.find((l) => l.slug === handle && l.material === material)?.quantity ?? 0;
    let added = 0;
    const refused: { line: RoomBagLine; reason: string }[] = [];
    for (const line of lines) {
      const before = held(line.handle, line.materialKey);
      for (let i = 0; i < line.quantity; i++) useBagStore.getState().add(line.handle, line.materialKey);
      const gained = held(line.handle, line.materialKey) - before;
      added += gained;
      if (gained < line.quantity) refused.push({ line, reason: `The bag holds at most ${MAX_QUANTITY} of one piece in one material.` });
    }
    return Promise.resolve({ added, refused });
  },
};

let sink: RoomBagSink = localBagSink;

/** M6 installs the Medusa cart here, once, at app start. */
export function setRoomBagSink(next: RoomBagSink): void {
  sink = next;
}

export function addLinesToBag(lines: readonly RoomBagLine[]): Promise<RoomBagOutcome> {
  return sink.add(lines);
}
