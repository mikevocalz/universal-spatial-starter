'use client';
import { createContext, createElement, use, useEffect, type ReactNode } from 'react';
import { createStore, useStore } from 'zustand';
import { contentOrigin } from '../content/origin';
import { fetchStorefrontCopy, parseStorefrontCopy, type CopyGroup } from './copy-model';
import type { StorefrontCopy } from './copy/storefront';


/**
 * The storefront's words from the Payload global `storefront-copy` (R15).
 *
 * Web: each route reads the global on the server (apps/web/lib/storefront-server.ts
 * `serverStorefrontCopy`, cached under `global:storefront-copy`) and hands it
 * to `StorefrontCopyProvider`, so the words are in the server HTML. The app,
 * and a web build whose server could not reach Payload, read the global over
 * REST once per session. Until that read lands, or when it fails (offline),
 * the screens draw the seed values, so a loading, error or offline state
 * always has words. copy-model.ts is the only module that imports the seed copy.
 */

type CopyState = { copy: StorefrontCopy; source: 'seed' | 'payload'; reading: boolean };
const copyStore = createStore<CopyState>(() => ({ copy: parseStorefrontCopy(null), source: 'seed', reading: false }));

/** One REST read per session for screens rendered without a server read (the app). */
function readOnce() {
  const state = copyStore.getState();
  if (state.source === 'payload' || state.reading) return;
  copyStore.setState({ reading: true });
  void fetchStorefrontCopy(contentOrigin()).then((copy) => {
    copyStore.setState(copy ? { copy, source: 'payload', reading: false } : { reading: false });
  });
}

const CopyContext = createContext<StorefrontCopy | null>(null);

/** Puts the server's read of the global in the tree. Without `copy`, screens read it over REST. */
export function StorefrontCopyProvider({ copy, children }: { copy: StorefrontCopy | undefined; children: ReactNode }) {
  return createElement(CopyContext, { value: copy ?? null }, children);
}

/** One group of the storefront's words. */
export function useCopy<G extends CopyGroup>(group: G): StorefrontCopy[G] {
  const fromServer = use(CopyContext);
  const fromStore = useStore(copyStore, (s) => s.copy);
  useEffect(() => {
    if (!fromServer) readOnce();
  }, [fromServer]);
  return (fromServer ?? fromStore)[group];
}
