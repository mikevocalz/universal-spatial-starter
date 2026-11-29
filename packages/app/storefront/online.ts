'use client';
import { useEffect } from 'react';
import { create } from 'zustand';

/**
 * Whether the browser has a network connection, from `navigator.onLine` and its
 * `online` / `offline` events. The server render and native start as online;
 * native gets NetInfo with the real bag in M5. Offline here means the bag
 * cannot be re-priced, so every screen states what still works.
 */
export const useOnlineStore = create<{ online: boolean }>(() => ({ online: true }));

let listening = 0;
const sync = () => useOnlineStore.setState({ online: globalThis.navigator?.onLine ?? true });

/** Subscribes to connectivity while a storefront screen is mounted. */
export function useOnline(): boolean {
  useEffect(() => {
    // Native has no window events; React Native's globalThis lacks addEventListener.
    const target = typeof globalThis.addEventListener === 'function' ? globalThis : undefined;
    if (!target) return;
    sync();
    if (listening++ === 0) {
      target.addEventListener('online', sync);
      target.addEventListener('offline', sync);
    }
    return () => {
      if (--listening === 0) {
        target.removeEventListener('online', sync);
        target.removeEventListener('offline', sync);
      }
    };
  }, []);
  return useOnlineStore((s) => s.online);
}
