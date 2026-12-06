const path = require("node:path");
const { nativeSentryFeedbackResolver } = require("./plugins/sentry-feedback.cjs");
const { projectIosPackageMetadata } = require("./plugins/native-package-metadata.cjs");

// Expo tree shaking (https://docs.expo.dev/guides/tree-shaking/). Expo CLI
// reads both variables after it loads this file and uses them for production
// bundles only: `expo export`, the `expo export:embed` call in the Xcode and
// Gradle release scripts, and EAS builds. The guide puts them in `.env`, but
// this repo never commits `.env` files (CI rejects them), so the defaults
// live here. Set either variable to 0 to bundle without tree shaking.
process.env.EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH ??= "1";
process.env.EXPO_UNSTABLE_TREE_SHAKING ??= "1";

const { getSentryExpoConfig } = require("@sentry/react-native/metro");
const { withUniwindConfig } = require("uniwind/metro");

/**
 * Expo's default config with Sentry's additions: debug IDs in every bundle
 * (so `expo export` source maps match uploaded events) and a resolver that
 * keeps Sentry's server-only modules out of native bundles. Session Replay
 * and the feedback widget stay out of web bundles: PostHog owns replay and
 * the starter has no feedback UI (docs/adr/0017).
 * https://docs.sentry.io/platforms/react-native/manual-setup/expo/
 *
 * @type {import('expo/metro-config').MetroConfig}
 */
const config = getSentryExpoConfig(__dirname, {
  includeWebReplay: false,
  includeWebFeedback: false,
});

// Binary / authored assets used by Rive, Viro/OpenXR, WebXR and spatial UI.
// Expo already handles common images/media. These extensions must remain
// assets (not source transforms) so native and web runtimes receive a URI.
const SPATIAL_ASSET_EXTS = [
  "riv",
  "glb",
  "gltf",
  "bin",
  "obj",
  "mtl",
  "fbx",
  "vrx",
  "hdr",
  "exr",
  "ktx",
  "ktx2",
  "arobject",
  "spz",
  "glxf",
  "uikitml",
  "wasm",
];

config.resolver.assetExts = Array.from(
  new Set([...config.resolver.assetExts, ...SPATIAL_ASSET_EXTS]),
);

/**
 * Solito must resolve the same React Navigation instance Expo Router mounts.
 * Keep Expo's resolver as the final fallback so SDK 58's package exports,
 * tsconfig aliases, web/server conditions and monorepo resolution stay intact.
 *
 * pnpm installs are isolated (each package lives under node_modules/.pnpm and
 * is symlinked into the workspace that declares it), so expo-router is never
 * at <root>/node_modules/expo-router. Resolve it from this app instead of
 * assuming a hoisted layout.
 */
const expoRouterDir = path.dirname(
  require.resolve("expo-router/package.json", { paths: [__dirname] }),
);
const VENDORED_NAVIGATION = {
  "@react-navigation/native": require.resolve(
    path.join(expoRouterDir, "build/react-navigation/native"),
  ),
  "@react-navigation/core": require.resolve(
    path.join(expoRouterDir, "build/react-navigation/core"),
  ),
};

/**
 * Uniwind's native runtime calls culori's parse() for every `bg-x/10` style
 * opacity class (colorMix in uniwind/src/core/native/native-utils.ts).
 * culori registers its colour spaces in export initialisers
 * (`export const rgb = useMode(modeRgb)` in culori/src/index.js). Expo tree
 * shaking drops unused export declarations without checking the initialiser
 * for side effects, so parse() finds no colour space and every opacity class
 * renders at full opacity. Metro does not tree-shake CommonJS, so native
 * bundles get culori's own CommonJS build (the `culori/require` export) instead.
 */
const UNIWIND_PACKAGE = require.resolve("uniwind/package.json", { paths: [__dirname] });
const uniwindSearch = { paths: [path.dirname(UNIWIND_PACKAGE)] };
const CULORI_CJS = require.resolve("culori/require", uniwindSearch);
const CULORI_PACKAGE = require.resolve("culori/package.json", uniwindSearch);
const CULORI_NATIVE = path.join(__dirname, "../../vendor/culori-native/runtime.cjs");
const culoriNativeVersionsMatch = require(UNIWIND_PACKAGE).version === "1.14.0" &&
  require(CULORI_PACKAGE).version === "4.0.2";
