import { createStore, type Store } from './store.ts';

/** What the person chose. `unset` until they answer a consent prompt. */
export type ConsentState = 'granted' | 'denied' | 'unset';

export function isConsentState(value: unknown): value is ConsentState {
  return value === 'granted' || value === 'denied' || value === 'unset';
}

/**
 * Whether analytics may run. With `consentRequired` (the default), only an
 * explicit `granted` lets the SDK load or send anything.
 */
export function mayTrack(consent: ConsentState, consentRequired: boolean): boolean {
  return consent === 'granted' || (consent === 'unset' && !consentRequired);
}

export interface ConsentStore {
  readonly consent: ConsentState;
  /** When the choice was made, ISO 8601; null while unset. */
  readonly decidedAt: string | null;
  setConsent: (consent: ConsentState) => void;
}

export const CONSENT_STORAGE_KEY = 'atelier-analytics-consent';

/** Key-value storage: localStorage on web, a JSON file on native, memory elsewhere. Same shape as zustand's StateStorage. */
export interface StateStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): unknown;
  removeItem(key: string): unknown;
}

/** Storage that holds nothing, for SSR and for hosts with no storage. */
export const memoryStorage = (): StateStorage => {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
};

export type PersistedConsentStore = Store<ConsentStore> & {
  persist: { rehydrate: () => Promise<void> | void; hasHydrated: () => boolean };
};

/**
 * The stored choice. Anything but a known consent value (a different shape,
 * bad JSON, a newer version) reads as unset, never as granted.
 */
export function parseConsentRecord(raw: string | null): Pick<ConsentStore, 'consent' | 'decidedAt'> | null {
  if (!raw) return null;
  try {
    const saved = (JSON.parse(raw) as { state?: { consent?: unknown; decidedAt?: unknown } } | null)?.state;
    return isConsentState(saved?.consent) ? { consent: saved.consent, decidedAt: typeof saved.decidedAt === 'string' ? saved.decidedAt : null } : null;
  } catch {
    return null;
  }
}

/**
 * The consent choice, persisted in the format zustand's `persist` middleware
 * wrote in earlier builds (`{"state":{...},"version":1}` under
 * CONSENT_STORAGE_KEY), so stored choices carry over. Hydration is manual
 * (`persist.rehydrate()`), so the server render and the first client render
 * agree.
 */
export function createConsentStore(storage: () => StateStorage): PersistedConsentStore {
  let hydrated = false;
  const store = createStore<ConsentStore>({
    consent: 'unset',
    decidedAt: null,
    setConsent: (consent) => {
      const decidedAt = consent === 'unset' ? null : new Date().toISOString();
      store.setState({ consent, decidedAt });
      try {
        void storage().setItem(CONSENT_STORAGE_KEY, JSON.stringify({ state: { consent, decidedAt }, version: 1 }));
      } catch {
        // Storage full or blocked: the choice still holds for this visit.
      }
    },
  });
  const apply = (raw: string | null) => {
    hydrated = true;
    const saved = parseConsentRecord(raw);
    if (saved) store.setState(saved);
  };
  return {
    ...store,
    persist: {
      rehydrate() {
        let raw: string | null | Promise<string | null>;
        try {
          raw = storage().getItem(CONSENT_STORAGE_KEY);
        } catch {
          raw = null;
        }
        if (raw instanceof Promise) return raw.then(apply, () => apply(null));
        apply(raw);
      },
      hasHydrated: () => hydrated,
    },
  };
}
