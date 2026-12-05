import { Redirect, useFocusEffect } from 'expo-router';
import { use, useCallback } from 'react';
import { payloadTransport } from '@acme/app/account/auth-client';
import { Button } from '@acme/ui/Button';
import { ScrollView } from '@acme/ui/scroll-view';
import { H1, Text, View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { AdminPrincipalContext } from '../../admin/context';
import { fetchAdminCustomers, type CustomersResult } from '../../admin/customers';

export default function NativeCustomersRoute() {
  const principal = use(AdminPrincipalContext);
  if (!principal) return null;
  return <CustomersDirectory key={principal} principal={principal} />;
}

function CustomersDirectory({ principal }: { principal: string }) {
  const store = useInstanceStore(() => ({ page: 1, retry: 0, result: null as CustomersResult | null }));
  const { page, retry, result } = useStore(store);
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    store.setState({ result: null });
    const timeout = setTimeout(() => {
      controller.abort();
      store.setState({ result: { kind: 'error' } });
    }, 8000);
    void fetchAdminCustomers(payloadTransport(), principal, page, controller.signal).then(reply => {
      clearTimeout(timeout);
      if (!controller.signal.aborted) store.setState({ result: reply });
    });
    return () => {
      controller.abort();
      clearTimeout(timeout);
      store.setState({ result: null });
    };
  }, [principal, page, retry, store]));
  if (result?.kind === 'denied') return <Redirect href="/" />;
  const data = result?.kind === 'ready' ? result.data : null;
  const changePage = (next: number) => store.setState({ page: next, result: null });
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic">
      <View className="gap-4 p-5">
        <H1 className="text-3xl font-semibold text-text">Customer directory</H1>
        {!result ? <Text accessibilityLiveRegion="polite">Loading customers…</Text> : null}
        {result?.kind === 'error' ? (
          <View className="items-start gap-2">
            <Text accessibilityLiveRegion="polite">Couldn’t load customers.</Text>
            <Button title="Try again" variant="outline" onPress={() => store.setState({ retry: retry + 1, result: null })} />
          </View>
        ) : null}
        {data ? (
          <View className="gap-3">
            {data.customers.length ? data.customers.map(customer => (
              <View className="gap-1 rounded-xl border border-border p-4" key={customer.id}>
                <Text className="font-semibold text-text">{customer.name || 'Unnamed customer'}</Text>
                <Text className="text-text-muted">{customer.email}</Text>
              </View>
            )) : <Text accessibilityLiveRegion="polite">No customers on this page.</Text>}
            <View className="flex-row flex-wrap items-center gap-3">
              <Button title="Previous" variant="outline" disabled={page <= 1} onPress={() => changePage(page - 1)} />
              <Text accessibilityLiveRegion="polite">{`Page ${page}`}</Text>
              <Button title="Next" variant="outline" disabled={!data.hasNextPage} onPress={() => changePage(page + 1)} />
            </View>
          </View>
        ) : null}
      </View>
    </ScrollView>
  );
}
