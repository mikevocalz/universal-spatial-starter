// The client side of the Analytics interface: the consent gate, a short
// queue while the SDK loads, and the status the UI reads. It imports no SDK
// and no registry. On web it lives in the lazy runtime chunk behind the bus
// (client/bus.ts); the engine (validation, scrubbing, the SDK) is loaded
// only once consent allows it.
import type { AnalyticsConfig } from './config.ts';
import { mayTrack, type ConsentState, type PersistedConsentStore, type StateStorage } from './consent.ts';
import type { Engine } from './engine.ts';
import { isServerOnlyEvent } from './server-events.ts';
import { createStore, type Store } from './store.ts';
import type { AnalyticsStatus, ClientAnalytics, FlagReader, GroupType, Properties, RouteView } from './types.ts';

/** Calls held while the SDK loads after consent. Nothing is held before consent. */
export const QUEUE_MAX = 100;

type Call =
  | { readonly kind: 'capture'; readonly event: string; readonly properties?: Properties }
  | { readonly kind: 'screen'; readonly name: string; readonly properties?: Properties }
  | { readonly kind: 'route'; readonly view: RouteView }
  | { readonly kind: 'group'; readonly type: GroupType; readonly key: string; readonly properties?: Properties };

type Identity =
  | { readonly kind: 'identify'; readonly userId: string }
  | { readonly kind: 'reset' }
  | { readonly kind: 'reset-if-identified' }
  | null;

/**
 * The Better Auth id this device last identified PostHog as, or nothing once
 * it reset. Neither posthog-js nor posthog-react-native has a public way to
 * ask whether its persisted distinct id is identified (`_isIdentified` is
 * internal in both), so the facade keeps its own record next to consent.
 */
export const IDENTITY_MARKER_KEY = 'atelier-analytics-identified';

export interface StatusStore {
  readonly status: AnalyticsStatus;
  /** Bumped when flags change, so hooks re-read them. */
  readonly flagsVersion: number;
}

export interface FacadeOptions {
  readonly config: AnalyticsConfig;
  readonly consent: PersistedConsentStore;
  /** Loads the SDK and builds the engine. Called at most once, and only with consent. */
  readonly load: () => Promise<Engine>;
  readonly warn: (message: string) => void;
  /** Where the identity marker lives: the consent storage (localStorage on web, a JSON file on native). */
  readonly identityStorage?: () => StateStorage;
}

export interface ClientAnalyticsInstance extends ClientAnalytics {
  /**
   * Reads stored consent and starts. Idempotent; call from the root component.
   * Resolves once stored consent is read and acted on (the SDK may still be loading).
   */
  start(): Promise<void>;
  /** Screen and page trackers report each route here. */
  route(view: RouteView): void;
  /** Pause replay while a sensitive screen is mounted. Returns the release. */
  holdSensitive(): () => void;
  readonly statusStore: Store<StatusStore>;
  readonly consentStore: FacadeOptions['consent'];
}

