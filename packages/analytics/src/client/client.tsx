// TS resolution anchor — bundlers load the .native/.web forks.
export {
  analytics,
  AnalyticsRoot,
  useAnalytics,
  useAnalyticsConsent,
  useAnalyticsStatus,
  useConsentPromptVisible,
  useFlagsLoaded,
  useFlagValue,
  useSensitiveScreen,
} from './client.web';
