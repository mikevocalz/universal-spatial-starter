'use client';
'use no memo';
import { useEffect } from 'react';
import { Text, View } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui';
import { auth, entitlementsTransport } from '../../account/auth-client';
import { entryPath } from '../../navigation/registry';
import type { OrdersMode } from './OrdersScreen';
import { amountText, PanelBlock } from './parts';
import { ActionLink, CommercePage, LinesSkeleton, StateBlock } from './surface';

type Order = {
  number: string;
  date: string;
  status: string;
  items: { title: string; finish: string | null; quantity: number; total: number }[];
};

export function DemoOrderHistory({ mode, orderId }: { mode: OrdersMode; orderId?: string }) {
  const { user, isPending } = auth().useSession();
  const id = user?.id;
  const store = useInstanceStore(() => ({ owner: '', rows: [] as Order[], error: false, attempt: 0 }));
  const { owner, rows, error, attempt } = useStore(store);
  const title =
    mode === 'track' ? 'Track delivery' : mode === 'returns' ? 'Returns and exchanges' : mode === 'detail' ? 'Order details' : 'My orders';
  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      try {
        const transport = entitlementsTransport();
        const res = await fetch(transport.baseUrl + '/api/demo-orders', {
          credentials: transport.credentials,
          headers: (await transport.headers?.()) ?? {},
          cache: 'no-store',
        });
        if (!res.ok) throw new Error();
        const { orders } = (await res.json()) as { orders: Order[] };
        if (active) store.setState({ owner: String(id), rows: orders, error: false });
      } catch {
        if (active) store.setState({ owner: String(id), rows: [], error: true });
      }
    }
    void load();
    const timer = setInterval(() => void load(), 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [id, store, attempt]);
  const orders =
    mode === 'detail'
      ? rows.filter((r) => 'demo-' + r.number === orderId)
      : mode === 'track'
        ? rows.filter((r) => r.status !== 'Delivered')
        : rows;
  return (
    <CommercePage title={title} wide>
      {isPending || (id && owner !== String(id)) ? (
        <LinesSkeleton label="Loading orders" />
      ) : !id ? (
        <StateBlock
          id="demo-orders-signin"
          heading="Sign in to see your orders"
          body="Guest demo orders stay on the receipt on this device."
          href={entryPath('sign-in')}
          action="Sign in"
        />
      ) : error ? (
        <StateBlock
          id="demo-orders-error"
          heading="Orders could not load"
          body="Try again to see your delivery updates."
          action="Try again"
          onPress={() => store.setState({ attempt: attempt + 1 })}
        />
      ) : mode === 'returns' ? (
        <StateBlock
          id="demo-returns"
          heading="Demo orders do not need a return"
          body="The pieces and their deliveries are simulated."
          action="See orders"
          href={entryPath('orders')}
        />
      ) : orders.length ? (
        orders.map((order) => (
          <PanelBlock
            key={order.number}
            id={'order-' + order.number}
            heading={'Order ' + order.number}
            body={new Date(order.date).toLocaleDateString() + ' · Simulated delivery · ' + order.status}
          >
            {order.items.map((item, i) => (
              <View key={i} className="flex-row justify-between gap-4">
                <Text className="flex-1 font-sans text-base text-text">
                  {item.title}
                  {item.finish ? ' · ' + item.finish : ''} × {item.quantity}
                </Text>
                <Text>{amountText(item.total, 'usd')}</Text>
              </View>
            ))}
            {mode !== 'detail' ? <ActionLink href={'/orders/demo-' + order.number} label="Order details" variant="outline" /> : null}
          </PanelBlock>
        ))
      ) : (
        <StateBlock
          id="demo-orders-empty"
          heading={mode === 'track' ? 'No deliveries on the way' : 'No demo orders here yet'}
          body="Try a test card at checkout to follow the delivery."
          action="Browse the shop"
          href={entryPath('shop')}
        />
      )}
    </CommercePage>
  );
}