const UNIWIND_NATIVE_COLOR_IMPORTER =
  /[\\/]uniwind[\\/]src[\\/]core[\\/]native[\\/]native-utils\.ts$/;

// Sentry's resolver, kept as the fallback below (assigning resolveRequest
// replaces it otherwise).
const sentryResolveRequest = config.resolver.resolveRequest;
const resolveNativeSentryFeedback = nativeSentryFeedbackResolver(
  require("@sentry/react-native/package.json").version,
  process.env.ATELIER_SENTRY_NATIVE_FEEDBACK === "1",
);


/**
 * posthog-react-native's package entry (dist/index.js) also requires its
 * provider, hooks, error boundary, mask view and the full surveys UI, none of
 * which packages/analytics uses: it only constructs the `PostHog` client
 * (packages/analytics/src/client/load-native.ts). Metro does not tree-shake
 * CommonJS, so native bundles resolve the package straight to the client
 * module the entry re-exports it from. The package's exports map lists only
 * `.`, `./metro` and `./expo`, so the file is resolved by path, from the
 * package that depends on it. Measured saving: docs/analytics/posthog.md,
 * "Bundle cost". Check the path still exists when upgrading the SDK; the
 * resolve below fails the build if it moves.
 */
const POSTHOG_RN_CLIENT = path.join(
  path.dirname(
    require.resolve("posthog-react-native", {
      paths: [path.join(__dirname, "../../packages/analytics")],
    }),
  ),
  "posthog-rn.js",
);
require.resolve(POSTHOG_RN_CLIENT);

/**
 * react-native-purchases imports RevenueCat's browser mode statically
 * (src/purchases.ts imports ./browser/nativeModule). It runs only in Expo Go
 * and on the web (https://www.revenuecat.com/docs/getting-started/installation/expo)
 * and brings @revenuecat/purchases-js-hybrid-mappings and
 * @revenuecat/purchases-js (about 1 MB) with it. This app runs on development
 * builds only (README.md: not Expo Go), so ios and android resolve that module,
 * and the hybrid mappings for any other importer, to a stub whose calls throw.
 * Web keeps the real packages.
 */
const REVENUECAT_BROWSER_MODE_STUB = path.join(
  __dirname,
  "stubs/revenuecat-browser-mode.js",
);
const REVENUECAT_BROWSER_MODULE_ORIGIN =
  /[\\/]node_modules[\\/]react-native-purchases[\\/](src|dist)[\\/]purchases\.(ts|js)$/;
const isRevenueCatBrowserMode = (context, moduleName) =>
  moduleName === "@revenuecat/purchases-js-hybrid-mappings" ||
  (moduleName === "./browser/nativeModule" &&
    REVENUECAT_BROWSER_MODULE_ORIGIN.test(context.originModulePath));

config.resolver.resolveRequest = (context, moduleName, platform) => {
  const vendored = VENDORED_NAVIGATION[moduleName];
  if (vendored) {
    return { type: "sourceFile", filePath: vendored };
  }
  if (moduleName === "culori" && platform !== "web") {
    const useNarrowRuntime = culoriNativeVersionsMatch &&
      (platform === "ios" || platform === "android") &&
      UNIWIND_NATIVE_COLOR_IMPORTER.test(context.originModulePath);
    return { type: "sourceFile", filePath: useNarrowRuntime ? CULORI_NATIVE : CULORI_CJS };
  }
  if (moduleName === "posthog-react-native" && platform !== "web") {
    return { type: "sourceFile", filePath: POSTHOG_RN_CLIENT };
  }
  if (
    (platform === "ios" || platform === "android") &&
    isRevenueCatBrowserMode(context, moduleName)
  ) {
    return { type: "sourceFile", filePath: REVENUECAT_BROWSER_MODE_STUB };
  }
  const fallback = sentryResolveRequest ?? ((...args) => context.resolveRequest(...args));
  return resolveNativeSentryFeedback(context, moduleName, platform) ??
    projectIosPackageMetadata(context, moduleName, platform, fallback) ??
    fallback(context, moduleName, platform);
};

// Uniwind remains the outermost Metro wrapper. It keeps the serializer
// Sentry installed (debug IDs) and only adds its CSS transform.
module.exports = withUniwindConfig(config, {
  cssEntryFile: "./global.css",
  dtsFile: "./uniwind-types.d.ts",
  polyfills: {
    rem: 14,
  },
});
