import { useEffect } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Button, useInstanceStore, useStore } from '@acme/ui';
import { ScrollView } from '@acme/ui/scroll-view';
import { H1, Pressable, Text, View } from '@acme/ui/tw';
import { staffOrderTotal, type StaffOrderPage, type StaffOrderSource } from '@acme/app/admin/staff-orders';
import { payloadTransport } from '@acme/app/account/auth-client';

export default function StaffOrders() {
  const focused = useIsFocused();
  const store = useInstanceStore<{ source?: StaffOrderSource; page: number; retry: number; data?: StaffOrderPage; error: string; expanded?: string }>(() => ({ page: 1, retry: 0, error: '' }));
  const { source, page, retry, data, error, expanded } = useStore(store);
  useEffect(() => {
    if (!focused) return;
    const controller = new AbortController();
    const transport = payloadTransport();
    const params = new URLSearchParams({ page: String(page) });
    if (source) params.set('source', source);
    void (async () => {
      const res = await fetch(transport.baseUrl + '/payload-api/admin-workspace/orders?' + params, { headers: await transport.headers?.(), credentials: transport.credentials, signal: controller.signal });
      if (!res.ok) throw Error();
      const data = await res.json() as StaffOrderPage;
      if (!controller.signal.aborted) store.setState({ data, error: '' });
    })().catch(() => { if (!controller.signal.aborted) store.setState({ error: 'Orders could not be loaded. Try again.' }); });
    return () => { controller.abort(); store.setState({ data: undefined, expanded: undefined }); };
  }, [focused, source, page, retry, store]);
  const choose = (next: StaffOrderSource) => store.setState({ source: next, page: 1, error: '', expanded: undefined });
  return <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
    <View className="gap-4 px-4 py-6"><H1 className="font-display text-3xl text-text">Orders</H1>
      <View className="flex-row flex-wrap gap-2">
        <Button title="Medusa orders" variant={data?.source === 'medusa' ? 'solid' : 'outline'} onPress={() => choose('medusa')} />
        {(data?.demoEnabled || !data) && <Button title="Demo checkout" variant={data?.source === 'demo' ? 'solid' : 'outline'} onPress={() => choose('demo')} />}
        <Button title="Refresh" variant="ghost" onPress={() => store.setState(s => ({ retry: s.retry + 1, error: '' }))} />
      </View>
      {error || !data || !data.connected || data.orders.length === 0 ? <Text accessibilityLiveRegion="polite" className="text-text-muted">{error || (!data ? 'Loading orders…' : !data.connected ? 'This dashboard has no connection to the Medusa order service.' : 'No orders on this page.')}</Text> : null}
      {data?.orders.map(order => <View className="gap-2 border-b border-border py-3" key={order.id}>
        <Pressable role="button" aria-expanded={expanded === order.id} className="min-h-14 justify-center" onPress={() => store.setState({ expanded: expanded === order.id ? undefined : order.id })}>
          <Text className="font-display text-lg text-text">{order.reference} · {staffOrderTotal(order)}</Text>
          <Text className="text-text-muted">{new Date(order.date).toLocaleDateString()} · {order.status.replaceAll('_', ' ')}</Text>
        </Pressable>
        {expanded === order.id && <View className="gap-1"><Text>Payment · {order.payment}</Text><Text>Delivery · {order.fulfillment}</Text>
          {order.items.map((line, index) => <Text key={index}>{line.quantity} × {line.name}</Text>)}</View>}
      </View>)}
      {(page > 1 || data?.hasNext) && <View className="flex-row gap-2">
        <Button title="Previous" variant="outline" disabled={page === 1} onPress={() => store.setState({ page: page - 1 })} />
        <Button title="Next" variant="outline" disabled={!data?.hasNext} onPress={() => store.setState({ page: page + 1 })} />
      </View>}
    </View>
  </ScrollView>;
}
