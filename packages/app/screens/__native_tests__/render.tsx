/// <reference types="jest" />
import { NavigationContainer } from '@react-navigation/native';
import { render } from '@testing-library/react-native';
import type { ReactElement, ReactNode } from 'react';

// solito's native Link navigates through React Navigation, as the app's
// stack does (apps/mobile), so a screen renders inside a navigation container.
function Providers({ children }: { children: ReactNode }) {
  return <NavigationContainer>{children}</NavigationContainer>;
}

export function renderScreen(ui: ReactElement) {
  return render(ui, { wrapper: Providers });
}
