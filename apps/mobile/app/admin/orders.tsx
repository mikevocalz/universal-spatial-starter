import { useEffect } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { Button, useInstanceStore, useStore } from '@acme/ui';
import { ScrollView } from '@acme/ui/scroll-view';
import { H1, Pressable, Text, View } from '@acme/ui/tw';
import { staffOrderPaymentLabel, staffOrderSalesperson, staffOrderTotal, type StaffOrderPage } from '@acme/app/admin/staff-orders';
import { payloadTransport } from '@acme/app/account/auth-client';

export default function StaffOrders() {
  const focused = useIsFocused();
  const store = useInstanceStore<{ trail: string[]; retry: number; data?: StaffOrderPage; error: string; expanded?: string }>(() => ({ trail: [], retry: 0, error: '' }));
  const { trail, retry, data, error, expanded } = useStore(store);
  const cursor = trail.at(-1);
  const page = trail.length + 1;
  useEffect(() => {
    if (!focused) return;
    const controller = new AbortController();
    const transport = payloadTransport();
    const params = new URLSearchParams({ source: 'all' });
    if (cursor) params.set('cursor', cursor);
    void (async () => {
      const res = await fetch(transport.baseUrl + '/payload-api/admin-workspace/orders?' + params, { headers: await transport.headers?.(), credentials: transport.credentials, signal: controller.signal });
      if (!res.ok) throw Error();
      const data = await res.json() as StaffOrderPage;
      if (!controller.signal.aborted) store.setState({ data, error: '' });
    })().catch(() => { if (!controller.signal.aborted) store.setState({ error: 'Orders could not be loaded. Try again.' }); });
    return () => { controller.abort(); store.setState({ data: undefined, expanded: undefined }); };
  }, [focused, cursor, retry, store]);
  return <ScrollView className="flex-1 bg-bg" contentInsetAdjustmentBehavior="automatic">
    <View className="gap-4 px-4 py-6"><H1 className="font-display text-3xl text-text">Orders</H1>
      <View className="flex-row flex-wrap items-center gap-2">
        <Text className="text-text-muted">All orders · Newest first</Text>
        <Button title="Refresh" variant="ghost" onPress={() => store.setState(s => ({ trail: [], retry: s.retry + 1, error: '', data: undefined }))} />
      </View>
      {error || !data || (!data.orders.length && data.medusaStatus === 'available') ? <Text accessibilityLiveRegion="polite" className="text-text-muted">{error || (!data ? 'Loading orders…' : 'No orders yet.')}</Text> : null}
      {data?.medusaStatus && data.medusaStatus !== 'available' ? <Text accessibilityLiveRegion="polite" className="text-text-muted">
        {data.medusaStatus === 'not-configured' ? 'Medusa orders aren’t connected here yet.' : 'Medusa orders couldn’t load. Refresh to try again.'}
        {data.demoEnabled ? ' Demo checkout orders are still available.' : ''}
      </Text> : null}
      {data?.orders.map(order => { const key = order.origin + ':' + order.id; return <View className="gap-2 border-b border-border py-3" key={key}>
        <Pressable role="button" aria-expanded={expanded === key} className="min-h-14 justify-center" onPress={() => store.setState({ expanded: expanded === key ? undefined : key })}>
          <Text className="font-display text-lg text-text">{order.reference} · {staffOrderTotal(order)}</Text>
          <Text className="text-text-muted">{new Date(order.date).toLocaleDateString()} · {staffOrderPaymentLabel(order)}</Text>
          <Text className="text-text-muted">{staffOrderSalesperson(order)}</Text>
        </Pressable>
        {expanded === key && <View className="gap-1"><Text>Payment · {staffOrderPaymentLabel(order)}{order.origin === 'demo' ? ' · Test card' : ''}</Text><Text>Delivery · {order.fulfillment}</Text>
          {order.items.map((line, index) => <Text key={index}>{line.quantity} × {line.name}</Text>)}</View>}
      </View>; })}
      {(page > 1 || data?.hasNext) && <View className="flex-row gap-2">
        <Button title="Previous" variant="outline" disabled={page === 1} onPress={() => store.setState({ trail: trail.slice(0, -1), data: undefined, error: '', expanded: undefined })} />
        <Button title="Next" variant="outline" disabled={!data?.nextCursor} onPress={() => { if (data?.nextCursor) store.setState({ trail: [...trail, data.nextCursor], data: undefined, error: '', expanded: undefined }); }} />
      </View>}
    </View>
  </ScrollView>;
}
