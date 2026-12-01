// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const { dirname } = require('node:path');
const { barrelRules } = require('@acme/config/eslint/barrels.mjs');
const { FORBID_APP_ROOT_BARREL } = require('@acme/config/eslint/boundaries.mjs');

// Expo Router route modules re-export one screen as their default export.
// That is a route binding, not a barrel.
const routeModules = ['app/**'];
// This file's directory. `__dirname` is not among the globals expo's flat
// config declares for .js files, so take it from require.resolve.
const here = dirname(require.resolve('./package.json'));

const reactNativeVisuals = {
  name: 'react-native',
  importNames: [
    'View', 'Text', 'Pressable', 'TextInput', 'Button', 'Switch', 'Modal',
    'ScrollView', 'FlatList', 'SectionList', 'Image',
  ],
  message:
    'Visual primitives belong in @acme/ui. Direct react-native imports are reserved for non-visual platform APIs and hooks.',
};

module.exports = defineConfig([
  expoConfig,
  barrelRules({ packageDir: here, allow: routeModules }),
  {
    // Vendored runtimes copied in by tooling/copy-*-web-assets.mjs, not source.
    ignores: ['dist/*', 'public/canvaskit/**', 'public/skia-wasm/**', 'public/viro/**'],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [reactNativeVisuals, FORBID_APP_ROOT_BARREL],
          patterns: [
            {
              group: ['@expo/ui', '@expo/ui/*', '@expo/html-elements'],
              message:
                'Expo UI is wrapped by @acme/ui. Consume the workspace UI contract instead of importing platform UI directly.',
            },
            {
              group: [
                'gsap', 'gsap/*', 'framer-motion', 'framer-motion/*', 'lenis', 'lenis/*',
                '@studio-freight/lenis', '@studio-freight/lenis/*',
                '@react-three/fiber', '@react-three/fiber/*',
                '@react-three/drei', '@react-three/drei/*',
              ],
              message:
                'Browser-only animation/rendering libraries stay out of apps/mobile; use Kinetrell (kinetrell/native), Gesture Handler and Skia.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'Browser globals are not available in the native app.' },
        { name: 'document', message: 'DOM APIs are not available in the native app.' },
      ],
    },
  },
]);
