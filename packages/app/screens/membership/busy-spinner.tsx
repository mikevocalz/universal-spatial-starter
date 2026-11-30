import { ActivityIndicator, useColorScheme } from 'react-native';
import { semantic } from '@acme/theme';

/** ActivityIndicator takes a colour, not a class: the label colour for the button face. */
export function BusySpinner({ onCta }: { onCta: boolean }) {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return <ActivityIndicator size="small" color={semantic[onCta ? 'on-cta' : 'text'][scheme]} />;
}
