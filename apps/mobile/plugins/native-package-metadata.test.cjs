const assert = require('node:assert/strict');
const { test } = require('node:test');
const { projectIosPackageMetadata } = require('./native-package-metadata.cjs');

const stripe = '/fixture/node_modules/@stripe/stripe-react-native/src/components/StripeProvider.tsx';
const original = { type: 'sourceFile', filePath: '/original/package.json' };
const stripeMetadata = {
  name: '@stripe/stripe-react-native',
  version: '0.81.0',
  repository: 'https://github.com/stripe/stripe-react-native',
  scripts: { lint: 'eslint' },
};

test('projects only the inspected Stripe identity on iOS', () => {
  const out = projectIosPackageMetadata({ originModulePath: stripe }, '../../package.json', 'ios',
    () => original, () => stripeMetadata);
  assert.deepEqual(require(out.filePath), {
    name: stripeMetadata.name, repository: stripeMetadata.repository, version: stripeMetadata.version,
  });
});

test('preserves full metadata for other importer paths, platforms and package versions', () => {
  const fail = () => assert.fail('unexpected metadata resolution');
  for (const platform of ['android', 'web', null]) {
    assert.equal(projectIosPackageMetadata({ originModulePath: stripe }, '../../package.json', platform, fail), undefined);
  }
  assert.equal(projectIosPackageMetadata({ originModulePath: stripe.replace('StripeProvider', 'Other') },
    '../../package.json', 'ios', fail), undefined);
  assert.equal(projectIosPackageMetadata({ originModulePath: stripe }, '../package.json', 'ios', fail), undefined);
  assert.equal(projectIosPackageMetadata({ originModulePath: stripe }, '../../package.json', 'ios',
    () => original, () => ({ ...stripeMetadata, repository: { url: stripeMetadata.repository } })), original);
  assert.equal(projectIosPackageMetadata({ originModulePath: stripe }, '../../package.json', 'ios',
    () => original, () => ({ ...stripeMetadata, version: '0.81.1' })), original);

});


test('leaves non-source resolutions unchanged', () => {
  const empty = { type: 'empty' };
  assert.equal(projectIosPackageMetadata({ originModulePath: stripe }, '../../package.json', 'ios', () => empty,
    () => assert.fail('must not read a non-source result')), empty);
});
