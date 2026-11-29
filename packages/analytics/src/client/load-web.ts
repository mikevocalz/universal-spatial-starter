// posthog-js behind the AnalyticsDriver seam. Imported only through the
// dynamic import() in client.web.tsx, after consent, so posthog-js and the
// engine land in their own chunk and never in a route's first-load JS.
import { posthog } from 'posthog-js';
import { getRuntimeInfo } from '@acme/observability/runtime';
import type { AnalyticsConfig } from '../core/config.ts';
import { createEngine, type Engine } from '../core/engine.ts';
import { createBeforeSend } from '../core/replay-events.ts';
import { sensitiveReason } from '../core/sensitive.ts';
import type { AnalyticsDriver } from '../core/types.ts';
import { superProperties } from '../core/super-properties.ts';

/** CSS selectors replay never records: our sensitive markers, video and camera canvases. */
export const REPLAY_BLOCK_SELECTOR = '[data-ph-no-capture], .ph-no-capture, video, canvas[data-camera]';

type Configured = Extract<AnalyticsConfig, { status: 'configured' }>;

function locationSensitive(): boolean {
  const path = typeof location === 'undefined' ? undefined : location.pathname;
  return path === undefined || sensitiveReason(path) !== undefined;
}

export function loadWebEngine(config: Configured, warn: (message: string) => void): Engine {
  let engine: Engine | undefined;
  // A snapshot batch is flushed a moment after it is recorded, so it is checked
  // against the screen showing at send time as well as the engine's own state.
  const replaySensitive = () => (engine?.replaySensitive() ?? true) || locationSensitive();
  posthog.init(config.key, {
    api_host: config.host,
    // PostHog's newest documented config snapshot; explicit options below win.
    defaults: '2026-08-30',
    person_profiles: 'identified_only',
    // Nothing is sent until the facade calls opt_in_capturing(), which it
    // does only while consent allows it.
    opt_out_capturing_by_default: true,
    respect_dnt: true,
    // Page views come from the App Router tracker (one per navigation, with
    // a scrubbed URL); DOM autocapture would record element text.
    capture_pageview: false,
    capture_pageleave: true,
    autocapture: false,
    rageclick: false,
    capture_dead_clicks: false,
    capture_heatmaps: false,
    // Sentry owns errors and performance (docs/adr/0013).
    capture_exceptions: false,
    capture_performance: false,
    // Replay starts and stops through setReplay, so sensitive routes never record.
    disable_session_recording: true,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '[data-ph-mask], .ph-mask',
      blockSelector: REPLAY_BLOCK_SELECTOR,
      recordHeaders: false,
      recordBody: false,
      captureCanvas: { recordCanvas: false },
    },
    before_send: createBeforeSend(replaySensitive),
  });
  let flagsLoaded = false;
  let flagsOff = false;
  posthog.onFeatureFlags(() => {
    flagsLoaded = true;
  });
  const driver: AnalyticsDriver = {
    capture: (event, properties) => void posthog.capture(event, properties),
    screen: (name, properties) => void posthog.capture('$pageview', { ...properties, route: name }),
    identify: (userId) => posthog.identify(userId),
    alias: (alias) => void posthog.alias(alias),
    reset: () => posthog.reset(),
    group: (type, key, properties) => posthog.group(type, key, properties),
    register: (properties) => posthog.register(properties),
    registerForSession: (properties) => posthog.register_for_session(properties),
    // Opting out stops capture but not /flags requests, so flags are switched
    // off too after a withdrawal (https://posthog.com/docs/privacy/data-collection.md).
    optIn: () => {
      posthog.opt_in_capturing();
      if (!flagsOff) return;
      flagsOff = false;
      posthog.set_config({ advanced_disable_flags: false });
      posthog.reloadFeatureFlags();
    },
    optOut: () => {
      posthog.opt_out_capturing();
      flagsOff = true;
      posthog.set_config({ advanced_disable_flags: true });
    },
    getFlag: (key) => posthog.getFeatureFlag(key),
    flagsLoaded: () => flagsLoaded,
    onFlags: (listener) => posthog.onFeatureFlags(() => listener()),
    setReplay: (on) => (on ? posthog.startSessionRecording() : posthog.stopSessionRecording()),
  };
  engine = createEngine(driver, { superProperties: superProperties(getRuntimeInfo()), replay: true, warn });
  return engine;
}
