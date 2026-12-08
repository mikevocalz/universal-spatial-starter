// The app uses Sentry for diagnostics, without a feedback widget. Preserve
// the root tree while leaving the unused feedback modal out of native JS.
export function FeedbackFormProvider({ children }) {
  return children;
}
