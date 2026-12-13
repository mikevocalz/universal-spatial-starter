/**
 * Supplies upstream sources for pods unavailable from the CocoaPods index:
 *
 * - SimdUTF: NitroModules imports margelo/simdutf-swift, which is SwiftPM-only.
 *   The patched react-native-nitro-modules ships a podspec for it
 *   (patches/react-native-nitro-modules@*.patch, apple/cocoapods/SimdUTF.podspec).
 * - RiveRuntime: @rive-app/react-native pins rive-ios 6.31.0, newer than the
 *   last version on trunk (6.29.0). The podspec comes from the rive-ios tag.
 *   RIVE_RUNTIME_IOS_VERSION overrides it, as it does for RNRive.podspec.
 */
const { withDangerousMod } = require('expo/config-plugins');
const fs = require('node:fs');
const path = require('node:path');

const RIVE_RUNTIME_DEFAULT = '6.31.0';

function podLines() {
  const rive = process.env.RIVE_RUNTIME_IOS_VERSION || RIVE_RUNTIME_DEFAULT;
  return [
    `  nitro_modules_dir = File.dirname(\`node --print "require.resolve('react-native-nitro-modules/package.json')"\`.strip)`,
    `  pod 'SimdUTF', :podspec => File.join(nitro_modules_dir, 'apple/cocoapods/SimdUTF.podspec')`,
    `  pod 'RiveRuntime', :podspec => 'https://raw.githubusercontent.com/rive-app/rive-ios/${rive}/RiveRuntime.podspec'`,
    // react-native-purchases and its UI require hybrid 21.8.0, which pins iOS 5.108.0.
    "  rc_hybrid = { :git => 'https://github.com/RevenueCat/purchases-hybrid-common.git', :commit => '1e24cc1b5acb284af63ec3539f93a10e4c02c0b6' }",
    "  rc_ios = { :git => 'https://github.com/RevenueCat/purchases-ios.git', :commit => '9d6421b650561727808154ebe90082028690ec56' }",
    "  pod 'RevenueCat', rc_ios.dup",
    "  pod 'RevenueCatUI', rc_ios.dup",
    "  pod 'PurchasesHybridCommon', rc_hybrid.dup",
    "  pod 'PurchasesHybridCommonUI', rc_hybrid.dup",
  ].join('\n');
}

module.exports = function withNitroV1Pods(config) {
  return withDangerousMod(config, [
    'ios',
    (cfg) => {
      const podfile = path.join(cfg.modRequest.platformProjectRoot, 'Podfile');
      const begin = '  # @generated begin nitro-v1-pods (apps/mobile/plugins/withNitroV1Pods.js)';
      const end = '  # @generated end nitro-v1-pods';
      const block = `${begin}\n${podLines()}\n${end}\n`;
      let contents = fs.readFileSync(podfile, 'utf8');
      const start = contents.indexOf(begin);
      if (start !== -1) {
        const stop = contents.indexOf(end, start) + end.length + 1;
        contents = contents.slice(0, start) + contents.slice(stop);
      }
      const anchor = contents.search(/^\s*use_react_native!\(/m);
      if (anchor === -1) {
        throw new Error('withNitroV1Pods: could not find use_react_native! in the Podfile');
      }
      const result = { contents: contents.slice(0, anchor) + block + contents.slice(anchor) };
      fs.writeFileSync(podfile, result.contents);
      return cfg;
    },
  ]);
};
