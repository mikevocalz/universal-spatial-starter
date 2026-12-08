import { Redirect, useFocusEffect } from 'expo-router';
import { use, useCallback } from 'react';
import { payloadTransport } from '@acme/app/account/auth-client';
import { Button } from '@acme/ui/Button';
import { TextField } from '@acme/ui/TextField';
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
  const store = useInstanceStore(() => ({ page: 1, retry: 0, input: '', term: '', result: null as CustomersResult | null }));
  const { page, retry, input, term, result } = useStore(store);
  // Clear search text as well as private results when the screen loses focus.
  useFocusEffect(useCallback(() => () => {
    store.setState({ page: 1, input: '', term: '', result: null });
  }, [store]));
  useFocusEffect(useCallback(() => {
    const controller = new AbortController();
    const isCurrent = () => {
      const current = store.getState();
      return current.page === page && current.retry === retry && current.term === term;
    };
    store.setState({ result: null });
    const timeout = setTimeout(() => {
      controller.abort();
      if (isCurrent()) store.setState({ result: { kind: 'error' } });
    }, 8000);
    void fetchAdminCustomers(payloadTransport(), principal, page, controller.signal, undefined, term).then(reply => {
      clearTimeout(timeout);
      if (!controller.signal.aborted && isCurrent()) store.setState({ result: reply });
    });
    return () => {
      controller.abort();
      clearTimeout(timeout);
      store.setState({ result: null });
    };
  }, [principal, page, retry, store, term]));
  if (result?.kind === 'denied') return <Redirect href="/" />;
  const data = result?.kind === 'ready' ? result.data : null;
  const changePage = (next: number) => store.setState({ page: next, result: null });
  const submit = () => {
    const value = store.getState().input.trim();
    if (value.length < 2 || value.length > 120 || /[\x00-\x1f\x7f]/.test(value)) return;
    store.setState(state => ({ term: value, page: 1, retry: state.retry + 1, result: null }));
  };
  const reset = () => store.setState(state => ({ page: 1, input: '', term: '', retry: state.retry + 1, result: null }));
  return (
    <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
      <View className="w-full max-w-content-wide gap-4 self-center px-4 py-6 md:px-10 md:py-8">
        <H1 className="my-0 font-display text-3xl font-bold text-text md:text-4xl">Customer directory</H1>
        <TextField
          label="Search by name or email" value={input} maxLength={120}
          onChangeText={value => store.setState({ input: value.slice(0, 120) })}
          onSubmitEditing={submit} autoCorrect={false} autoCapitalize="none" textContentType="none" returnKeyType="search"
        />
        <View className="flex-row flex-wrap gap-3">
          <Button title="Search" disabled={input.trim().length < 2 || /[\x00-\x1f\x7f]/.test(input)} onPress={submit} />
          {input || term ? <Button title="Reset search" variant="outline" onPress={reset} /> : null}
        </View>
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
              <View className="gap-1 rounded-surface border border-border bg-surface-raised p-4" key={customer.id}>
                <Text className="font-semibold text-text">{customer.name || 'Unnamed customer'}</Text>
                <Text className="text-text-muted">{customer.email}</Text>
              </View>
            )) : <Text accessibilityLiveRegion="polite">{term ? 'No customers match your search.' : 'No customers on this page.'}</Text>}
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
