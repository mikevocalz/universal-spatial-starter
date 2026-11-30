import type { ConsentState } from './consent.ts';
import type { CaptureArgs, ClientEventName, EventName, EventProperties } from './events.ts';

export type FlagValue = boolean | string;

/**
 * What the UI can show about analytics. `unconfigured`: no key, every call is
 * a no-op. `awaiting-consent` / `opted-out`: configured, but nothing loads or
 * sends until consent is granted. `loading`: consent granted, SDK on its way.
 */
export type AnalyticsStatus = 'unconfigured' | 'awaiting-consent' | 'opted-out' | 'loading' | 'ready' | 'error';

/** PostHog group types this app uses (group analytics). */
export const GROUP_TYPES = ['organization'] as const;
export type GroupType = (typeof GROUP_TYPES)[number];

export interface FlagReader {
  /** The flag's value, or undefined when PostHog is unconfigured or flags have not loaded. */
  get(key: string): FlagValue | undefined;
  /** True once flags have loaded at least once for this person. */
  loaded(): boolean;
  /** Called whenever flag values may have changed. Returns an unsubscribe. */
  subscribe(listener: () => void): () => void;
}

export type ClientCapture = <E extends ClientEventName>(event: E, ...args: CaptureArgs<E>) => boolean;

export interface ServerCaptureOptions {
  /**
   * The id of the verified backend event this capture reports (the Stripe or
   * RevenueCat webhook event id). Required: it is the dedupe key, and it is
   * turned into the PostHog event `uuid`.
   */
  readonly eventId: string;
  readonly timestamp?: Date;
}

export type ServerCapture = <E extends EventName>(
  event: E,
  properties: EventProperties<E>,
  options: ServerCaptureOptions,
) => Promise<boolean>;

/**
 * The one analytics interface. Web (posthog-js), native (posthog-react-native)
 * and server (posthog-node) adapters implement it; only `capture` differs, so
 * the client cannot send server-only events and the server must give an
 * event id.
 */
export interface Analytics<Capture> {
  readonly capture: Capture;
  /** A screen or page view by route name, e.g. `/products/[slug]`. */
  screen(name: string, properties?: Readonly<Record<string, unknown>>): void;
  /** The canonical Better Auth user id, an opaque string. Never an email. */
  identify(userId: string): void;
  alias(alias: string): void;
  /** On logout: forget the identity and start a new anonymous one. */
  reset(): void;
  group(type: GroupType, key: string, properties?: Readonly<Record<string, unknown>>): void;
  setConsent(consent: ConsentState): void;
  readonly flags: FlagReader;
}

export interface ClientAnalytics extends Analytics<ClientCapture> {
  /**
   * The first confirmed session read after start found nobody signed in.
   * Resets only if this device last identified PostHog as someone (the
   * session expired while the app was closed), so that person's id is not
   * carried into anonymous activity. A device that was anonymous stays on
   * its anonymous id.
   */
  resetIfIdentified(): void;
}
export type ServerAnalytics = Analytics<ServerCapture>;

export type Properties = Record<string, unknown>;

/**
 * The seam to a vendor SDK. Everything above it (consent, validation,
 * scrubbing, replay rules) is shared and tested without an SDK.
 */
export interface AnalyticsDriver {
  capture(event: string, properties: Properties): void;
  screen(name: string, properties: Properties): void;
  identify(userId: string): void;
  alias(alias: string): void;
  reset(): void;
  group(type: string, key: string, properties: Properties): void;
  /** Super-properties sent with every event. */
  register(properties: Properties): void;
  /** Super-properties for this session only (campaign attribution on web). */
  registerForSession(properties: Properties): void;
  optIn(): void;
  optOut(): void;
  getFlag(key: string): FlagValue | undefined;
  flagsLoaded(): boolean;
  onFlags(listener: () => void): () => void;
  /** Start or stop session replay. A no-op where replay is not available. */
  setReplay(on: boolean): void;
}

/** A route the screen trackers report. */
export interface RouteView {
  /** Route name in file-system spelling: `/products/[slug]`. */
  readonly name: string;
  /** The concrete path: `/products/oak-bench`. */
  readonly path: string;
  /** Web: the full URL, for `$pageview` and landing campaign params. */
  readonly url?: string;
}
