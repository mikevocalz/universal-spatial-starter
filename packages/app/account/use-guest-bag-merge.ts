'use client';
import { useEffect } from 'react';
import { useBagStore } from '../storefront/bag-store.ts';
import { auth, bagMergeTransport } from './auth-client';
import { bagActionFor, createGuestBagMerger, mergeLines, pendingMergeFor } from './guest-bag-merge.ts';

const mergeOnce = createGuestBagMerger(bagMergeTransport);

/** The session as last confirmed, so a merge reply that lands after sign-out is dropped. */
let confirmedUserId: string | null = null;

const mint = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

/**
 * Mount once, in the shell. When a person signs in with a guest bag on the
 * device, its lines go to the merge endpoint once, and the reply's account
 * bag replaces them (CONTRACT.md: "the client then clears its guest bag").
 * Signing out empties the bag, since it now belongs to the account.
 *
 * Adding to the bag while signed in stays local until W6 syncs the bag both
 * ways (docs/evidence/W4/DECISIONS-W4b.md, decision 5). A failed merge keeps
 * the guest bag and its Idempotency-Key and tries again on the next sign-in
 * or app start. It never blocks sign-in, and a session read that failed is
 * never taken for a sign-out.
 */
export function useGuestBagMergeOnSignIn(): void {
  const session = auth().useSession();
  const userId = session.user?.id ?? null;
  const known = !session.isPending && (session.user !== null || session.error === null);

  useEffect(() => {
    if (!known) return;
    confirmedUserId = userId;
    let live = true;
    // On web the bag rehydrates from session storage after mount; read it once that is done.
    void Promise.resolve(useBagStore.persist?.rehydrate?.()).then(() => {
      if (!live) return;
      const store = useBagStore.getState();
      const action = bagActionFor(userId, store.owner, store.lines.length);
      if (action === 'clear') store.clear();
      if (action !== 'merge' || userId === null) return;
      const lines = mergeLines(store.lines);
      const pending = pendingMergeFor(userId, lines, store.pendingMerge, mint);
      if (pending !== store.pendingMerge) store.setPendingMerge(pending);
      const run = mergeOnce(lines, pending.key);
      if (!run) return;
      void run.then((outcome) => {
        // Signed out (or someone else signed in) while the reply was on its way.
        if (confirmedUserId !== userId) return;
        if (outcome.kind === 'merged') useBagStore.getState().adoptAccountBag(userId, outcome.bag);
        else if (outcome.kind === 'failed') console.warn(`[bag] guest bag merge failed after ${outcome.attempts} attempts (status ${outcome.status})`);
      });
    });
    return () => {
      live = false;
    };
  }, [known, userId]);
}

/** The hook as an element, so a shell can mount it without its own render reading the session. */
export function GuestBagMerge(): null {
  useGuestBagMergeOnSignIn();
  return null;
}
