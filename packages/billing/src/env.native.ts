// Expo inlines EXPO_PUBLIC_* only when the full name is written out, so each
// key is read by name here (https://docs.expo.dev/guides/environment-variables/).
import { Platform } from 'react-native';

export interface RevenueCatKeySource {
  readonly key: string | undefined;
  /** The variable name, for the dev warning. Never the value. */
  readonly envVar: string;
}

export function revenueCatKey(): RevenueCatKeySource {
  if (Platform.OS === 'ios') return { key: process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY, envVar: 'EXPO_PUBLIC_REVENUECAT_IOS_API_KEY' };
  return { key: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY, envVar: 'EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY' };
}
