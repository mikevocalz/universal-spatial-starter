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
  items: [], drawerSections: [], selectedId: null, badges: {},
  rail: true, menuInRail: true, expanded: false, menuOpen: false, hardwareWidth: 84,
  onSelect: jest.fn(), onMenuPress: jest.fn(), onDrawerClose: jest.fn(),
};
const Navigation = nativeNavigation.Navigation;

it('hosts both SwiftUI views and leaves the closed drawer out of hit testing', async () => {
  await render(<Navigation {...props} />);
  expect(screen.getByTestId('RailView')).toBeOnTheScreen();
  expect(screen.getByTestId('DrawerView')).toBeOnTheScreen();
  const [rail, drawer] = screen.getAllByTestId('swiftui-host');
  expect(rail).toHaveStyle({ width: 84 });
  expect(drawer).toHaveStyle({ left: 0, right: 84 });
  expect(drawer).toHaveProp('pointerEvents', 'none');
});

it('hosts an open drawer over the content on a phone without the rail', async () => {
  await render(<Navigation {...props} rail={false} menuInRail={false} menuOpen />);
  expect(screen.queryByTestId('RailView')).toBeNull();
  expect(screen.getByTestId('DrawerView')).toBeOnTheScreen();
  expect(screen.getByTestId('swiftui-host')).toHaveStyle({ left: 0, right: 0 });
  expect(screen.getByTestId('swiftui-host')).toHaveProp('pointerEvents', 'auto');
});