export function createClientAnalytics(options: FacadeOptions): ClientAnalyticsInstance {
  const { config, consent, warn } = options;
  const statusStore = createStore<StatusStore>({ status: initialStatus(config), flagsVersion: 0 });
  const flagListeners = new Set<() => void>();
  let engine: Engine | null = null;
  let loading: Promise<void> | null = null;
  let started: Promise<void> | null = null;
  let queue: Call[] = [];
  let identity: Identity = null;
  let identitySent: Identity = null;
  // Read once at start; identity is not sent to the SDK before then.
  let marker: string | null = null;
  let markerRead = false;
  const markerStore = (): StateStorage | null => {
    try {
      return options.identityStorage?.() ?? null;
    } catch {
      return null;
    }
  };
  const readMarker = async () => {
    try {
      const raw = await markerStore()?.getItem(IDENTITY_MARKER_KEY);
      marker = typeof raw === 'string' && raw.length > 0 ? raw : null;
    } catch {
      marker = null;
    }
    markerRead = true;
  };
  const writeMarker = (next: string | null) => {
    if (next === marker) return;
    marker = next;
    try {
      const store = markerStore();
      if (next === null) void store?.removeItem(IDENTITY_MARKER_KEY);
      else void store?.setItem(IDENTITY_MARKER_KEY, next);
    } catch {
      // A failed write only means the next launch cannot detect a stale identity.
    }
  };
  let holds = 0;
  // The route on screen, kept in memory (never sent) so the page where the
  // person grants consent still gets its page view and landing campaign.
  let lastRoute: RouteView | null = null;

  const setStatus = (status: AnalyticsStatus) => {
    if (statusStore.getState().status !== status) statusStore.setState({ status });
  };
  const notifyFlags = () => {
    statusStore.setState((s) => ({ flagsVersion: s.flagsVersion + 1 }));
    for (const listener of flagListeners) listener();
  };
  const allowed = () => config.status === 'configured' && mayTrack(consent.getState().consent, config.consentRequired);

  const send = (call: Call) => {
    if (!engine) return;
    switch (call.kind) {
      case 'capture':
        engine.capture(call.event, call.properties);
        break;
      case 'screen':
        engine.screen(call.name, call.properties);
        break;
      case 'route':
        engine.route(call.view);
        break;
      case 'group':
        engine.group(call.type, call.key, call.properties);
        break;
    }
  };

  const syncIdentity = () => {
    if (!engine || !markerRead || identity === identitySent) return;
    if (identity?.kind === 'identify') {
      // Still identified as another account from an earlier run: start a new
      // anonymous id first, so this account does not merge into that person.
      if (marker !== null && marker !== identity.userId) engine.reset();
      engine.identify(identity.userId);
      writeMarker(identity.userId);
    } else if (identity?.kind === 'reset') {
      engine.reset();
      writeMarker(null);
    } else if (identity?.kind === 'reset-if-identified' && marker !== null) {
      engine.reset();
      writeMarker(null);
    }
    identitySent = identity;
  };

  /** Routes the call to the engine, the load queue, or nowhere (no consent). */
  const dispatch = (call: Call) => {
    if (!allowed()) return;
    if (engine && statusStore.getState().status === 'ready') {
      send(call);
      return;
    }
    if (queue.length < QUEUE_MAX) queue.push(call);
  };

  const evaluate = () => {
    if (config.status !== 'configured') return;
    if (!allowed()) {
      queue = [];
      if (engine) engine.optOut();
      setStatus(consent.getState().consent === 'denied' ? 'opted-out' : 'awaiting-consent');
      return;
    }
    if (engine) {
      engine.optIn();
      syncIdentity();
      setStatus('ready');
      return;
    }
    if (loading) return;
    setStatus('loading');
    loading = options
      .load()
      .then((loaded) => {
        engine = loaded;
        loaded.onFlags(notifyFlags);
        loaded.setSensitiveHolds(holds);
        if (!allowed()) {
          // Consent was withdrawn while the SDK loaded.
          loaded.optOut();
          queue = [];
          setStatus(consent.getState().consent === 'denied' ? 'opted-out' : 'awaiting-consent');
          return;
        }
        loaded.optIn();
        syncIdentity();
        const pending = queue.some((call) => call.kind === 'route') || !lastRoute ? queue : [{ kind: 'route' as const, view: lastRoute }, ...queue];
        queue = [];
        setStatus('ready');
        for (const call of pending) send(call);
        notifyFlags();
      })
      .catch((error: unknown) => {
        queue = [];
        setStatus('error');
        warn(`PostHog failed to load: ${error instanceof Error ? error.message : String(error)}`);
      });
  };

  const flags: FlagReader = {
    get: (key) => (engine && allowed() ? engine.getFlag(key) : undefined),
    loaded: () => (engine && allowed() ? engine.flagsLoaded() : false),
    subscribe: (listener) => {
      flagListeners.add(listener);
      return () => flagListeners.delete(listener);
    },
  };

  return {
    statusStore,
    consentStore: consent,
    flags,
    start() {
      if (started) return started;
      if (config.status === 'unconfigured') warn(`analytics is off: ${config.reason}. Set the PostHog key to turn it on.`);
      if (config.status === 'error') warn(`analytics is off: ${config.reason}.`);
      if (config.status !== 'configured') return (started = Promise.resolve());
      consent.subscribe((next, prev) => {
        if (next.consent !== prev.consent) evaluate();
      });
      return (started = Promise.all([Promise.resolve(consent.persist.rehydrate()), readMarker()]).then(evaluate, evaluate));
    },
    capture: ((event: string, properties?: Properties) => {
      if (isServerOnlyEvent(event)) {
        warn(`"${event}" is server-only; it is sent from verified billing webhooks, never from a client`);
        return false;
      }
      if (!allowed()) return false;
      dispatch({ kind: 'capture', event, properties });
      return true;
    }) as ClientAnalytics['capture'],
    screen: (name, properties) => dispatch({ kind: 'screen', name, properties: properties ? { ...properties } : undefined }),
    route(view) {
      lastRoute = view;
      dispatch({ kind: 'route', view });
    },
    identify(userId) {
      identity = { kind: 'identify', userId };
      if (engine && allowed()) syncIdentity();
    },
    alias(alias) {
      if (engine && allowed() && statusStore.getState().status === 'ready') engine.alias(alias);
    },
    reset() {
      identity = { kind: 'reset' };
      if (engine && allowed()) syncIdentity();
    },
    resetIfIdentified() {
      // Only in place of no identity: after an identify or reset this run, the newer call stands.
      if (identity !== null) return;
      identity = { kind: 'reset-if-identified' };
      if (engine && allowed()) syncIdentity();
    },
    group: (type, key, properties) => dispatch({ kind: 'group', type, key, properties: properties ? { ...properties } : undefined }),
    setConsent(next: ConsentState) {
      consent.getState().setConsent(next);
    },
    holdSensitive() {
      holds += 1;
      engine?.setSensitiveHolds(holds);
      let released = false;
      return () => {
        if (released) return;
        released = true;
        holds -= 1;
        engine?.setSensitiveHolds(holds);
      };
    },
  };
}

function initialStatus(config: AnalyticsConfig): AnalyticsStatus {
  if (config.status === 'unconfigured') return 'unconfigured';
  if (config.status === 'error') return 'error';
  return 'awaiting-consent';
}
