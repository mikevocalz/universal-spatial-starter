/// <reference types="jest" />
import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import type { ViewProps } from 'react-native';
import { nativeNavigation } from './NativeNavigation.ios';
import type { NativeNavProps } from './native-nav.types';

jest.mock('@acme/ui', () => ({ useSafeInsets: () => ({ right: 8 }) }));
jest.mock('@acme/ui/native', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const Native = jest.requireActual<typeof import('react-native')>('react-native');
  const HostContext = React.createContext(false);
  return {
    HostContext,
    Host: ({ children, ...props }: ViewProps & { children: ReactNode }) => (
      <Native.View testID="swiftui-host" {...props}>
        <HostContext.Provider value>{children}</HostContext.Provider>
      </Native.View>
    ),
  };
});
jest.mock('expo', () => ({
  requireNativeView: (_module: string, name: string) => function SwiftUIView() {
    const React = jest.requireActual<typeof import('react')>('react');
    const { View } = jest.requireActual<typeof import('react-native')>('react-native');
    const { HostContext } = jest.requireMock<{ HostContext: import('react').Context<boolean> }>('@acme/ui/native');
    if (!React.useContext(HostContext)) throw new Error(`${name} must be mounted inside a SwiftUI Host`);
    return <View testID={name} />;
  },
}));

const props: NativeNavProps = {
  items: [], selectedId: null, badges: {},
  rail: true, menuInRail: true, expanded: false, menuOpen: false, hardwareWidth: 84,
  onSelect: jest.fn(), onMenuPress: jest.fn(),
};
const Navigation = nativeNavigation.Navigation;

it('renders only the SwiftUI hardware rail, never a native drawer', async () => {
  await render(<Navigation {...props} />);
  expect(screen.getByTestId('RailView')).toBeOnTheScreen();
  expect(screen.queryByTestId('DrawerView')).toBeNull();
  expect(screen.getByTestId('swiftui-host')).toHaveStyle({ width: 84 });
});

it('renders neither native view on a compact phone even with the Expo drawer open', async () => {
  await render(<Navigation {...props} rail={false} menuInRail={false} menuOpen />);
  expect(screen.queryByTestId('RailView')).toBeNull();
  expect(screen.queryByTestId('DrawerView')).toBeNull();
});
