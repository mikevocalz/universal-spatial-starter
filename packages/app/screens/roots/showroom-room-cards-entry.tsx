'use client';

import { lazy } from 'react';

export const ShowroomRoomCards = lazy(() =>
  import('./ShowroomRoomCards').then(({ ShowroomRoomCards }) => ({ default: ShowroomRoomCards })),
);
