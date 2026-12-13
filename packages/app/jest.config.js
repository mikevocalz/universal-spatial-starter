// Native render tests (`pnpm test:native`): the commerce screens under
// jest-expo's iOS preset, rendered with @testing-library/react-native.
// Only `*.native.test.tsx` runs here; `node --test` keeps the `*.test.ts` files.
const { realpathSync } = require('node:fs');
const { createRequire } = require('node:module');
const { join } = require('node:path');
const preset = require('jest-expo/ios/jest-preset');

// Kinetrell (through @acme/ui's text effects) exports ESM only, under the
// `import` condition jest's CommonJS resolver does not use. Map its subpaths
// to the .mjs files Metro picks, and run those through the same Babel transform.
const kinetrell = realpathSync(join(__dirname, '../ui/node_modules/kinetrell'));
// Keyboard Controller ships its own jest mock; resolved through @acme/ui, which depends on it.
const keyboardControllerMock = createRequire(join(__dirname, '../ui/package.json')).resolve('react-native-keyboard-controller/jest');
const [babelJest, babelOptions] = preset.transform['\\.[jt]sx?$'];
const babelTransform = [babelJest, { ...babelOptions, plugins: [join(__dirname, 'jest.dynamic-import.js')] }];

// pnpm's isolated layout puts every package under node_modules/.pnpm/<name>@<v>/node_modules/<name>,
// so the preset's allowlist must also cover the packages these screens pull in that ship
// untranspiled source or ESM: Uniwind (its `react-native` entry is src/index.ts), solito,
// zustand's ESM middleware, and the Medusa SDK the bag store loads.
const TRANSPILE = ['uniwind', 'solito', 'zustand', '@medusajs', 'better-auth', '@better-auth', 'nanostores', '@better-fetch', 'kinetrell', 'lucide-react-native', '@tanstack', 'tailwind-variants', 'tailwind-merge', '@legendapp', 'sonner-native', 'three', 'typegpu', '@typegpu', 'unplugin-typegpu', 'react-native-keyboard-controller'];

// Native-only packages @acme/ui imports and no commerce test asserts on;
// each throws without its native binding (see the mock's header).
const NATIVE_ONLY = [
  '@expo/ui',
  'react-native-skia',
  '@shopify/react-native-skia',
  'react-native-webgpu',
  'react-native-audio-api',
  'react-native-graph',
  'expo-paste-input',
  'expo-drag-drop-content-view',
  // Haptics (packages/ui/haptics.native.ts) require Pulsar lazily, on the
  // first press. Unmapped, that first press transforms Pulsar and its worklets
  // graph inside the test's 5 s budget, only for the TurboModule lookup to
  // throw; on a slow runner the sold-out and bag-retry tests timed out there.
  'react-native-pulsar',
];

module.exports = {
  ...preset,
  displayName: 'native',
  // Each worker loads the full Expo transform graph. Bound memory on high-core runners.
  maxWorkers: 2,
  resolver: join(__dirname, 'jest.resolver.js'),
  testMatch: ['<rootDir>/**/*.native.test.tsx'],
  moduleNameMapper: {
    ...preset.moduleNameMapper,
    ...Object.fromEntries(NATIVE_ONLY.map((name) => [`^${name}(/.*)?$`, '<rootDir>/screens/__native_tests__/mocks/native-views.tsx'])),
    '^react-native-keyboard-controller$': keyboardControllerMock,
    // Keep the app's real press handlers; the simulated host has no vibration binding.
    '^react-native-pulsar$': '<rootDir>/screens/__native_tests__/mocks/pulsar.ts',
    '^kinetrell$': `${kinetrell}/dist/index.mjs`,
    '^kinetrell/(core|native)$': `${kinetrell}/dist/$1/index.mjs`,
    '^kinetrell/(.+)$': `${kinetrell}/dist/$1.mjs`,
  },
  transform: { ...preset.transform, '\\.[jt]sx?$': babelTransform, '\\.mjs$': babelTransform },
  setupFilesAfterEnv: ['<rootDir>/screens/__native_tests__/setup.ts'],
  transformIgnorePatterns: preset.transformIgnorePatterns.map((pattern) =>
    pattern.replace('(?!(.pnpm|', `(?!(.pnpm|${TRANSPILE.join('|')}|`),
  ),
};
