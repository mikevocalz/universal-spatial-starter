// Test double for the vendor SDK seam: records every call.
import type { AnalyticsDriver, FlagValue, Properties } from './types.ts';

export type DriverCall = readonly [method: string, ...args: unknown[]];

export function createFakeDriver(flags: Record<string, FlagValue> = {}) {
  const calls: DriverCall[] = [];
  const listeners = new Set<() => void>();
  let loaded = false;
  const driver: AnalyticsDriver = {
    capture: (event: string, properties: Properties) => void calls.push(['capture', event, properties]),
    screen: (name: string, properties: Properties) => void calls.push(['screen', name, properties]),
    identify: (id: string) => void calls.push(['identify', id]),
    alias: (alias: string) => void calls.push(['alias', alias]),
    reset: () => void calls.push(['reset']),
    group: (type: string, key: string, properties: Properties) => void calls.push(['group', type, key, properties]),
    register: (properties: Properties) => void calls.push(['register', properties]),
    registerForSession: (properties: Properties) => void calls.push(['registerForSession', properties]),
    optIn: () => void calls.push(['optIn']),
    optOut: () => void calls.push(['optOut']),
    getFlag: (key: string) => {
      calls.push(['getFlag', key]);
      return flags[key];
    },
    flagsLoaded: () => loaded,
    onFlags: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    setReplay: (on: boolean) => void calls.push(['setReplay', on]),
  };
  return {
    driver,
    calls,
    named: (method: string) => calls.filter((call) => call[0] === method),
    loadFlags(next: Record<string, FlagValue>) {
      Object.assign(flags, next);
      loaded = true;
      for (const listener of listeners) listener();
    },
  };
}
