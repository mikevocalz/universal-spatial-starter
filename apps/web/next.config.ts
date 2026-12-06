import type { NextConfig } from 'next'
import { withSentryConfig } from '@sentry/nextjs/config'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

// Build identity for @acme/observability/runtime and the Sentry release
// (docs/observability/sentry.md, "Releases"). Same format as runtime.ts.
const appVersion = process.env.npm_package_version ?? '0.1.0'
const buildId = (process.env.VERCEL_GIT_COMMIT_SHA ?? '').slice(0, 12)
const sentryRelease = `atelier-web@${appVersion}${buildId ? `+${buildId}` : ''}`
const sentryUpload = Boolean(process.env.SENTRY_AUTH_TOKEN)
const mediaCdn = process.env.BUNNY_CDN_URL?.trim()

// Without a DSN Sentry is off, so the build is not wrapped at all and ships
// none of Sentry's injected values (docs/observability/sentry.md, "Bundle size").
const sentryConfigured = Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN)

// The route manifest names navigation spans by route (/products/:slug rather
// than each URL). withSentryConfig would inject it into instrumentation-client,
// so into every route's first-load JS, growing with each dynamic route. It is
// built here with the SDK's own scanner instead and inlined only into the
// lazily loaded SDK chunk (packages/observability/src/sentry/next-browser-sdk.ts).
// The scanner is not a public export, so a failure here only leaves spans
// named by URL (Sentry then groups URL names itself) and warns.
function sentryRouteManifest(): string {
  try {
    const load = createRequire(join(process.cwd(), 'package.json'))
    const sentryConfigDir = dirname(load.resolve('@sentry/nextjs/config'))
    const { createRouteManifest } = load(join(sentryConfigDir, 'manifest', 'createRouteManifest.js')) as {
      createRouteManifest: (options: { silent?: boolean }) => unknown
    }
    return JSON.stringify(createRouteManifest({ silent: true }))
  } catch (error) {
    console.warn(`[sentry] Route manifest not built; navigation spans keep their URLs (${error instanceof Error ? error.message : String(error)}).`)
    return ''
  }
}

