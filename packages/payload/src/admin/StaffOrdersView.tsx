'use client';
import { useEffect } from 'react';
import { useConfig } from '@payloadcms/ui';
import { Button, Details, DirectionIcon, Heading, Link, List, ListItem, Paragraph, Section, Summary, Text, View } from '@acme/ui/html/host';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { staffOrderPaymentLabel, staffOrderTotal, type StaffOrderPage } from '@acme/app/admin/staff-orders';

export function StaffOrdersView() {
  const { config } = useConfig();
  const store = useInstanceStore<{ trail: string[]; attempt: number; data?: StaffOrderPage; error: string }>(() => ({ trail: [], attempt: 0, error: '' }));
  const { trail, attempt, data, error } = useStore(store);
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
  return <Section className="acme-admin atelier-orders" aria-label="Order management">
    <Link href={config.routes.admin}>Studio workspace</Link>
    <Heading>Orders</Heading>
    <View className="atelier-order-tools">
      <Text>All orders · Newest first</Text>
      <Button type="button" onPress={() => store.setState(s => ({ trail: [], attempt: s.attempt + 1, error: '', data: undefined }))}>Refresh</Button>
    </View>
    {error ? <Paragraph role="alert">{error}</Paragraph> : !data ? <Paragraph role="status">Loading orders…</Paragraph>
      : !data.orders.length && data.medusaStatus === 'available' ? <Paragraph role="status">No orders yet.</Paragraph> : null}
    {data?.medusaStatus && data.medusaStatus !== 'available' && <Paragraph role="status">
      {data.medusaStatus === 'not-configured' ? 'Medusa orders aren’t connected here yet.' : 'Medusa orders couldn’t load. Refresh to try again.'}
      {data.demoEnabled ? ' Demo checkout orders are still available.' : ''}
    </Paragraph>}
    {data && <List className="atelier-order-list">{data.orders.map(order => <ListItem key={order.origin + ":" + order.id}>
      <Details><Summary><Text>{order.reference}</Text><Text>{new Date(order.date).toLocaleDateString()}</Text><Text>{staffOrderPaymentLabel(order)}</Text><Text>{staffOrderTotal(order)}</Text><DirectionIcon direction="down" /></Summary>
        <View className="atelier-order-detail"><Paragraph>Payment · {staffOrderPaymentLabel(order)}{order.origin === 'demo' ? ' · Test card' : ''}</Paragraph>
          <Paragraph>Delivery · {order.fulfillment?.replaceAll('_', ' ')}</Paragraph>
          {order.items.map((line, index) => <Paragraph key={index}>{line.quantity} × {line.name}</Paragraph>)}
          {order.adminUrl && <Link href={order.adminUrl} target="_blank" rel="noopener noreferrer">Open order in Medusa</Link>}
        </View>
      </Details></ListItem>)}</List>}
    {(page > 1 || data?.hasNext) && <View className="atelier-order-tools">
      <Button type="button" disabled={page === 1} onPress={() => store.setState({ trail: trail.slice(0, -1), data: undefined, error: '' })}>Previous</Button>
      <Text>Page {page}</Text>
      <Button type="button" disabled={!data?.nextCursor} onPress={() => { if (data?.nextCursor) store.setState({ trail: [...trail, data.nextCursor], data: undefined, error: '' }); }}>Next</Button>
    </View>}
  </Section>;
}
