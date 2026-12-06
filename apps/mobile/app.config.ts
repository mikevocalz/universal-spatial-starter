import type { ExpoConfig } from 'expo/config';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { palette } from '@acme/theme';
import { loadEnv } from '../../tooling/env.mjs';

const appDir = dirname(fileURLToPath(import.meta.url));
// This config is evaluated by Node before Metro starts. Read the same file
// as the storefront, without relying on Metro's JSON-module semantics.
const spatialMainWindow = JSON.parse(
  readFileSync(join(appDir, 'spatial-window.json'), 'utf8'),
) as typeof import('./spatial-window.json');

// Root .env files for APP_ENV (development, staging or production). See
// tooling/env.mjs and docs/ENVIRONMENT.md.
loadEnv({ root: join(appDir, '../..') });

// development | staging | production, the same vocabulary as tooling and the
// web app. Explicit APP_ENV wins; otherwise the EAS build profile decides.
// Read at runtime by @acme/observability/runtime through expo-constants.
const appEnv =
  process.env.APP_ENV ??
  (process.env.EAS_BUILD_PROFILE === 'production'
    ? 'production'
    : process.env.EAS_BUILD_PROFILE === 'preview'
      ? 'staging'
      : 'development');

// Opt in only on the migration lane until the full native dependency graph is
// validated. Normal builds must continue using CocoaPods in the meantime.
const useSwiftPM = process.env.ATELIER_IOS_SPM === '1';

// SDK 58 always runs the New Architecture and dropped `newArchEnabled` from
// ExpoConfig, but @expo-pico/core's plugin still reads the key (and warns
// without it), so it stays, typed as an extension.
// Passkeys on native need the web domain both platforms trust for this app:
// iOS reads `webcredentials:<domain>` from the entitlement below, Android
// reads https://<domain>/.well-known/assetlinks.json. Unset, no domain is
// claimed and the app hides its passkey button (packages/app/account/native-passkey.ts).
const passkeyRpId = process.env.EXPO_PUBLIC_PASSKEY_RP_ID;

// The app sends passwords, ID tokens and its session token to this origin, so
// a store build refuses plain http. Development keeps http://localhost.
const appUrl = process.env.EXPO_PUBLIC_APP_URL;
if (process.env.EAS_BUILD_PROFILE === 'production' && !appUrl?.startsWith('https://')) {
  throw new Error('EXPO_PUBLIC_APP_URL must be an https:// origin for a production build (it carries sign-in credentials).');
}

