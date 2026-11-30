'use client';
// React bindings over the bus (bus.ts). They read one snapshot, so they work
// before the runtime loads (status `starting`, no prompt) and update when it
// attaches. The server snapshot never shows the prompt, so hydration matches.
import { useEffect, useSyncExternalStore } from 'react';
import type { ConsentState } from '../core/consent.ts';
import type { ClientAnalytics, FlagValue } from '../core/types.ts';
import { analytics, getSnapshot, holdSensitive, subscribe, type BusSnapshot } from './bus.ts';

const useBusValue = <T>(pick: (snapshot: BusSnapshot) => T, server: T): T =>
  useSyncExternalStore(subscribe, () => pick(getSnapshot()), () => server);

/** The shared Analytics interface. Calls are no-ops until consent and a key allow them. */
export const useAnalytics = (): ClientAnalytics => analytics;

export const useAnalyticsStatus = (): BusSnapshot['status'] => useBusValue((s) => s.status, 'starting');

/** The stored consent choice and its setter, for a consent prompt or a settings toggle. */
export function useAnalyticsConsent(): readonly [ConsentState, (consent: ConsentState) => void] {
  return [useBusValue((s) => s.consent, 'unset'), analytics.setConsent] as const;
}

/** True when a key is set, consent is required and the person has not answered yet. */
export const useConsentPromptVisible = (): boolean => useBusValue((s) => s.prompt, false);

/**
 * Pauses session replay while `active` is true and the component is
 * mounted: camera overlays, payment sheets, consent screens, anything not
 * covered by the sensitive route list.
 */
export function useSensitiveScreen(active = true): void {
  useEffect(() => (active ? holdSensitive() : undefined), [active]);
}

/** A flag's value; undefined while unconfigured, without consent, or before flags load. */
export const useFlagValue = (key: string): FlagValue | undefined => useBusValue(() => analytics.flags.get(key), undefined);

/** Whether flags have loaded, so experiments can tell "default" from "assigned". */
export const useFlagsLoaded = (): boolean => useBusValue(() => analytics.flags.loaded(), false);
