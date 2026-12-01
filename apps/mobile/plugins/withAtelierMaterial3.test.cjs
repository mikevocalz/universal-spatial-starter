const assert = require('node:assert/strict');
const test = require('node:test');
const { addMaterialDependency, setMaterial3Theme } = require('./withAtelierMaterial3');

test('switches AppTheme to Material 3 without disturbing the Expo splash style or existing items', () => {
  const app = { $: { name: 'AppTheme', parent: 'Theme.AppCompat.DayNight.NoActionBar' }, item: [{ $: { name: 'colorPrimary' }, _: '@color/colorPrimary' }] };
  const splash = { $: { name: 'Theme.App.SplashScreen', parent: 'Theme.SplashScreen' }, item: [{ $: { name: 'postSplashScreenTheme' }, _: '@style/AppTheme' }] };
  const styles = { resources: { style: [app, splash] } };
  const before = structuredClone(styles);
  assert.deepEqual(setMaterial3Theme(styles), {
    resources: { style: [{ ...before.resources.style[0], $: { name: 'AppTheme', parent: 'Theme.Material3.DayNight.NoActionBar' } }, before.resources.style[1]] },
  });
});

test('makes the app dependency direct and leaves it alone on repeat prebuild', () => {
  const gradle = 'buildscript {\n    dependencies { classpath("keep:this:1") }\n}\n\ndependencies {\n    implementation("com.facebook.react:react-android")\n}\n';
  const patched = addMaterialDependency(gradle);
  assert.match(patched, /^dependencies \{\n    implementation\('com.google.android.material:material:1.13.0'\)/m);
  assert.equal(addMaterialDependency(patched), patched);
  assert.match(patched, /classpath\("keep:this:1"\)/);
});
