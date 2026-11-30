import { useColorScheme } from 'react-native';

/** Native navigation and Uniwind both follow the app's effective Appearance. */
export function useEffectiveScheme(): 'light' | 'dark' {
  return useColorScheme() === 'dark' ? 'dark' : 'light';
}
