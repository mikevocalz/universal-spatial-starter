/**
 * Native (ios/android) stand-in for RevenueCat's browser mode.
 *
 * react-native-purchases imports its browser mode statically
 * (src/purchases.ts: `import { browserNativeModuleRNPurchases } from
 * "./browser/nativeModule"`). That mode runs only in Expo Go and on the web
 * (https://www.revenuecat.com/docs/getting-started/installation/expo), and it
 * brings in @revenuecat/purchases-js-hybrid-mappings and
 * @revenuecat/purchases-js, about 1 MB of JavaScript; react-native-purchases-ui's
 * preview mode (src/preview/nativeModules.ts) imports the same hybrid mappings.
 * This app never runs in
 * Expo Go: it needs development builds (README.md, "Use Expo development
 * builds ... not Expo Go"), so metro.config.js resolves both imports here for
 * ios and android only. The web build keeps the real packages.
 *
 * Every call throws, so a build that somehow enters browser mode fails loudly
 * instead of selling nothing.
 */
"use strict";

const MESSAGE =
  "RevenueCat browser mode is not bundled on ios/android (apps/mobile/stubs/revenuecat-browser-mode.js). " +
  "Use a development build; Expo Go is not supported in this app.";

function unavailable() {
  throw new Error(MESSAGE);
}

/**
 * Any method read from it throws when called. It stands in for both
 * `browserNativeModuleRNPurchases` and the hybrid mappings' `PurchasesCommon`
 * (static methods only), which are read only in browser mode.
 */
const browserMode = new Proxy(
  {},
  {
    get(_target, prop) {
      return typeof prop === "string" && prop !== "then" ? unavailable : undefined;
    },
  },
);

module.exports = { browserNativeModuleRNPurchases: browserMode, PurchasesCommon: browserMode };
