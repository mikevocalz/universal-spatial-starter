'use client';
import dynamic from 'next/dynamic';

// Most sessions never see this card: it renders only for organization owners,
// below the fold. Load the card without the settings view or its controls.
export const SquareAccountEntryLazy = dynamic(
  () => import('./SquareAccountEntry').then((m) => m.SquareAccountEntry),
  { ssr: false },
);
