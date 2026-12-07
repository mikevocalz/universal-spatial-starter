'use client';
import { useEffect, useRef } from 'react';
import { useConfig } from '@payloadcms/ui';
import { Button, Details, DirectionIcon, Heading, Link, List, ListItem, Paragraph, Section, Summary, Text, View } from '@acme/ui/html/host';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { staffOrderPaymentLabel, staffOrderSalesperson, staffOrderTotal, type StaffOrderPage } from '@acme/app/admin/staff-orders';

export function StaffOrdersView() {
  const { config } = useConfig();
  const store = useInstanceStore<{ trail: string[]; attempt: number; data?: StaffOrderPage; error: string }>(() => ({ trail: [], attempt: 0, error: '' }));
  const { trail, attempt, data, error } = useStore(store);
  const queueHeading = useRef<HTMLHeadingElement>(null);
  const cursor = trail.at(-1);
  const page = trail.length + 1;
  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({ source: 'all' });
    if (cursor) params.set('cursor', cursor);
    void fetch(config.routes.api + '/admin-workspace/orders?' + params, { credentials: 'same-origin', cache: 'no-store', signal: abort.signal })
      .then(async res => { const body = await res.json(); if (!res.ok) throw Error(body.error || 'Could not load orders.'); return body as StaffOrderPage; })
      .then(result => { if (!abort.signal.aborted) store.setState({ data: result, error: '' }); })
      .catch(() => { if (!abort.signal.aborted) store.setState({ error: 'Could not load these orders. Check your staff access or try again.' }); });
    return () => abort.abort();
  }, [config.routes.api, cursor, attempt, store]);
  const changePage = (nextTrail: string[]) => {
    queueHeading.current?.focus();
    store.setState({ trail: nextTrail, data: undefined, error: '' });
  };
  return <Section className="acme-admin atelier-orders" aria-label="Order management">
    <Link className="atelier-order-back" href={config.routes.admin}><DirectionIcon direction="right" />Studio workspace</Link>
    <View className="atelier-orders-heading">
      <View><Heading ref={queueHeading} tabIndex={-1}>Orders</Heading><Paragraph>All orders, newest first.</Paragraph></View>
      <Button type="button" onPress={() => store.setState(s => ({ trail: [], attempt: s.attempt + 1, error: '', data: undefined }))}>Refresh</Button>
    </View>
    {error ? <Paragraph className="atelier-order-message" role="alert">{error}</Paragraph>
      : !data ? <Paragraph className="atelier-order-message" role="status">Loading orders…</Paragraph>
      : data.medusaStatus !== 'available' ? <Paragraph className="atelier-order-message" role="status">
        {data.medusaStatus === 'not-configured' ? 'Medusa orders aren’t connected here yet.' : 'Medusa orders couldn’t load. Refresh to try again.'}
        {data.demoEnabled ? data.orders.length ? ' Demo checkout orders are still available.' : ' No demo orders yet.' : ''}
      </Paragraph>
      : !data.orders.length ? <Paragraph className="atelier-order-message" role="status">No orders yet. Completed checkouts will appear here.</Paragraph> : null}
    {!!data?.orders.length && <>
      <View className="atelier-order-columns" aria-hidden><Text>Order</Text><Text>Placed</Text><Text>Salesperson</Text><Text>Payment</Text><Text>Total</Text></View>
      <List className="atelier-order-list">{data.orders.map(order => <ListItem key={order.origin + ':' + order.id}>
      <Details><Summary><Text className="atelier-order-reference">{order.reference}</Text>
        <Text className="atelier-order-date">{new Date(order.date).toLocaleDateString()}</Text>
        <Text className="atelier-order-salesperson">{staffOrderSalesperson(order)}</Text>
        <Text className="atelier-order-payment">{staffOrderPaymentLabel(order)}</Text>
        <Text className="atelier-order-amount">{staffOrderTotal(order)}</Text>
        <DirectionIcon direction="down" /></Summary>
        <View className="atelier-order-detail"><Paragraph>Payment · {staffOrderPaymentLabel(order)}{order.origin === 'demo' ? ' · Test card' : ''}</Paragraph>
          <Paragraph>Delivery · {order.fulfillment?.replaceAll('_', ' ')}</Paragraph>
          {order.items.map((line, index) => <Paragraph key={index}>{line.quantity} × {line.name}</Paragraph>)}
          {order.adminUrl && <Link href={order.adminUrl} target="_blank" rel="noopener noreferrer">Open order in Medusa</Link>}
        </View>
      </Details></ListItem>)}</List></>}
    {(page > 1 || data?.hasNext) && <View className="atelier-order-tools">
      <Button type="button" disabled={page === 1} onPress={() => changePage(trail.slice(0, -1))}>Previous</Button>
      <Text>Page {page}</Text>
      <Button type="button" disabled={!data?.nextCursor} onPress={() => { if (data?.nextCursor) changePage([...trail, data.nextCursor]); }}>Next</Button>
    </View>}
  </Section>;
}
