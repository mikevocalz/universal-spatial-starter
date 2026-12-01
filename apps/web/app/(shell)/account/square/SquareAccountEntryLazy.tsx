'use client';
import dynamic from 'next/dynamic';

// Most sessions never see this card: it renders only for organization owners,
// below the fold. The Square settings chain (dialog, sheet and scope UI) is
// heavy enough that it must not join the account tab's first load, so the
// client-only lazy boundary keeps it out of the server-rendered chunk graph.
export const SquareAccountEntryLazy = dynamic(
  () => import('./SquareSettings').then((m) => m.SquareAccountEntry),
  { ssr: false },
);
