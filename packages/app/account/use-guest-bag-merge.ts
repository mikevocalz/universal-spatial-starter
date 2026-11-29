'use client';
import { useEffect } from 'react';
import { useBagStore } from '../storefront/bag-store.ts';
import { auth, bagMergeTransport } from './auth-client';
import { bagActionFor, createGuestBagMerger } from './guest-bag-merge.ts';

const mergeOnce = createGuestBagMerger(bagMergeTransport);

/**
 * Mount once, in the shell. When a person signs in with a guest bag on the
 * device, its lines go to the merge endpoint once, and the reply's account
 * bag replaces them (CONTRACT.md: "the client then clears its guest bag").
 * Signing out empties the bag, since it now belongs to the account.
 *
 * Adding to the bag while signed in stays local until W6 syncs the bag both
 * ways; the merge never posts those lines, because the bag already has an owner.
 * A failed merge keeps the guest bag and tries again on the next sign-in or
 * app start. It never blocks sign-in.
 */
export function useGuestBagMergeOnSignIn(): void {
  const session = auth().useSession();
  const userId = session.user?.id ?? null;
  const pending = session.isPending;

  useEffect(() => {
    if (pending) return;
    let live = true;
    // On web the bag rehydrates from session storage after mount; read it once that is done.
    void Promise.resolve(useBagStore.persist?.rehydrate?.()).then(() => {
      if (!live) return;
      const { lines, owner } = useBagStore.getState();
      const action = bagActionFor(userId, owner, lines.length);
      if (action === 'clear') useBagStore.getState().clear();
      if (action !== 'merge' || userId === null) return;
      const run = mergeOnce(userId, lines);
      if (!run) return;
      void run.then((outcome) => {
        if (outcome.kind === 'merged') useBagStore.getState().adoptAccountBag(userId, outcome.bag);
        else if (outcome.kind === 'failed') console.warn(`[bag] guest bag merge failed after ${outcome.attempts} attempts (status ${outcome.status})`);
      });
    });
    return () => {
      live = false;
    };
  }, [pending, userId]);
}

/** The hook as an element, so a shell can mount it without its own render reading the session. */
export function GuestBagMerge(): null {
  useGuestBagMergeOnSignIn();
  return null;
}
