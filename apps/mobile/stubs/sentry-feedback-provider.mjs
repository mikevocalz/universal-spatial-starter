// The starter does not use Sentry's feedback widget. Keep React children
// (including the root) mounted without the modal provider.
export function FeedbackFormProvider({ children }) {
  return children;
}
