'use client';
import { atelierDemo } from './demo-mode';
import type { StateStorage } from 'zustand/middleware';

/**
 * The browser's view of Medusa: public values only. The publishable key names
 * the web sales channel; it grants nothing (apps/medusa/src/env.ts).
 */
export function commerceConfig() {
  return {
    baseUrl: process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ?? 'http://localhost:9000',
    publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? '',
  };
}

export function usesMedusaCatalog(): boolean {
  return !atelierDemo && Boolean(commerceConfig().publishableKey);
}

/** Stripe's publishable key (pk_test_… or pk_live_…), or empty when payments are not set up. */
export const stripePublishableKey = (): string => process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '';

/**
 * localStorage, so the bag survives closing the tab. A browser that refuses
 * storage (private mode, blocked site data) keeps the bag for the page's life.
 */
export function commerceStorage(): StateStorage {
  const memory = new Map<string, string>();
  const local = (): Storage | null => {
    try {
      return typeof window === 'undefined' ? null : window.localStorage;
    } catch {
      return null;
    }
  };
  return {
    getItem: (key) => {
      try {
        return local()?.getItem(key) ?? memory.get(key) ?? null;
      } catch {
        return memory.get(key) ?? null;
      }
    },
    setItem: (key, value) => {
      memory.set(key, value);
      try {
        local()?.setItem(key, value);
      } catch {
        // Quota or blocked storage: the in-memory copy carries the visit.
      }
    },
    removeItem: (key) => {
      memory.delete(key);
      try {
        local()?.removeItem(key);
      } catch {
        // As above.
      }
    },
  };
}
