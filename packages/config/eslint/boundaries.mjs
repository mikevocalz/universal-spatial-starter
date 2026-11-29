/**
 * Dependency-direction rules, enforced as CI-failing lint.
 * Compose into a flat config: `boundaries()` for the workspace-wide baseline,
 * or `boundaries(FORBID_DOMAIN_FROM_UI)` etc. for stricter packages.
 */

// Browser motion/rendering systems must not enter the native app or shared
// package code that Metro can resolve. Anchored to the package names: a
// gitignore-style `gsap` group also matched `kinetrell/web/gsap`, which is
// the sanctioned route to GSAP (law 6, docs/motion/GRAMMAR.md).
export const FORBID_WEB_RENDERING_FROM_NATIVE = [
  {
    regex: '^(gsap|@gsap/react|framer-motion|lenis|@react-three/fiber|@react-three/drei)(/.*)?$',
    message:
      'Browser-only animation/rendering libraries stay out of native and shared code. Motion goes through Kinetrell (kinetrell/web/* in *.web files); three.js scenes stay in apps/web or *.web files.',
  },
];

// Kinetrell's browser adapters pull in GSAP and Lenis; native code uses
// kinetrell/native.
export const FORBID_KINETRELL_WEB_FROM_NATIVE = [
  {
    regex: '^kinetrell/web/.*$',
    message: 'kinetrell/web/* is browser-only. Native motion uses kinetrell/native.',
  },
];

// Law 6: Kinetrell is the only motion API in app code and in the @acme/ui
// kit. Reanimated and the web engines are reached through it
// (kinetrell/native, kinetrell/web/*).
export const FORBID_MOTION_OUTSIDE_KINETRELL = [
  {
    regex: '^(gsap|@gsap/react|framer-motion|motion|lenis|react-native-reanimated|@legendapp/motion)(/.*)?$',
    message:
      'Kinetrell is the only motion API in app and kit code (law 6). Define the motion in @acme/ui/motion-recipes (grammar.ts, kit-grammar.ts) and run it through kinetrell/native or kinetrell/web/*.',
  },
];

// Backend SDKs are only touched through @acme/payload,
// and only from repositories inside packages/app/<domain>.
export const FORBID_BACKEND_DIRECT = [
  {
    group: ['payload', '@payloadcms/*'],
    message:
      'Payload is accessed via @acme/payload (client) or the web app server code only.',
  },
];

// Package boundaries: consume the public API (the package root or a subpath
// its package.json `exports` declares), never internals.
export const FORBID_DEEP_IMPORTS = [
  {
    group: ['@acme/*/src/*'],
    message:
      'Deep imports bypass the package public API. Import from the package root or a subpath declared in its package.json exports.',
  },
];

// App code imports @acme/app screens through their subpaths. The root is a
// barrel over every screen. no-restricted-imports also covers
// `export { X as default } from '@acme/app'`, the Expo Router route form,
// which the barrel plugin's import rule does not check.
export const FORBID_APP_ROOT_BARREL = {
  name: '@acme/app',
  message:
    "The @acme/app root is a barrel. Import the subpath, e.g. '@acme/app/screens/GameScreen' or '@acme/app/providers/safe-area'.",
};

// Feature/app code consumes the workspace UI contract. Platform UI packages
// belong behind packages/ui so native/web implementations cannot drift.
export const FORBID_DIRECT_PLATFORM_UI = [
  {
    group: ['@expo/ui', '@expo/ui/*', '@expo/html-elements'],
    message: 'Platform UI belongs in @acme/ui. Import @acme/ui, @acme/ui/html, or @acme/ui/native instead.',
  },
];

export const FORBID_REACT_NATIVE_VISUAL_PATH = {
  name: 'react-native',
  importNames: [
    'View', 'Text', 'Pressable', 'TextInput', 'Button', 'Switch', 'Modal',
    'ScrollView', 'FlatList', 'SectionList', 'Image',
  ],
  message: 'Visual primitives must come from @acme/ui; React Native is reserved here for non-visual platform APIs/hooks.',
};

// packages/ui is pure presentation: no domains, no backends, no navigation.
export const FORBID_DOMAIN_FROM_UI = [
  {
    group: ['@acme/app', '@acme/app/*', '@acme/payload*'],
    message: 'packages/ui depends only on @acme/theme.',
  },
];

export function boundaries(extraPatterns = []) {
  return {
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [...FORBID_BACKEND_DIRECT, ...FORBID_DEEP_IMPORTS, ...extraPatterns] },
      ],
    },
  };
}
