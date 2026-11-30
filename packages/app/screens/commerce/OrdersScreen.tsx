'use client';
import { useEffect } from 'react';
import { Linking } from 'react-native';
import { Link } from 'solito/link';
import type { OrderStatus } from '@acme/commerce/storefront/client';
import type { StoreOrder } from '@acme/commerce/storefront/types';
import { useInstanceStore, useStore } from '@acme/ui';
import { Pressable, Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { entryPath } from '../../navigation/registry';
import { commerceClient } from '../../storefront/bag';
import { ordersCopy } from '../../storefront/copy/orders';
import { Amount, Block, CommercePage, LinesSkeleton, StateBlock, formatDate } from './parts';

export type OrdersMode = 'orders' | 'track' | 'returns' | 'detail';

type Row = { order: StoreOrder; status: OrderStatus | null };
type State = { scope: string; rows: readonly Row[] | null; failed: boolean; attempt: number; returning: string | null; notice: Record<string, string> };

const DELIVERED = new Set(['delivered', 'canceled']);
const SHIPPED = new Set(['partially_fulfilled', 'fulfilled', 'partially_shipped', 'shipped', 'partially_delivered', 'delivered']);

function isUnavailableOrder(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return ('kind' in error && error.kind === 'not-found') || ('status' in error && error.status === 403);
}

/** Which of the customer's orders each screen lists, newest first. */
function inMode(mode: OrdersMode, order: StoreOrder): boolean {
  const status = order.fulfillment_status ?? '';
  if (mode === 'track') return !DELIVERED.has(status) && order.status !== 'canceled';
  if (mode === 'returns') return SHIPPED.has(status);
  return true;
}

/** Pieces of a line that have left the warehouse and are not already on their way back. */
function returnable(item: NonNullable<StoreOrder['items']>[number]): number {
  const d = item.detail as { fulfilled_quantity?: number; return_requested_quantity?: number; return_received_quantity?: number } | undefined;
  return Math.max(0, (d?.fulfilled_quantity ?? 0) - (d?.return_requested_quantity ?? 0) - (d?.return_received_quantity ?? 0));
}

/**
 * My orders, Track delivery and Returns and exchanges: one screen over the
 * signed-in customer's Medusa orders. Tracking numbers, returns and
 * exchanges come from `GET /store/identity/orders/:id/status`; a return is
 * requested through Medusa's `POST /store/returns`.
 */
export function OrdersScreen({ mode, orderId }: { mode: OrdersMode; orderId?: string }) {
  const session = auth().useSession();
  const signedIn = session.user !== null;
  const userId = session.user?.id ?? null;
  const scope = JSON.stringify([userId, mode, orderId]);
  const store = useInstanceStore<State>(() => ({ scope, rows: null, failed: false, attempt: 0, returning: null, notice: {} }));
  const rows = useStore(store, (s) => s.scope === scope ? s.rows : null);
  const failed = useStore(store, (s) => s.scope === scope && s.failed);
  const attempt = useStore(store, (s) => s.attempt);
  const title = mode === 'detail' ? ordersCopy.detailTitle : mode === 'orders' ? ordersCopy.ordersTitle : mode === 'track' ? ordersCopy.trackTitle : ordersCopy.returnsTitle;

  useEffect(() => {
    store.setState({ scope, rows: null, failed: false, notice: {}, returning: null });
    if (!userId) return;
    if (mode === 'detail' && (!orderId || !/^order_[0-9a-zA-Z]{10,40}$/.test(orderId))) {
      store.setState({ rows: [] });
      return;
    }
    let live = true;
    void (async () => {
      try {
        const api = await commerceClient();
        const orders = mode === 'detail' && orderId ? [await api.orders.retrieve(orderId)] : (await api.orders.list()).filter((o) => inMode(mode, o));
        // One order whose status fails to load still lists, without its deliveries or returns.
        const statuses = mode === 'orders' ? orders.map(() => null) : (await Promise.allSettled(orders.map((o) => api.orders.status(o.id)))).map((r) => (r.status === 'fulfilled' ? r.value : null));
        if (live) store.setState({ rows: orders.map((order, i) => ({ order, status: statuses[i] ?? null })), failed: false });
      } catch (error) {
        if (live) {
          const unavailable = mode === 'detail' && isUnavailableOrder(error);
          store.setState(unavailable ? { rows: [] } : { failed: true });
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [userId, mode, orderId, scope, attempt, store]);

  if (session.isPending) return <CommercePage title={title}><LinesSkeleton label={ordersCopy.loading} /></CommercePage>;
  if (!signedIn) {
    return (
      <CommercePage title={title}>
        <StateBlock id="orders-signed-out" heading={ordersCopy.signedOutHeading} body={ordersCopy.signedOutBody} action={ordersCopy.signIn} href={entryPath('sign-in')} />
      </CommercePage>
    );
  }
  if (failed && !rows) {
    return (
      <CommercePage title={title}>
        <StateBlock id="orders-failed" heading={ordersCopy.loadFailedHeading} body={ordersCopy.loadFailedBody} action={ordersCopy.retry} onPress={() => store.setState((s) => ({ attempt: s.attempt + 1 }))} />
      </CommercePage>
    );
  }
  if (!rows) return <CommercePage title={title}><LinesSkeleton label={ordersCopy.loading} /></CommercePage>;
  if (rows.length === 0) {
    if (mode === 'detail') return <CommercePage title={title}><StateBlock id="order-unavailable" heading={ordersCopy.unavailableHeading} body={ordersCopy.unavailableBody} action={ordersCopy.backToOrders} href={entryPath('orders')} /></CommercePage>;
    const [heading, body] = mode === 'track' ? [ordersCopy.emptyTrackHeading, ordersCopy.emptyTrackBody] : mode === 'returns' ? [ordersCopy.emptyReturnsHeading, ordersCopy.emptyReturnsBody] : [ordersCopy.emptyHeading, ordersCopy.emptyBody];
    return (
      <CommercePage title={title}>
        <StateBlock id="orders-empty" heading={heading} body={body} action={ordersCopy.shopAction} href={entryPath('shop')} />
      </CommercePage>
    );
  }
  return (
    <CommercePage title={title}>
      {rows.map((row) => (
        <OrderBlock key={row.order.id} row={row} mode={mode} store={store} />
      ))}
      {mode === 'detail' ? <Link href={entryPath('orders')}><Text className="font-sans text-base text-text underline">{ordersCopy.backToOrders}</Text></Link> : null}
      {mode === 'returns' ? <Text className="font-sans text-base text-text-muted">{ordersCopy.exchangeNote}</Text> : null}
    </CommercePage>
  );
}

function OrderBlock({ row, mode, store }: { row: Row; mode: OrdersMode; store: ReturnType<typeof useInstanceStore<State>> }) {
  const { order, status } = row;
  const returning = useStore(store, (s) => s.returning);
  const notice = useStore(store, (s) => s.notice[order.id]);
  const statusLabel = order.status === 'canceled' ? ordersCopy.status.canceled : (ordersCopy.status[order.fulfillment_status ?? 'not_fulfilled'] ?? '');

  const requestReturn = async (itemId: string, quantity: number) => {
    store.setState({ returning: itemId });
    try {
      const api = await commerceClient();
      await api.orders.requestReturn(order as never, [{ id: itemId, quantity }]);
      const [fresh, freshStatus] = await Promise.all([api.orders.retrieve(order.id), api.orders.status(order.id)]);
      store.setState((s) => ({
        rows: (s.rows ?? []).map((r) => (r.order.id === order.id ? { order: { ...fresh, cart: (order as { cart?: unknown }).cart } as StoreOrder, status: freshStatus } : r)),
        notice: { ...s.notice, [order.id]: ordersCopy.returnRequested },
      }));
    } catch {
      store.setState((s) => ({ notice: { ...s.notice, [order.id]: ordersCopy.returnFailed } }));
    } finally {
      store.setState({ returning: null });
    }
  };

  return (
    <Block id={`order-${order.id}`} heading={ordersCopy.order(order.display_id ?? order.id)} aside={<Text className="font-sans text-base text-text-muted">{statusLabel}</Text>}>
      <View className="flex-row items-baseline justify-between gap-4">
        <Text className="font-sans text-base text-text-muted">{ordersCopy.placedOn(formatDate(order.created_at as string))}</Text>
        <Amount amount={order.total} currency={order.currency_code} />
      </View>
      <View role="list" className="gap-2">
        {(order.items ?? []).map((item) => {
          const left = returnable(item);
          return (
            <View role="listitem" key={item.id} className="flex-row flex-wrap items-center justify-between gap-3">
              <Text className="min-w-0 flex-1 font-sans text-base text-text">
                {item.product_title ?? item.title}
                {item.variant_title ? `, ${item.variant_title}` : ''} · {ordersCopy.quantity(item.quantity)}
              </Text>
              {mode === 'returns' && left > 0 ? (
                <Pressable
                  role="button"
                  aria-busy={returning === item.id}
                  aria-disabled={returning !== null}
                  onPress={returning ? undefined : () => void requestReturn(item.id, left)}
                  className="min-h-11 justify-center border border-text-muted px-4 focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <Text className="font-sans text-base text-text">{returning === item.id ? ordersCopy.returnRequesting : ordersCopy.returnItem(item.product_title ?? item.title)}</Text>
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>
      {(mode === 'track' || mode === 'detail') && status ? <Shipments status={status} /> : null}
      {(mode === 'returns' || mode === 'detail') && status ? <AfterSales status={status} /> : null}
      {mode === 'orders' ? <Link href={entryPath('order').replace('[id]', encodeURIComponent(order.id))}><Text className="font-sans text-base text-text underline">{ordersCopy.viewDetails(order.display_id ?? order.id)}</Text></Link> : null}
      <View aria-live="polite">{notice ? <Text className="font-sans text-base text-text">{notice}</Text> : null}</View>
    </Block>
  );
}

function Shipments({ status }: { status: OrderStatus }) {
  const shipments = status.fulfillments.filter((f) => !f.canceled_at);
  if (shipments.length === 0) return null;
  return (
    <View className="gap-2 border-t border-border pt-3">
      {shipments.map((f) => (
        <View key={f.id} className="gap-1">
          <Text className="font-sans text-base text-text">
            {f.delivered_at ? ordersCopy.shipmentDelivered(formatDate(f.delivered_at)) : f.shipped_at ? ordersCopy.shipmentShipped(formatDate(f.shipped_at)) : ordersCopy.shipmentPacked}
          </Text>
          {f.tracking.map((t) =>
            t.url && /^https:\/\//i.test(t.url) ? (
              <Pressable key={t.number} role="link" aria-label={ordersCopy.trackingLink(t.number)} onPress={() => void Linking.openURL(t.url!)} className="min-h-11 justify-center self-start">
                <Text className="font-sans text-base text-text underline">{ordersCopy.trackingNumber(t.number)}</Text>
              </Pressable>
            ) : (
              <Text key={t.number} selectable className="font-sans text-base text-text-muted">
                {ordersCopy.trackingNumber(t.number)}
              </Text>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

function AfterSales({ status }: { status: OrderStatus }) {
  const returns = status.returns;
  const exchanges = status.exchanges.filter((e) => !e.canceled_at);
  if (returns.length === 0 && exchanges.length === 0) return null;
  return (
    <View className="gap-2 border-t border-border pt-3">
      {returns.length > 0 ? <Text className="font-sans text-sm font-semibold text-text">{ordersCopy.returnsHeading}</Text> : null}
      {returns.map((r) => (
        <Text key={r.id} className="font-sans text-base text-text-muted">
          {ordersCopy.returnRow(r.items.reduce((n, i) => n + i.quantity, 0), ordersCopy.returnStatus[r.status] ?? r.status)}
        </Text>
      ))}
      {exchanges.length > 0 ? <Text className="font-sans text-sm font-semibold text-text">{ordersCopy.exchangesHeading}</Text> : null}
      {exchanges.map((e) => (
        <Text key={e.id} className="font-sans text-base text-text-muted">
          {e.additional_items.map((i) => ordersCopy.exchangeRow(i.title, i.quantity)).join(', ')}
        </Text>
      ))}
    </View>
  );
}
