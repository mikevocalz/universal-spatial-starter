"use strict";

const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const { test } = require("node:test");
const { nativeSentryFeedbackResolver } = require("./sentry-feedback.cjs");

const sdk = { originModulePath: "/root/node_modules/@sentry/react-native/dist/js/sdk.js" };
const feedback = "./feedback/FeedbackFormProvider";

test("Sentry feedback shim is native-only, version-bound, and can be disabled", async () => {
  const resolve = nativeSentryFeedbackResolver("8.38.0", false);
  for (const platform of ["ios", "android"]) {
    const result = resolve(sdk, feedback, platform);
    assert.equal(result.type, "sourceFile");
    const { FeedbackFormProvider } = await import(pathToFileURL(result.filePath));
    const root = { type: "Root" };
    assert.equal(FeedbackFormProvider({ children: root }), root);
  }
  assert.equal(resolve(sdk, feedback, "web"), null);
  assert.equal(resolve(sdk, "./wrapper", "ios"), null);
  assert.equal(resolve({ originModulePath: "/root/packages/app/sdk.js" }, feedback, "ios"), null);
  assert.equal(nativeSentryFeedbackResolver("8.39.0", false)(sdk, feedback, "ios"), null);
  assert.equal(nativeSentryFeedbackResolver("8.38.0", true)(sdk, feedback, "ios"), null);
});
