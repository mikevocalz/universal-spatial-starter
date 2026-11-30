import type { ShowroomScenePiece } from './ShowroomScene';

/** Web has no headset runtime here; the Showroom shows each piece in the inline 3D viewer instead. */
export function canEnterShowroom(): boolean {
  return false;
}

export function ShowroomImmersive(_props: { pieces: readonly ShowroomScenePiece[]; onExit: () => void }) {
  return null;
}
