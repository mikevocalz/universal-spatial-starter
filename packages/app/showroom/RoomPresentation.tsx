import type { ReactNode } from 'react';
import type { ShowroomRoom } from './model';

/** The web showroom keeps the inline model viewer, not the native full-room presentation. */
export function RoomPresentation({ children }: { room: ShowroomRoom; children: (controls: ReactNode) => ReactNode }) {
  return children(null);
}
