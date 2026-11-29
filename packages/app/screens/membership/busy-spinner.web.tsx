import { ActivityIndicator } from 'react-native';
import { View } from '@acme/ui/tw';

/**
 * The web spinner takes the label colour from CSS (`currentColor`), so the
 * web build does not need @acme/theme's `semantic` map. Importing it from a
 * membership module keeps it in the shared theme module on every route.
 */
export function BusySpinner({ onCta }: { onCta: boolean }) {
  return (
    <View aria-hidden className={onCta ? 'text-on-cta' : 'text-text'}>
      <ActivityIndicator size="small" color="currentColor" />
    </View>
  );
}
