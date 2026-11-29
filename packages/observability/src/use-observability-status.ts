import { useSyncExternalStore } from 'react';
import { getObservabilityStatus, subscribeObservabilityStatus } from './hub.ts';
import type { ObservabilityStatus } from './hub-state.ts';

/**
 * The Sentry status for a settings or diagnostics screen. Server renders
 * read `unconfigured`: the hub only learns its state on the client.
 */
export function useObservabilityStatus(): ObservabilityStatus {
  return useSyncExternalStore(subscribeObservabilityStatus, getObservabilityStatus, () => 'unconfigured');
}
