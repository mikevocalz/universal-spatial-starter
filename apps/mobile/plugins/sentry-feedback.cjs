"use strict";

const path = require("node:path");

const supportedSentryVersion = "8.38.0";
const feedbackPassthrough = path.join(__dirname, "../stubs/sentry-feedback-provider.mjs");

// Sentry.wrap imports the optional feedback UI even when the app doesn't
// register a feedback integration. Keep the SDK, root wrapper and all other
// imports untouched, and fall back to the original graph on SDK upgrades.
function nativeSentryFeedbackResolver(sdkVersion, includeFeedback) {
  if (sdkVersion !== supportedSentryVersion || includeFeedback) return () => null;
  return ({ originModulePath }, moduleName, platform) => {
    if (platform !== "ios" && platform !== "android") return null;
    if (moduleName !== "./feedback/FeedbackFormProvider") return null;
    if (!/[\\/]node_modules[\\/]@sentry[\\/]react-native[\\/]dist[\\/]js[\\/]sdk\.js$/.test(originModulePath)) return null;
    return { type: "sourceFile", filePath: feedbackPassthrough };
  };
}

module.exports = { nativeSentryFeedbackResolver };
