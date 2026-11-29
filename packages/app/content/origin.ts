import { Platform } from 'react-native';

/**
 * The origin that serves `/payload-api`. On web it is the page's own origin;
 * the app reads `EXPO_PUBLIC_APP_URL` (apps/mobile/.env.example), a public URL.
 */
export function contentOrigin(): string {
  if (Platform.OS === 'web') return '';
  return process.env.EXPO_PUBLIC_APP_URL ?? 'http://localhost:3000';
}
