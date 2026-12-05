const stripeFields = require('../stubs/stripe-runtime-metadata.json');

function projectIosPackageMetadata(context, moduleName, platform, resolve, read = require) {
  if (platform !== 'ios' || moduleName !== '../../package.json') return;
  const origin = context.originModulePath.replace(/\\/g, '/');

  // StripeProvider sends only these three fields as SDK identity.
  if (!origin.endsWith('/node_modules/@stripe/stripe-react-native/src/components/StripeProvider.tsx')) return;

  const original = resolve(context, moduleName, platform);
  if (original.type !== 'sourceFile') return original;
  const metadata = read(original.filePath);
  return Object.entries(stripeFields).every(([key, value]) => metadata[key] === value)
    ? { type: 'sourceFile', filePath: require.resolve('../stubs/stripe-runtime-metadata.json') }
    : original;
}

module.exports = { projectIosPackageMetadata };
