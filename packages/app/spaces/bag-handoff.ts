// "Add this room to bag", and "Add to bag" on the configurator and AR
// screens, end here.
//
// M5 (#75) made the bag a Medusa cart of variants (storefront/bag.ts). A
// room or a material choice becomes variants only through the material
// mapping the M6 lane owns, together with `addRoomToBag(roomId)` in
// @acme/commerce. Until M6 installs its sink at app start, there is none:
// the screens hide their bag buttons rather than report an add the bag
// never shows. M6's install is one call:
//
//   setRoomBagSink({ addRoom: addRoomToBag, addPiece: ... });
import { create } from 'zustand';
import type { RoomBagLine } from './room.ts';

export interface RoomBagOutcome {
  /** Pieces added (a line of two counts two). */
  readonly added: number;
  /** Lines the bag refused, with the reason, e.g. an out-of-stock variant. */
  readonly refused: readonly { readonly line: RoomBagLine; readonly reason: string }[];
}

/** What the commerce lane provides. Sends ids and choices, never prices (law 9). */
export interface RoomBagSink {
  /** A saved room, every piece in its chosen material: `addRoomToBag(roomId)` in @acme/commerce. */
  addRoom(roomId: string): Promise<RoomBagOutcome>;
  /** One piece in one material, from the configurator or AR. */
  addPiece(line: RoomBagLine): Promise<RoomBagOutcome>;
}

const useSink = create<{ readonly sink: RoomBagSink | null }>(() => ({ sink: null }));

export function setRoomBagSink(sink: RoomBagSink | null): void {
  useSink.setState({ sink });
}

/** Whether a bag can take rooms and pieces on this build. */
export function useRoomBagAvailable(): boolean {
  return useSink((s) => s.sink !== null);
}

function current(): RoomBagSink {
  const { sink } = useSink.getState();
  if (!sink) throw new Error('No room bag sink is installed.');
  return sink;
}

export function addRoomToBag(roomId: string): Promise<RoomBagOutcome> {
  return current().addRoom(roomId);
}

export function addPieceToBag(line: RoomBagLine): Promise<RoomBagOutcome> {
  return current().addPiece(line);
}
