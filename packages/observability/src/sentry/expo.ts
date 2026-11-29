// Sentry for apps/mobile (iOS, Android, Quest, PICO and Expo web), through
// @sentry/react-native. Called once at module scope in app/_layout.tsx, before
// the root component renders, as the Expo guide asks:
// https://docs.sentry.io/platforms/react-native/manual-setup/expo/
import type { ComponentType } from 'react';
import {
  captureException,
  expoRouterIntegration,
  init,
  setTags,
  setUser,
  startSpan,
  wrap,
  wrapExpoRouterErrorBoundary,
} from '@sentry/react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { registerObservabilitySink } from '../hub.ts';
import { markObservabilityUnavailable } from '../hub-state.ts';
import { getRuntimeInfo } from '../runtime';
import { resolveSampling } from '../sampling.ts';
import { devWarn } from './dev-warn.ts';
import { beforeBreadcrumb, beforeSend, beforeSendTransaction, runtimeOptions } from './hooks.ts';
import { createSentrySink } from './sink.ts';

let initialised = false;
let enabled = false;

/**
 * Starts Sentry when EXPO_PUBLIC_SENTRY_DSN is set. Without it, logs one
 * development warning and leaves every helper a no-op. Safe to call twice.
 */
export function initSentry(): void {
  if (initialised) return;
  initialised = true;

  // Static `process.env.EXPO_PUBLIC_*` reads: Expo inlines them at build time.
  const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN;
  if (!dsn) {
    devWarn('EXPO_PUBLIC_SENTRY_DSN is not set; Sentry is off for this build.');
    markObservabilityUnavailable('unconfigured');
    return;
  }

  const runtime = getRuntimeInfo();
  const sampling = resolveSampling(runtime.appEnv, {
    traces: process.env.EXPO_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
    profiles: process.env.EXPO_PUBLIC_SENTRY_PROFILES_SAMPLE_RATE,
  });
  // Expo Go has no native frames or time-to-display support.
  const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

  try {
    init({
      dsn,
      ...runtimeOptions(runtime),
      sendDefaultPii: false,
      // Screens can show room photos, camera frames and order details.
      attachScreenshot: false,
      attachViewHierarchy: false,
      // Native crash events are built and sent by the native SDKs and never
      // pass through beforeSend/beforeBreadcrumb, so native breadcrumbs that
      // could carry request URLs are switched off at the source. iOS: one per
      // NSURLSession request (cocoa enableNetworkBreadcrumbs). Android records
      // no per-request breadcrumbs without the Sentry Gradle plugin's OkHttp
      // integration, which is not enabled; its connectivity breadcrumbs are off too.
      enableNetworkBreadcrumbs: false,
      enableNetworkEventBreadcrumbs: false,
      tracesSampleRate: sampling.traces,
      profilesSampleRate: sampling.profiles,
      enableNativeFramesTracking: !inExpoGo,
      // Navigation spans, slow and frozen frames per screen, and time to
      // initial display. App start is measured by the SDK itself. No
      // replay: PostHog owns session replay (docs/adr/0017).
      integrations: [expoRouterIntegration({ enableTimeToInitialDisplay: !inExpoGo })],
      beforeSend,
      beforeSendTransaction,
      beforeBreadcrumb,
    });
    enabled = true;
    registerObservabilitySink(createSentrySink({ captureException, startSpan, setTags, setUser }));
  } catch (error) {
    devWarn(`Sentry failed to start: ${error instanceof Error ? error.message : String(error)}`);
    markObservabilityUnavailable('error');
  }
}

/** Sentry.wrap for the root layout (touch breadcrumbs, render profiling). Returns the component unchanged when Sentry is off. */
export function wrapRoot<P extends Record<string, unknown>>(Root: ComponentType<P>): ComponentType<P> {
  return enabled ? wrap(Root) : Root;
}

/**
 * Wraps an expo-router `ErrorBoundary` so render errors that reach it are
 * reported with the route (params only with sendDefaultPii, which is off).
 */
export function wrapRouteErrorBoundary<P extends { error: Error; retry: () => Promise<void> }>(Boundary: ComponentType<P>): ComponentType<P> {
  return enabled ? wrapExpoRouterErrorBoundary(Boundary) : Boundary;
}
