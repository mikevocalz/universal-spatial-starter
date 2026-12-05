import { Drawer } from 'expo-router/drawer';
import { useColorScheme, useWindowDimensions } from 'react-native';
import { semantic } from '@acme/theme';
import { StorefrontDrawer } from '../../navigation/StorefrontDrawer';

export const unstable_settings = { initialRouteName: '(shop)' };

/** One Expo Router drawer owns the entire shopper stack, preserving its tabs and history. */
export default function StorefrontLayout() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { width } = useWindowDimensions();
  return (
    <Drawer
      drawerContent={(props) => <StorefrontDrawer {...props} />}
      screenOptions={{
        headerShown: false,
        drawerPosition: 'left',
        drawerType: 'front',
        drawerStyle: { width: Math.min(360, Math.max(0, width * 0.8)), backgroundColor: semantic['surface-raised'][scheme] },
        swipeEnabled: true,
      }}
    >
      <Drawer.Screen name="(shop)" />
    </Drawer>
  );
}
