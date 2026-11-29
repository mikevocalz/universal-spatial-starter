// @acme/observability — Sentry-backed engineering diagnostics (docs/adr/0017).
// This entry is SDK-free: packages import captureDomainError and friends from
// here, and each app starts Sentry from its own runtime entry
// (`./sentry/expo`, `./sentry/next-client`, `./sentry/next-server`). Runtime
// info is a separate entry (`@acme/observability/runtime`) so server code and
// Node tests can read it without React or an SDK.
export { APP_ENVS, isAppEnv, resolveAppEnv } from './src/app-env.ts';
export type { AppEnv } from './src/app-env.ts';
export type { RuntimeInfo, RuntimePlatform } from './src/runtime.types.ts';
export { OBSERVABILITY_DOMAINS, isObservabilityDomain } from './src/domains.ts';
export type { ObservabilityDomain } from './src/domains.ts';
export {
  captureBoundaryError,
  captureDomainError,
  getObservabilityStatus,
  setDeviceCapabilities,
  setObservabilityRoute,
  setObservabilityUser,
  subscribeObservabilityStatus,
  withDomainSpan,
} from './src/hub.ts';
export type { DomainContext, SpanAttributes } from './src/hub.ts';
export type { ObservabilityStatus } from './src/hub-state.ts';
export { useObservabilityStatus } from './src/use-observability-status.ts';
export { DEFAULT_SAMPLING, resolveSampling } from './src/sampling.ts';
export type { SamplingRates } from './src/sampling.ts';

// Tree-shaking probe: exported here, imported nowhere. See docs/perf/BUNDLE-BASELINE.md.
export { treeshakeProbeObservability } from './__treeshake-probe.ts';
