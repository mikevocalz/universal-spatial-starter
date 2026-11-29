// Runtime side of the bus: starts the facade (reads stored consent), mirrors
// its status and consent into the bus snapshot, then attaches so held calls
// replay. Loaded in the lazy runtime chunk, never up front.
import type { AnalyticsConfig } from '../core/config.ts';
import type { ClientAnalyticsInstance } from '../core/facade.ts';
import { attach, publish, type BusSnapshot } from './bus.ts';

/** The prompt shows only when it would change something: a key is set, consent is required and nobody has answered. */
export function snapshotOf(instance: ClientAnalyticsInstance, config: AnalyticsConfig): BusSnapshot {
  const { status } = instance.statusStore.getState();
  const { consent } = instance.consentStore.getState();
  return { status, consent, prompt: config.status === 'configured' && config.consentRequired && consent === 'unset' };
}

export async function connect(instance: ClientAnalyticsInstance, config: AnalyticsConfig): Promise<void> {
  await instance.start();
  const sync = () => publish(snapshotOf(instance, config));
  instance.statusStore.subscribe(sync);
  instance.consentStore.subscribe(sync);
  const releases: (() => void)[] = [];
  attach({
    capture: instance.capture,
    screen: instance.screen,
    identify: instance.identify,
    alias: instance.alias,
    reset: instance.reset,
    resetIfIdentified: instance.resetIfIdentified,
    group: instance.group,
    setConsent: instance.setConsent,
    flags: instance.flags,
    holds(count) {
      while (releases.length < count) releases.push(instance.holdSensitive());
      while (releases.length > count) releases.pop()?.();
    },
  });
  sync();
}
