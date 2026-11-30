// Everything between the facade and a vendor SDK: registry validation,
// scrubbing, identity checks and the session replay rules. Loaded only after
// consent (lazily on web), so none of it is in the initial web bundle.
import { campaignFromSearch } from './campaign.ts';
import { EVENTS, eventSource, isEventName } from './events.ts';
import { sanitizeProperties, sanitizeUrl } from './sanitize.ts';
import { validateProperties } from './schema.ts';
import { sensitiveReason } from './sensitive.ts';
import type { AnalyticsDriver, FlagValue, GroupType, Properties, RouteView } from './types.ts';

export interface EngineOptions {
  /** Super-properties for every event: app_env, release, platform. */
  readonly superProperties: Properties;
  /** Session replay is available on this platform and allowed by config. */
  readonly replay: boolean;
  readonly warn: (message: string) => void;
}

export interface Engine {
  capture(event: string, properties?: Properties): boolean;
  screen(name: string, properties?: Properties): void;
  route(view: RouteView): void;
  identify(userId: string): void;
  alias(alias: string): void;
  reset(): void;
  group(type: GroupType, key: string, properties?: Properties): void;
  optIn(): void;
  optOut(): void;
  /** How many mounted screens asked replay to pause (useSensitiveScreen). */
  setSensitiveHolds(count: number): void;
  /** True while replay must not record: a sensitive route or a held screen. */
  replaySensitive(): boolean;
  getFlag(key: string): FlagValue | undefined;
  flagsLoaded(): boolean;
  onFlags(listener: () => void): () => void;
}

const USER_ID = /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/;

/**
 * True for an opaque user id. Rejects emails, phone numbers and anything with
 * spaces: the analytics identity is the Better Auth user id, never contact
 * data.
 */
export function isOpaqueUserId(id: string): boolean {
  return USER_ID.test(id) && !/^\+?\d{7,}$/.test(id);
}

function routeName(name: string): string {
  return (name.split(/[?#]/, 1)[0] ?? '/').slice(0, 200) || '/';
}

export function createEngine(driver: AnalyticsDriver, options: EngineOptions): Engine {
  const { warn } = options;
  let holds = 0;
  let routeSensitive = false;
  let optedIn = false;
  let landed = false;

  const applyReplay = () => driver.setReplay(options.replay && optedIn && holds === 0 && !routeSensitive);

  driver.register(sanitizeProperties(options.superProperties));

  return {
    capture(event, properties) {
      if (!isEventName(event)) {
        warn(`"${event}" is not in the event registry; not sent`);
        return false;
      }
      if (eventSource(event) === 'server') {
        warn(`"${event}" is server-only; it is sent from verified billing webhooks, never from a client`);
        return false;
      }
      const checked = validateProperties(EVENTS[event].properties, properties);
      if (!checked.ok) {
        warn(`"${event}" not sent: ${checked.problem}`);
        return false;
      }
      if (checked.dropped.length) warn(`"${event}": dropped undeclared or invalid properties ${checked.dropped.join(', ')}`);
      driver.capture(event, sanitizeProperties(checked.properties));
      return true;
    },
    screen(name, properties) {
      driver.screen(routeName(name), sanitizeProperties(properties));
    },
    route(view) {
      routeSensitive = sensitiveReason(view.path) !== undefined;
      applyReplay();
      const name = routeName(view.name);
      if (view.url === undefined) {
        driver.screen(name, sanitizeProperties({ path: view.path }));
        return;
      }
      const properties: Properties = { $current_url: sanitizeUrl(view.url), $pathname: view.path, route: name };
      if (!landed) {
        landed = true;
        let search = '';
        try {
          search = new URL(view.url).search;
        } catch {
          // A relative URL carries no campaign.
        }
        const campaign = campaignFromSearch(search);
        if (Object.keys(campaign).length) {
          driver.registerForSession(campaign);
          Object.assign(properties, campaign);
        }
      }
      driver.capture('$pageview', sanitizeProperties(properties));
    },
    identify(userId) {
      if (!isOpaqueUserId(userId)) {
        warn('identify() takes the opaque Better Auth user id; this value looks like contact data or is malformed, so it was ignored');
        return;
      }
      driver.identify(userId);
    },
    alias(alias) {
      if (!isOpaqueUserId(alias)) {
        warn('alias() takes an opaque id; the value was ignored');
        return;
      }
      driver.alias(alias);
    },
    reset() {
      driver.reset();
      driver.register(sanitizeProperties(options.superProperties));
    },
    group(type, key, properties) {
      if (!isOpaqueUserId(key)) {
        warn('group() takes an opaque group key; the value was ignored');
        return;
      }
      driver.group(type, key, sanitizeProperties(properties));
    },
    optIn() {
      optedIn = true;
      driver.optIn();
      applyReplay();
    },
    optOut() {
      optedIn = false;
      driver.setReplay(false);
      driver.optOut();
    },
    setSensitiveHolds(count) {
      holds = count;
      applyReplay();
    },
    replaySensitive: () => holds > 0 || routeSensitive,
    getFlag: (key) => driver.getFlag(key),
    flagsLoaded: () => driver.flagsLoaded(),
    onFlags: (listener) => driver.onFlags(listener),
  };
}