const config: ExpoConfig & {
  newArchEnabled: true;
  experiments: NonNullable<ExpoConfig['experiments']> & { swiftPackageManager?: true };
} = {
  name: 'Spatial Starter',
  slug: 'universal-spatial-starter',
  // `spatialstarter` stays first: expo-linking builds the app's own URLs from
  // it, and the Better Auth Expo client sends it as `expo-origin`. The bundle
  // id is the Google OAuth redirect scheme (packages/app/account/social-sign-in.native.ts).
  scheme: ['spatialstarter', 'dev.spatialstarter.app'],
  version: '0.1.0',
  orientation: 'default',
  icon: './assets/images/icon.png',
  userInterfaceStyle: (process.env.BUSINESS_INDUSTRY?.trim() || 'furniture') === 'furniture' ? 'dark' : 'automatic',
  ios: {
    bundleIdentifier: 'dev.spatialstarter.app',
    supportsTablet: true,
    // Sign in with Apple entitlement. The App ID needs the capability too.
    usesAppleSignIn: true,
    ...(passkeyRpId ? { associatedDomains: [`webcredentials:${passkeyRpId}`] } : {}),
    // Camera Lab (@acme/camera). VisionCamera v5 ships no config plugin; its
    // Expo setup is this usage string plus the Android CAMERA permission,
    // which the @reactvision/react-viro plugin below already writes for AR
    // mode (declaring it again here duplicates the manifest element). The
    // microphone is for video consultations (W8) only; Camera Lab never records.
    infoPlist: {
      NSCameraUsageDescription:
        'ATELIER uses the camera to measure your room, preview furniture in your space, and join video consultations with designers. Camera Lab uses it to find a keyboard and analyzes frames on this device without saving them.',
      NSMicrophoneUsageDescription: 'ATELIER uses the microphone so your designer can hear you during a video consultation.',
    },
  },
  android: {
    package: 'dev.spatialstarter.app',
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-icon.png',
      backgroundColor: palette.ink[50],
    },
  },
  web: {
    bundler: 'metro',
    output: 'single',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    './plugins/withAtelierMaterial3',
    // Sentry (docs/observability/sentry.md): native SDK setup, and the debug
    // symbol and source map upload steps in the Xcode and Gradle builds.
    // Org and project come from the environment; the auth token is never
    // set here (the plugin would write it into the native project) and is
    // read from SENTRY_AUTH_TOKEN by sentry-cli at build time. Without a
    // token the upload steps are skipped, so local and CI builds pass.
    [
      '@sentry/react-native/expo',
      {
        organization: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        disableAutoUpload: !process.env.SENTRY_AUTH_TOKEN,
      },
    ],
    // Quest and PICO run Android 12+; Skia v3 (Graphite) needs 26+, and Meta's
    // layout library and react-native-webgpu's AHardwareBuffer use need 29.
    // Expo SDK 58 core and the Swift navigation module require iOS 16.4.
    ['expo-build-properties', { android: { minSdkVersion: 29 }, ios: { deploymentTarget: '16.4' } }],
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash-icon.png',
        imageWidth: 200,
        resizeMode: 'contain',
        backgroundColor: palette.ink[50],
        dark: { backgroundColor: palette.ink[50] },
      },
    ],
    [
      'expo-font',
      {
        fonts: [
          '../../packages/assets/fonts/Archivo-Variable.ttf',
          '../../packages/assets/fonts/ArchivoExpanded-Variable.ttf',
        ],
      },
    ],
    'expo-image',
    'react-native-webgpu',
    // Stripe PaymentSheet for physical-goods checkout (docs/adr/0015). Apple
    // Pay needs a merchant id registered in the owner's Apple Developer
    // account; with STRIPE_APPLE_MERCHANT_ID unset (the default) the plugin
    // adds no Apple Pay entitlement. Never commit a real id here: set it in
    // the build environment, e.g. merchant.com.example.atelier as a shape.
    // Keep Stripe's existing CocoaPods path on ordinary builds. The migration
    // lane opts into its SPM path; framework/linkage compatibility is a build gate.
    [
      '@stripe/stripe-react-native',
      {
        merchantIdentifier: process.env.STRIPE_APPLE_MERCHANT_ID ?? '',
        enableGooglePay: true,
        disableSPM: !useSwiftPM,
      },
    ],
    // Native sign-in (W4b): the Apple sheet, the system browser for Google,
    // and the Keychain / Keystore for the session cookie.
    'expo-apple-authentication',
    'expo-web-browser',
    'expo-secure-store',
    // Inbox (W8): Expo push for new messages, and Fishjam's WebRTC client for
    // video consultations (camera, microphone and audio permissions).
    'expo-notifications',
    '@fishjam-cloud/react-native-client',
    // Square Mobile Payments SDK (modules/square-mobile-payments, packages/square-pos):
    // usage strings, the SDK's setup build phase, Square's Maven repository and
    // the public application id (SQUARE_APPLICATION_ID at prebuild). Tap to Pay on
    // iPhone and the Square Stand accessory protocols stay off until Apple grants
    // them to the owner's team.
    ['./plugins/withSquareMobilePayments', { tapToPayIPhone: process.env.SQUARE_TAP_TO_PAY_IPHONE === 'true', squareStand: false }],
    // Pods the Nitro V1 podspecs need that CocoaPods trunk does not serve
    // (SimdUTF, RiveRuntime 6.31.0). See plugins/withNitroV1Pods.js.
    ...(useSwiftPM ? [] : ['./plugins/withNitroV1Pods']),
    // The normal Viro plugin still supplies its CocoaPods and permission setup.
    ...(useSwiftPM ? ['./plugins/withAtelierViroSwiftPM', './plugins/withAtelierSwiftPMAppDelegate'] : []),
    // Adds the device flavors (mobile, quest) and the Quest manifest: VR
    // intent category, headtracking, hand tracking and supported devices.
    // Build with `pnpm --filter mobile android:quest` (questDebug).
    [
      'expo-horizon-core',
      {
        // Horizon OS opens a 2D app at phone size unless the activity names a
        // window size. The shared dimensions also drive the main spatial UI.
        defaultWidth: `${spatialMainWindow.widthDp}dp`,
        defaultHeight: `${spatialMainWindow.heightDp}dp`,
        supportedDevices: 'quest2|questpro|quest3|quest3s',
        disableVrHeadtracking: false,
        allowBackup: false,
        // Meta VR Layout SDK (spatial windows), linked into the quest flavor
        // only. Viro 3.3's own metaSpatialLayout option would add it to every
        // flavor, so it skips flavored projects and points here instead.
        metaLayoutSdk: true,
      },
    ],
    [
      '@reactvision/react-viro',
      {
        provider: 'reactvision',
        rvApiKey: process.env.EXPO_PUBLIC_REACTVISION_API_KEY,
        rvProjectId: process.env.EXPO_PUBLIC_REACTVISION_PROJECT_ID,
        rvEndpoint: process.env.EXPO_PUBLIC_REACTVISION_ENDPOINT,
        android: {
          xRMode: ['AR', 'QUEST', 'PICO'],
          questAppId:
            process.env.EXPO_PUBLIC_META_QUEST_APP_ID ??
            process.env.META_QUEST_APP_ID,
          // Off: expo-horizon-core's metaLayoutSdk links the Layout SDK into
          // the quest flavor (see above).
          metaSpatialLayout: false,
          metaVrGlassesCompatible: true,
          // Same value expo-horizon-core derives from supportedDevices (quest2 and up).
          // Viro's quest3+ default would conflict in the quest manifest merge.
          metaDefaultDeviceTargets: 'quest2+',
          questArm64Only: true,
          // The starter renders its own responsive shell and spatial windows
          // (packages/app, ForkSpatialLayout), so Viro 3.3's optional
          // @viro-external/spatial-shell is not installed.
          spatialShell: false,
        },
      },
    ],
    // Adds the pico flavor: PICO OS 5 OpenXR runtime, VR launcher category on
    // VRActivity, manifest and SDK levels. The 2D panel enters Orbit Lab
    // through enterImmersiveScene() (root registered in index.js).
    // Build with `pnpm --filter mobile android:pico` (picoDebug).
    [
      '@expo-pico/core',
      {
        // PICO's developer-portal app id. Without it PICO OS shows an
        // entitlement dialog and ends the process, so set PICO_APP_ID in
        // .env.local before a headset build. The empty-string fallback (as in
        // expo-pico's example) keeps R.string.pico_app_id defined; undefined
        // makes prebuild fail with "Missing element text".
        picoAppId: process.env.PICO_APP_ID ?? '',
        buildVariant: 'pico',
        xrMode: 'pico-os5',
        appType: 'mr',
        targetProfile: 'auto',
        targetDevices: ['pico-4', 'pico-4-ultra'],
        spatialMode: 'windowed',
        defaultContainerMode: 'window-container',
        defaultWidth: `${spatialMainWindow.widthDp}dp`,
        defaultHeight: `${spatialMainWindow.heightDp}dp`,
        handTracking: true,
        passthrough: true,
        sceneUnderstanding: false,
        highSamplingRateSensors: true,
        refreshRates: [72, 90],
        ndkAbiFilters: true,
        // Declares the system OpenXR runtime library Viro loads.
        openXrLoaderDeclaration: true,
        // Off: expo-pico's overlay renderer was built against Viro 3.0.2 to
        // add a floor origin and the PICO 4 controller profile. Viro 3.3's own
        // renderer has both (LOCAL_FLOOR, bytedance/pico4_controller) plus the
        // nitro_canvas_lookup_v2 path Rive panels need; the overlay would
        // replace it with one that has neither lookup path.
        viroRendererOverlay: false,
        developerTools: true,
        enableEmulatorOptimizations: false,
        targetSdkVersion: 34,
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
    ...(useSwiftPM ? { swiftPackageManager: true as const } : {}),
  },
  runtimeVersion: { policy: 'appVersion' },
  // The deployment's business profile (docs/BUSINESS-PROFILES.md): the same
  // BUSINESS_* settings its Payload server reads, fixed into this build.
  extra: {
    appEnv,
    spatialMainWindow,
    business: {
      slug: process.env.BUSINESS_SLUG,
      industry: process.env.BUSINESS_INDUSTRY,
      enable: process.env.BUSINESS_ENABLE,
      disable: process.env.BUSINESS_DISABLE,
    },
  },
  newArchEnabled: true,
};

export default config;
