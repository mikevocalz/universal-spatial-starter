import { swiftUIColors, type Scheme } from '@acme/theme';
import { useColorScheme } from 'react-native';

/**
 * The SwiftUI colour roles for the scheme the app is showing. The app follows
 * the system scheme (W1 decision 12; apps/mobile/app/_layout.tsx reads
 * `useColorScheme()` too), so this reads the same source.
 */
export function useSwiftUIColors(): { scheme: Scheme; colors: ReturnType<typeof swiftUIColors> } {
  const scheme: Scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return { scheme, colors: swiftUIColors(scheme) };
}
