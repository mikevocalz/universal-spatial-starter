"use strict";

const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { dirname, join } = require("node:path");
const { pathToFileURL } = require("node:url");
const { test } = require("node:test");
const { nativeSentryFeedbackResolver } = require("./sentry-feedback.cjs");

test("only the pinned native SDK's unused feedback form is replaced", async () => {
  const pkg = require.resolve("@sentry/react-native/package.json");
  const { version } = require(pkg);
  const originModulePath = join(dirname(pkg), "dist/js/sdk.js");
  const sdk = { originModulePath };
  const request = "./feedback/FeedbackFormProvider";
  assert.match(readFileSync(originModulePath, "utf8"), /import \{ FeedbackFormProvider \} from '\.\/feedback\/FeedbackFormProvider'/);
  const resolve = nativeSentryFeedbackResolver(version, false);
  for (const platform of ["ios", "android"]) {
    const result = resolve(sdk, request, platform);
    assert.equal(result?.type, "sourceFile");
    const { FeedbackFormProvider } = await import(pathToFileURL(result.filePath));
    const children = Object.freeze({ effect: "root component" });
    assert.equal(FeedbackFormProvider({ children }), children);
  }
  assert.equal(resolve(sdk, request, "web"), null);
  assert.equal(resolve(sdk, "./tracing", "ios"), null);
  assert.equal(resolve({ originModulePath: "/repo/sdk.js" }, request, "ios"), null);
  assert.equal(nativeSentryFeedbackResolver("8.29.0", false)(sdk, request, "ios"), null);
  assert.equal(nativeSentryFeedbackResolver(version, true)(sdk, request, "ios"), null);
});
