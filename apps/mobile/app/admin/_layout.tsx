import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { Drawer, DrawerContentScrollView, DrawerItem, type DrawerContentComponentProps } from 'expo-router/drawer';
import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { auth, payloadTransport } from '@acme/app/account/auth-client';
import { Text, View } from '@acme/ui/tw';
import { AdminOverviewContext, AdminPrincipalContext } from '../../admin/context';
import { parseAdminOverview, type AdminOverview } from '../../admin/overview';

// Expo Router owns the initial route for this layout, including deep links.
export const unstable_settings = { initialRouteName: 'index' };

type Result = { principalId: string; overview: AdminOverview | null };
function AdminDrawerContent(props: DrawerContentComponentProps) {
  const router = useRouter();
  const selected = props.state.routeNames[props.state.index];
  const select = (name: 'index' | 'customers' | 'products') => {
    props.navigation.navigate(name);
    props.navigation.closeDrawer();
  };
  return (
    <DrawerContentScrollView {...props}>
      <DrawerItem label="Overview" focused={selected === 'index'} onPress={() => select('index')} />
      <DrawerItem label="Products" focused={selected === 'products'} onPress={() => select('products')} />
      <DrawerItem label="Customers" focused={selected === 'customers'} onPress={() => select('customers')} />
      <DrawerItem label="Return to storefront" onPress={() => router.replace('/')} />
    </DrawerContentScrollView>
  );
}

export default function AdminLayout() {
  const { user, isPending, error } = auth().useSession();
  const principalId = !isPending && !error ? user?.id : undefined;
  const [appState, setAppState] = useState(() => AppState.currentState);
  const [result, setResult] = useState<Result | null>(null);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      setResult(null);
      setAppState(state);
    });
    return () => sub.remove();
  }, []);

  useFocusEffect(useCallback(() => {
    setResult(null);
    if (!principalId || appState !== 'active') return;
    const controller = new AbortController();
    // A kept-open screen must not retain private totals indefinitely after an
    // administrator is demoted elsewhere. Never retry an unauthorized read.
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const timeout = setTimeout(() => {
      if (controller.signal.aborted) return;
      controller.abort();
      setResult({ principalId, overview: null });
    }, 8000);
    void (async () => {
      let overview: AdminOverview | null = null;
      try {
        const transport = payloadTransport();
        const headers = await transport.headers?.();
        if (controller.signal.aborted) return;
        const response = await fetch(new URL('/payload-api/admin-workspace/overview', transport.baseUrl).toString(), {
          headers, credentials: transport.credentials,
          method: 'GET', redirect: 'error', cache: 'no-store', signal: controller.signal,
        });
        if (response.ok) overview = parseAdminOverview(await response.json(), principalId);
      } catch {
        // No cached permission or private data is reused after a failed read.
      } finally {
        clearTimeout(timeout);
      }
      if (!controller.signal.aborted) {
        setResult({ principalId, overview });
        if (overview) refreshTimer = setTimeout(() => setRefresh((value) => value + 1), 30_000);
      }
    })();
    return () => {
      controller.abort();
      clearTimeout(timeout);
      clearTimeout(refreshTimer);
      setResult(null);
    };
  }, [appState, principalId, refresh]));

  if (!isPending && !principalId) return <Redirect href="/" />;
  if (appState !== 'active' || !result || result.principalId !== principalId) {
    return <View className="flex-1 items-center justify-center"><Text accessibilityRole="text">Checking admin access…</Text></View>;
  }
  if (!result.overview) return <Redirect href="/" />;
  return (
    <AdminOverviewContext value={result.overview}>
      <AdminPrincipalContext value={result.principalId}>
        <Drawer drawerContent={(props) => <AdminDrawerContent {...props} />} screenOptions={{ drawerPosition: 'left' }}>
          <Drawer.Screen name="index" options={{ title: 'Atelier Admin' }} />
          <Drawer.Screen name="products" options={{ title: 'Products' }} />
          <Drawer.Screen name="customers" options={{ title: 'Customers' }} />
        </Drawer>
      </AdminPrincipalContext>
    </AdminOverviewContext>
  );
}
