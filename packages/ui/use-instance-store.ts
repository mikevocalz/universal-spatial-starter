'use client';
// React owns the store identity for the lifetime of the mounted component.
// All updates and subscriptions go through Zustand.
import { useState } from 'react';
import { createStore, type StoreApi } from 'zustand/vanilla';
import { useStore } from 'zustand';

export function useInstanceStore<S>(init: () => S): StoreApi<S> {
  const [store] = useState(() => createStore<S>(() => init()));
  return store;
}

export { useStore };
