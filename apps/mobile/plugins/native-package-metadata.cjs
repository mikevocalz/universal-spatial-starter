const path = require('node:path');

const stripeFields = require('../stubs/stripe-runtime-metadata.json');
const reactNativeFields = require('../stubs/react-native-runtime-version.json');

function projectIosPackageMetadata(context, moduleName, platform, resolve, read = require) {
  if (platform !== 'ios') return;
  const origin = context.originModulePath.replace(/\\/g, '/');
  let expected;
  let projection;

  // StripeProvider sends only these three fields as SDK identity.
  if (moduleName === '../../package.json' &&
      origin.endsWith('/node_modules/@stripe/stripe-react-native/src/components/StripeProvider.tsx')) {
    expected = stripeFields;
    projection = require.resolve('../stubs/stripe-runtime-metadata.json');
  } else if (moduleName === 'react-native/package.json' &&
      origin.endsWith('/node_modules/@reactvision/react-viro/dist/components/ViroXRSceneNavigator.js')) {
    // The pinned Viro's navigator reads RN's version for its XR capability check.
    const viro = read(path.resolve(path.dirname(origin), '../../package.json'));
    if (viro.version !== '3.3.0-moyo.3') return;
    expected = reactNativeFields;
    projection = require.resolve('../stubs/react-native-runtime-version.json');
  } else {
    return;
  }

  const original = resolve(context, moduleName, platform);
  if (original.type !== 'sourceFile') return original;
  const metadata = read(original.filePath);
  return Object.entries(expected).every(([key, value]) => metadata[key] === value)
    ? { type: 'sourceFile', filePath: projection }
    : original;
}

module.exports = { projectIosPackageMetadata };
