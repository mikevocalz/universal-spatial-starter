// React Native's jest resolver plus the rule Reanimated's own jest resolver
// (react-native-reanimated/jest/resolver.js) applies: Worklets, and a fixed set of
// Reanimated modules, resolve to their JS-only builds under jest, since the
// native ones need the Worklets runtime. Reanimated's resolver cannot be used
// as is under pnpm: it tests `basedir.includes('react-native-worklets')`, and
// pnpm's store folder for Reanimated is named
// `react-native-reanimated@4.7.1_react-native-worklets@0.13.0_...`, so every
// Reanimated file would lose its native build. This copy matches the package
// that owns `basedir` instead.
const preset = require('jest-expo/ios/jest-preset');

const reactNative = require(preset.resolver);

// Kept in step with react-native-reanimated@4.7.1 jest/resolver.js.
const REANIMATED_JS_ONLY = new Set([
  'initializers',
  'mutables',
  'mappers',
  'ConfigHelper',
  'UpdateLayoutAnimations',
  'useAnimatedRef',
  'useAnimatedStyle',
  'WorkletEventHandler',
  'JSPropsUpdater',
  'updateProps',
  'util',
]);
const REANIMATED_JS_ONLY_PATHS = ['css/component/AnimatedComponent'];

/** The package a directory belongs to: the last `node_modules/<name>` (or `<scope>/<name>`) in it. */
function owner(dir) {
  const path = dir.split('\\').join('/');
  const at = path.lastIndexOf('/node_modules/');
  if (at === -1) return null;
  const [first, second] = path.slice(at + '/node_modules/'.length).split('/');
  return first?.startsWith('@') ? `${first}/${second}` : (first ?? null);
}

const webFirst = (options) => ({ ...options, extensions: ['.web.ts', '.web.tsx', '.web.js', ...(options.extensions ?? [])] });
const jsOnly = (options) => ({ ...options, extensions: options.extensions?.filter((ext) => !ext.includes('native')) });

module.exports = (request, options) => {
  const pkg = owner(options.basedir);
  const basename = request.split('/').pop();
  const reanimatedJsOnly =
    pkg === 'react-native-reanimated' &&
    request.startsWith('.') &&
    (REANIMATED_JS_ONLY.has(basename) || REANIMATED_JS_ONLY_PATHS.some((path) => request.endsWith(path)));
  const worklets = pkg === 'react-native-worklets' || request === 'react-native-worklets' || request.startsWith('react-native-worklets/');
  // With Worklets on its JS-only build there is no UI runtime to hand Gesture
  // Handler; its web build of this one module skips the hand-over.
  if (pkg === 'react-native-gesture-handler' && basename === 'installUIRuntimeBindings') return reactNative(request, webFirst(options));
  return reactNative(request, reanimatedJsOnly || worklets ? jsOnly(options) : options);
};