// Turbopack (Next 16 default). webpack is unusable in this workspace — its
// FileSystemInfo snapshot walker dies with RangeError on the pnpm symlink
// forest. RN globals (__DEV__) come from a runtime shim imported in the root
// layout instead of DefinePlugin.
const nextConfig: NextConfig = {
  // NEXT_DIST_DIR lets a second build (perf lanes, bisects) write beside the
  // served `.next` without clobbering it. Must stay inside apps/web.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Build identity for @acme/observability/runtime (Sentry release, PostHog
  // super-properties). APP_ENV comes from the root env loader; the build id is
  // the deploy's commit on Vercel and empty locally.
  env: {
    NEXT_PUBLIC_APP_ENV: process.env.APP_ENV ?? (process.env.VERCEL_ENV === 'production' ? 'production' : process.env.VERCEL_ENV === 'preview' ? 'staging' : ''),
    NEXT_PUBLIC_REVENUECAT_LIVE_HOST: String((process.env.VERCEL_ENV ?? process.env.APP_ENV) === 'production'
      && Boolean(process.env.REVENUECAT_SECRET_API_KEY?.trim() && process.env.REVENUECAT_WEBHOOK_AUTH_HEADER?.trim())),
    NEXT_PUBLIC_APP_VERSION: appVersion,
    NEXT_PUBLIC_AUTH_GOOGLE_ENABLED: String(Boolean(process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim())),
    NEXT_PUBLIC_AUTH_APPLE_ENABLED: String(Boolean(process.env.APPLE_CLIENT_ID?.trim() && process.env.APPLE_CLIENT_SECRET?.trim())),
    NEXT_PUBLIC_BUILD_ID: buildId,
    // Inlined even when unset, so a build without a DSN compiles the browser
    // Sentry boot (packages/observability/src/sentry/next-client.ts) down to
    // nothing and never emits the SDK chunk.
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN ?? '',
    NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ?? '',
    NEXT_PUBLIC_SENTRY_ROUTE_MANIFEST: sentryConfigured ? sentryRouteManifest() : '',
  },
  // React Compiler — auto-memoization, same as the mobile app's
  // experiments.reactCompiler in app.config.ts.
  reactCompiler: true,
  experimental: {
    // NOTE: `viewTransition` was removed in Next 16.3 stable — React's
    // <ViewTransition> now works in the App Router with no configuration
    // (node_modules/next/dist/docs/01-app/02-guides/view-transitions.md).
    // Native Rust port of the compiler inside Turbopack (faster than the
    // Babel transform); experimental — remove if it misbehaves.
    turbopackRustReactCompiler: true,

    // Barrel-file tree shaking. `lucide-react` is already in Next's built-in
    // list (node_modules/next/dist/server/config.js) and the user list is
    // merged with it, so only the workspace barrels are named here — both
    // re-export their whole surface from a single index.
    optimizePackageImports: [
      '@acme/ui',
      '@acme/app',
      '@acme/spatial',
      '@tanstack/react-table',
      '@tanstack/react-form',
      '@tanstack/react-virtual',
    ],

    // Emit <style> instead of a render-blocking <link>, killing the CSS
    // request waterfall. The docs call out atomic CSS (Tailwind) as the case
    // where this pays off, which is exactly this app. Production-only — dev
    // still serves a stylesheet. TRADE-OFF: inlined CSS can't be cached
    // separately from the HTML, so returning visitors re-download it each
    // navigation; drop this if the audience is repeat-visit heavy.
    inlineCss: false,
  },

  // Dev DX: forwards browser console output into the terminal. Lived at
  // `experimental.browserDebugInfoInTerminal` until 16.3.1 moved it here.
  logging: {
    browserToTerminal: true,
    // The Square OAuth callback query carries a one-use authorization code
    // and state. Keep it out of the request log.
    incomingRequests: { ignore: [/\/payload-api\/auth\/square\/callback/] },
  },
  // AVIF first: the storefront's photographs (fabric close-ups, limewash walls)
  // come out smaller than WebP at the same quality, and every byte ahead of
  // the LCP photo counts under Lighthouse's simulated Slow 4G. Browsers
  // without AVIF get WebP.
  images: {
    formats: ['image/avif', 'image/webp'],
    // Each deployment serves its own Payload media from its configured CDN.
    remotePatterns: mediaCdn?.startsWith('https://') ? [new URL(mediaCdn.replace(/\/+$/, '') + '/**')] : [],
  },
  cacheComponents: true,
  partialPrefetching: true,
  // DO NOT add `experimental.scrollRestoration` here. It still exists in the
  // 16.3 config schema (config-shared.d.ts) so it looks available, but its only
  // consumer is shared/lib/router/router.js — the PAGES router. This app is App
  // Router, where scroll restoration on back/forward is built in and cannot be
  // toggled. To stop a navigation scrolling to top, pass `scroll={false}` on the
  // link or `router.push(href, { scroll: false })` instead.
  // Payload, its Postgres adapter and Better Auth run from node_modules on the
  // server instead of being bundled: they load native and dynamic modules
  // (pg, drizzle, sharp) that Turbopack should not trace into a route chunk.
  // @acme/payload is TypeScript source, so Next compiles it and these stay
  // external imports from it (app/payload-api/[...slug]/route.ts).
  serverExternalPackages: [
    'payload',
    '@payloadcms/db-postgres',
    '@payloadcms/drizzle',
    '@payloadcms/ui',
    '@delmaredigital/payload-better-auth',
    'better-auth',
    '@better-auth/passkey',
    '@better-auth/stripe',
    'stripe',
    'drizzle-orm',
    'pg',
    'resend',
    // W9 design exports: CanvasKit loads canvaskit.wasm from beside its own
    // canvaskit.js, so it must run from node_modules, not a route chunk.
    'canvaskit-wasm',
  ],
  // The export renderer reads the wasm and the Archivo face from disk at
  // request time (packages/payload/src/exports/canvaskit.ts); tracing cannot
  // see those reads, so the files are named here for the payload-api route.
  outputFileTracingIncludes: {
    '/api/material-tiles/*': ['../../packages/assets/seed/media/swatches/*.jpg'],
    '/api/catalog-photos/*': ['../../packages/assets/seed/media/products/*.jpg'],
    '/payload-api/[...slug]': ['../../node_modules/canvaskit-wasm/bin/canvaskit.wasm', '../../packages/assets/fonts/Archivo-Variable.ttf'],
  },
  transpilePackages: [
    '@acme/ui',
    '@acme/app',
    '@acme/auth',
    '@acme/commerce',
    '@acme/camera',
    '@acme/assets',
    '@acme/billing',
    '@acme/entitlements',
    '@expo/html-elements',
    'expo-paste-input',
    'expo-drag-drop-content-view',
    '@expo/ui',
    'expo-image',
    'expo-modules-core',
    'expo',
    'react-native',
    'react-native-web',
    'react-native-enriched-html',
    'react-native-gesture-handler',
    '@reactvision/react-viro',
    '@reactvision/viro-web-renderer',
    'react-native-skia',
    '@rive-app/react-webgl2',
    'solito',
  ],
  turbopack: {
    resolveAlias: {
      // React Native Skia's web bundle retains guarded Node/Metro branches.
      // Turbopack needs the browser-only aliases that Skia documents for
      // webpack expressed with its conditional alias syntax.
      fs: { browser: './lib/skia-empty.ts' },
      path: { browser: './lib/skia-empty.ts' },
      os: { browser: './lib/skia-empty.ts' },
      'react-native/Libraries/Image/AssetRegistry': 'react-native-web/dist/modules/AssetRegistry',
      // The RN 0.87+ name for the same registry, which Skia's web platform
      // module requires first (react-native-skia lib/module/Platform/
      // Platform.web.js, `requireAssetRegistry`). The Spaces floor plan is
      // the first web route to draw Skia; without this Turbopack parses RN's
      // Flow source and the build fails.
      'react-native/asset-registry': 'react-native-web/dist/modules/AssetRegistry',
      'react-native': 'react-native-web',
      // RNGH's compiled ESM uses explicit .js imports, which bypass platform
      // extension selection and pull native Fabric specs into Turbopack.
      // Resolve the package root to source so .web.ts/.web.tsx wins normally.
      'react-native-gesture-handler': 'react-native-gesture-handler/src/index.ts',
    },
    resolveExtensions: [
      '.web.tsx', '.web.ts', '.web.js',
      '.tsx', '.ts', '.jsx', '.js', '.mjs', '.json',
    ],
  },
}

// Sentry's build step (https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/).
// Supports Next 16 with Turbopack: it injects build values through Turbopack
// loader rules and uploads after the production compile. Source maps are
// built, uploaded and deleted only when SENTRY_AUTH_TOKEN is set, so the
// deployed site never serves them and a build without Sentry credentials
// produces none. The `webpack.*` options do nothing under Turbopack and are
// not used. No tunnel route: see docs/observability/sentry.md, "Ad blockers".
export default sentryConfigured ? withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
  telemetry: false,
  sourcemaps: sentryUpload ? { deleteSourcemapsAfterUpload: true } : { disable: true },
  release: { name: sentryRelease, create: sentryUpload, finalize: sentryUpload },
  // Upload source maps for workspace packages too (@acme/*), not only app code.
  widenClientFileUpload: true,
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
    // Session Replay is not used (PostHog owns replay, docs/adr/0017).
    excludeReplayShadowDom: true,
    excludeReplayIframe: true,
    excludeReplayWorker: true,
  },
  // Built above and inlined into the SDK chunk instead.
  routeManifestInjection: false,
}) : nextConfig
