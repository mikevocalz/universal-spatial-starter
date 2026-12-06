'use client';
import { userHasRole } from '../access/roles.ts';
import { useEffect } from 'react';
import { useAuth, useConfig } from '@payloadcms/ui';
import { Button, Details, DirectionIcon, Heading, Link, List, ListItem, Paragraph, Section, Summary, Text, View } from '@acme/ui/html/host';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { staffOrderTotal, type StaffOrderPage, type StaffOrderSource } from '@acme/app/admin/staff-orders';

export function OrdersLink() {
  const { user } = useAuth();
  const { config } = useConfig();
  if (!userHasRole(user, ['admin', 'ops'])) return null;
  return <Link href={config.routes.admin + '/orders'} className="atelier-workspace-link">
    <View className="atelier-workspace-link-head"><Text>Orders</Text><DirectionIcon direction="right" /></View>
    <Paragraph>Order details, payments and delivery status</Paragraph>
  </Link>;
}

export function StaffOrdersView() {
  const { config } = useConfig();
  const store = useInstanceStore<{ source?: StaffOrderSource; page: number; attempt: number; data?: StaffOrderPage; error: string }>(() => ({ page: 1, attempt: 0, error: '' }));
  const { source, page, attempt, data, error } = useStore(store);
  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({ page: String(page) });
    if (source) params.set('source', source);
    void fetch(config.routes.api + '/admin-workspace/orders?' + params, { credentials: 'same-origin', cache: 'no-store', signal: abort.signal })
      .then(async res => { const body = await res.json(); if (!res.ok) throw Error(body.error || 'Could not load orders.'); return body as StaffOrderPage; })
      .then(result => { if (!abort.signal.aborted) store.setState({ data: result, error: '' }); })
      .catch(() => { if (!abort.signal.aborted) store.setState({ error: 'Could not load these orders. Check your staff access or try again.' }); });
    return () => abort.abort();
  }, [config.routes.api, page, source, attempt, store]);
  const active = source ?? data?.source;
  const change = (next: StaffOrderSource) => store.setState({ source: next, page: 1, data: undefined, error: '' });
  return <Section className="acme-admin atelier-orders" aria-label="Order management">
    <Link href={config.routes.admin}>Studio workspace</Link>
    <Heading>Orders</Heading>
    <View className="atelier-order-tools" role="group" aria-label="Order source">
      <Button type="button" aria-pressed={active === 'medusa'} onPress={() => change('medusa')}>Medusa orders</Button>
      {(data?.demoEnabled || source === 'demo' || !data) && <Button type="button" aria-pressed={active === 'demo'} onPress={() => change('demo')}>Demo checkout</Button>}
      <Button type="button" onPress={() => store.setState(s => ({ attempt: s.attempt + 1, error: '', data: undefined }))}>Refresh</Button>
    </View>
    {error ? <Paragraph role="alert">{error}</Paragraph> : !data ? <Paragraph role="status">Loading orders…</Paragraph>
      : !data.connected ? <Paragraph role="status">This dashboard has no connection to the Medusa order service.</Paragraph>
      : !data.orders.length ? <Paragraph role="status">{active === 'demo' ? 'No demo checkout orders yet.' : 'No Medusa orders on this page.'}</Paragraph> : null}
    {data && <List className="atelier-order-list">{data.orders.map(order => <ListItem key={order.id}>
      <Details><Summary><Text>{order.reference}</Text><Text>{new Date(order.date).toLocaleDateString()}</Text><Text>{order.status.replaceAll('_', ' ')}</Text><Text>{staffOrderTotal(order)}</Text><DirectionIcon direction="down" /></Summary>
        <View className="atelier-order-detail"><Paragraph>Payment · {order.payment?.replaceAll('_', ' ')}</Paragraph>
          <Paragraph>Delivery · {order.fulfillment?.replaceAll('_', ' ')}</Paragraph>
          {order.items.map((line, index) => <Paragraph key={index}>{line.quantity} × {line.name}</Paragraph>)}
          {order.adminUrl && <Link href={order.adminUrl} target="_blank" rel="noopener noreferrer">Open order in Medusa</Link>}
        </View>
      </Details></ListItem>)}</List>}
    {(page > 1 || data?.hasNext) && <View className="atelier-order-tools">
      <Button type="button" disabled={page === 1} onPress={() => store.setState({ page: page - 1, data: undefined })}>Previous</Button>
      <Text>Page {page}</Text>
      <Button type="button" disabled={!data?.hasNext} onPress={() => store.setState({ page: page + 1, data: undefined })}>Next</Button>
    </View>}
  </Section>;
}
