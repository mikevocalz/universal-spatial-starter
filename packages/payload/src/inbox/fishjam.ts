// Fishjam rooms and peer tokens for video consultations (W8,
// https://docs.fishjam.io). Tokens are minted here, on the server, only for
// the two people booked on a slot; the management token never leaves this
// module. FISHJAM_ID names the Fishjam app and is safe for clients to hold;
// FISHJAM_MANAGEMENT_TOKEN is server-only (src/env.ts refuses it under a
// public prefix).
import { FishjamClient, FishjamNotFoundException, PeerNotFoundException, RoomNotFoundException } from '@fishjam-cloud/js-server-sdk';
import { clean, type Env } from '../env.ts';

export interface FishjamEnv {
  fishjamId: string;
  managementToken: string;
}

/** Both values, or `undefined` when this deployment has no Fishjam account configured. */
export function readFishjamEnv(env: Env): FishjamEnv | undefined {
  const fishjamId = clean(env.FISHJAM_ID);
  const managementToken = clean(env.FISHJAM_MANAGEMENT_TOKEN);
  if (fishjamId === undefined || managementToken === undefined) return undefined;
  return { fishjamId, managementToken };
}

let cached: { key: string; client: FishjamClient } | undefined;
function client(env: FishjamEnv): FishjamClient {
  const key = `${env.fishjamId}\u0000${env.managementToken}`;
  if (cached?.key !== key) cached = { key, client: new FishjamClient({ fishjamId: env.fishjamId, managementToken: env.managementToken }) };
  return cached.client;
}

/**
 * A peer token for `name` in the slot's room. `roomId` is the room made on an
 * earlier join; a missing or expired room is replaced, and the caller stores
 * the id that comes back. `previousPeerId` is this person's peer from an
 * earlier join (a reload, a second device); it is removed first, so the room
 * holds at most one peer per participant and two in all.
 */
export async function joinConsultationRoom(
  env: FishjamEnv,
  input: { roomId: string | undefined; previousPeerId: string | undefined; name: string },
): Promise<{ roomId: string; peerId: string; peerToken: string }> {
  const fishjam = client(env);
  if (input.roomId !== undefined) {
    try {
      if (input.previousPeerId !== undefined) {
        await fishjam.deletePeer(input.roomId as never, input.previousPeerId as never).catch((error: unknown) => {
          if (!(error instanceof PeerNotFoundException) && !(error instanceof FishjamNotFoundException)) throw error;
        });
      }
      const { peer, peerToken } = await fishjam.createPeer(input.roomId as never, { metadata: { name: input.name } });
      return { roomId: input.roomId, peerId: String(peer.id), peerToken };
    } catch (error) {
      if (!(error instanceof RoomNotFoundException) && !(error instanceof FishjamNotFoundException)) throw error;
    }
  }
  const room = await fishjam.createRoom({ maxPeers: 2 });
  const { peer, peerToken } = await fishjam.createPeer(room.id, { metadata: { name: input.name } });
  return { roomId: String(room.id), peerId: String(peer.id), peerToken };
}

/** Closes a room when its consultation is cancelled. Best effort. */
export async function closeConsultationRoom(env: FishjamEnv, roomId: string): Promise<void> {
  await client(env).deleteRoom(roomId as never);
}
