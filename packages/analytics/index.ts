// @acme/analytics — PostHog product analytics behind one Analytics interface
// (docs/adr/0013). This entry holds the platform-free parts: the event
// registry, the scrubber, consent and replay rules. The adapters are
// separate entries: `@acme/analytics/client` (web and native, forked by
// platform) and `@acme/analytics/server` (posthog-node).
export { EVENTS, EVENT_NAMES, SEARCH_QUERY_MAX, eventSource, isEventName } from './src/core/events.ts';
export type {
  CaptureArgs,
  ClientEventName,
  EventCategory,
  EventDefinition,
  EventName,
  EventProperties,
  EventSource,
  ServerEventName,
} from './src/core/events.ts';
export { SERVER_ONLY_EVENTS, isServerOnlyEvent } from './src/core/server-events.ts';
export { CAMPAIGN_PARAMS, TEXT_MAX, isSensitiveKey, isSensitiveText, sanitizeEvent, sanitizeProperties, sanitizeUrl } from './src/core/sanitize.ts';
export type { SafeProperties, SafeValue } from './src/core/sanitize.ts';
export { CONSENT_STORAGE_KEY, isConsentState, mayTrack } from './src/core/consent.ts';
export type { ConsentState } from './src/core/consent.ts';
export { SENSITIVE_ROUTES, sensitiveReason } from './src/core/sensitive.ts';
export { REPLAY_BLOCK, REPLAY_BLOCK_SELECTOR, REPLAY_MASK, REPLAY_MASK_SELECTOR } from './src/core/replay-markers.ts';
export type { SensitiveReason, SensitiveRoutePath } from './src/core/sensitive.ts';
export { DEFAULT_HOST, resolveAnalyticsConfig } from './src/core/config.ts';
export type { AnalyticsConfig, AnalyticsEnv } from './src/core/config.ts';
export { campaignFromSearch } from './src/core/campaign.ts';
export type { CampaignProperties } from './src/core/campaign.ts';
export { isOpaqueUserId } from './src/core/engine.ts';
export { GROUP_TYPES } from './src/core/types.ts';
export type {
  Analytics,
  AnalyticsStatus,
  ClientAnalytics,
  ClientCapture,
  FlagReader,
  FlagValue,
  GroupType,
  RouteView,
  ServerAnalytics,
  ServerCapture,
  ServerCaptureOptions,
} from './src/core/types.ts';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeAnalytics } from './__treeshake-probe.ts';
