// A counter the room list watches. Native stacks keep the Spaces list mounted
// under the editor, so a save or delete bumps it and the list reads again.
import { create } from 'zustand';

export const useRoomsChanged = create<{ readonly version: number }>(() => ({ version: 0 }));

export function roomsChanged(): void {
  useRoomsChanged.setState((s) => ({ version: s.version + 1 }));
}
