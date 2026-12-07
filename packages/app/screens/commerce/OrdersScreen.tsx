'use client';
import { lazy, Suspense, useEffect } from 'react';
import { atelierDemo } from '../../storefront/demo-mode';
import { Linking } from 'react-native';
import type { DigitalGrant, OrderPickup, OrderStatus, ReturnReason } from '@acme/commerce/storefront/client';
import type { StoreOrder } from '@acme/commerce/storefront/types';
import { Button, Card, OptionPicker, useInstanceStore, useStore } from '@acme/ui';
import { LINK_TEXT } from '@acme/ui/control-look';
import { DescriptionDetails, DescriptionList, DescriptionTerm } from '@acme/ui/html';
import { StatusDot, type StatusDotTone } from '@acme/ui/StatusDot';
import { H2, Pressable, Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { entryPath } from '../../navigation/registry';
import { commerceClient, setCommerceSignedIn } from '../../storefront/bag';
import { ordersCopy } from '../../storefront/copy/orders';
import { DeliveryPromise } from './delivery-window';
import { Tracker } from './tracker';
import { useBusinessModule } from '../../business/modules-context';
import { Amount, ChangeLink, LineThumbnail, SummaryRow, TextAction, formatDate, materialName } from './parts';
import { CommercePage, LinesSkeleton, StateBlock } from './surface';

export type OrdersMode = 'orders' | 'track' | 'returns' | 'detail';

type Row = { order: StoreOrder; status: OrderStatus | null };
type Choosing = { orderId: string; itemId: string; quantity: number; reasonId: string | undefined };
type State = {
  scope: string;
  rows: readonly Row[] | null;
  failed: boolean;
  attempt: number;
  returning: string | null;
  notice: Record<string, string>;
  reasons: readonly ReturnReason[];
  choosing: Choosing | null;
};
type OrdersStore = ReturnType<typeof useInstanceStore<State>>;
type Item = NonNullable<StoreOrder['items']>[number];

const DELIVERED = new Set(['delivered', 'canceled']);
const RETURNABLE = new Set(['partially_delivered', 'delivered']);

function isUnavailableOrder(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  return ('kind' in error && error.kind === 'not-found') || ('status' in error && error.status === 403);
}

/** Which of the customer's orders each screen lists, newest first. */
function inMode(mode: OrdersMode, order: StoreOrder): boolean {
  const status = order.fulfillment_status ?? '';
  if (mode === 'track') return !DELIVERED.has(status) && order.status !== 'canceled';
  // A piece can go back once it has arrived.
  if (mode === 'returns') return RETURNABLE.has(status);
  return true;
}

/** Pieces of a line that have left the warehouse and are not already on their way back. */
function returnable(item: Item): number {
  const d = item.detail as { fulfilled_quantity?: number; return_requested_quantity?: number; return_received_quantity?: number } | undefined;
  return Math.max(0, (d?.fulfilled_quantity ?? 0) - (d?.return_requested_quantity ?? 0) - (d?.return_received_quantity ?? 0));
}

const statusLabel = (order: StoreOrder) => (order.status === 'canceled' ? ordersCopy.status.canceled : (ordersCopy.status[order.fulfillment_status ?? 'not_fulfilled'] ?? ''));

function statusTone(order: StoreOrder): StatusDotTone {
  if (order.status === 'canceled') return 'neutral';
  if ((order.fulfillment_status ?? '').includes('delivered')) return 'success';
  return 'ink';
}

/**
 * My orders, Track delivery and Returns and exchanges: one screen over the
 * signed-in customer's Medusa orders. Tracking numbers, returns and
 * exchanges come from `GET /store/identity/orders/:id/status`; a return is
 * requested through Medusa's `POST /store/returns`, with a reason from
 * `GET /store/return-reasons` when the shopper picks one.
 *
 * Layout: one rounded card per
 * order with a status line; the detail opens on a status, date, total and
 * number strip; Track delivery shows the four-step tracker.
 */
const DemoOrderHistory = lazy(() => import('./DemoOrderHistory').then(m => ({ default: m.DemoOrderHistory })));

export function OrdersScreen(props: { mode: OrdersMode; orderId?: string }) {
  return atelierDemo ? <Suspense fallback={null}><DemoOrderHistory {...props} /></Suspense> : <MerchantOrders {...props} />;
}
function MerchantOrders({ mode, orderId }: { mode: OrdersMode; orderId?: string }) {
  const session = auth().useSession();
  const signedIn = session.user !== null;
  const userId = session.user?.id ?? null;
  const scope = JSON.stringify([userId, mode, orderId]);
  const store = useInstanceStore<State>(() => ({ scope, rows: null, failed: false, attempt: 0, returning: null, notice: {}, reasons: [], choosing: null }));
  const rows = useStore(store, (s) => (s.scope === scope ? s.rows : null));
  const failed = useStore(store, (s) => s.scope === scope && s.failed);
  const attempt = useStore(store, (s) => s.attempt);
  const title = mode === 'detail' ? ordersCopy.detailTitle : mode === 'orders' ? ordersCopy.ordersTitle : mode === 'track' ? ordersCopy.trackTitle : ordersCopy.returnsTitle;

  useEffect(() => {
    store.setState({ scope, rows: null, failed: false, notice: {}, returning: null, choosing: null });
    if (!userId) return;
    if (mode === 'detail' && (!orderId || !/^order_[0-9a-zA-Z]{10,40}$/.test(orderId))) {
      store.setState({ rows: [] });
      return;
    }
    // Orders are the customer's alone: with a session in hand, every call
    // carries the Medusa token. Without this the first read could leave
    // before the shell's sign-in effect (account/bag-sign-in.ts) has run,
    // and Medusa answered 401.
    setCommerceSignedIn(true);
    let live = true;
    void (async () => {
      try {
        const api = await commerceClient();
        const orders = mode === 'detail' && orderId ? [await api.orders.retrieve(orderId)] : (await api.orders.list()).filter((o) => inMode(mode, o));
        // One order whose status fails to load still lists, without its deliveries or returns.
        const statuses = mode === 'orders' ? orders.map(() => null) : (await Promise.allSettled(orders.map((o) => api.orders.status(o.id)))).map((r) => (r.status === 'fulfilled' ? r.value : null));
        // Reasons are optional: a store with none, or a failed read, still takes the return.
        const reasons = mode === 'returns' ? await api.orders.returnReasons().catch(() => []) : [];
        if (live) store.setState({ rows: orders.map((order, i) => ({ order, status: statuses[i] ?? null })), reasons, failed: false });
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
  if (mode === 'detail') {
    return (
      <CommercePage title={title}>
        <OrderDetail row={rows[0]!} />
        <TextAction href={entryPath('orders')} label={ordersCopy.backToOrders} />
      </CommercePage>
    );
  }
  return (
    <CommercePage title={title}>
      <View role="list" className="gap-5">
        {rows.map((row) => (
          <View role="listitem" key={row.order.id}>
            <OrderCard row={row} mode={mode} store={store} />
          </View>
        ))}
      </View>
      {mode === 'returns' ? <Text className="font-sans text-base text-text-muted">{ordersCopy.exchangeNote}</Text> : null}
    </CommercePage>
  );
}

/** The status line every order card opens on: dot, status, then the number. */
function StatusLine({ order }: { order: StoreOrder }) {
  return (
    <View className="flex-row items-center gap-2">
      <StatusDot tone={statusTone(order)} />
      <Text className="font-sans text-sm font-semibold text-text">{statusLabel(order)}</Text>
    </View>
  );
}

function OrderCard({ row, mode, store }: { row: Row; mode: Exclude<OrdersMode, 'detail'>; store: OrdersStore }) {
  const { order, status } = row;
  const notice = useStore(store, (s) => s.notice[order.id]);
  const n = order.display_id ?? order.id;
  const headingId = `order-${order.id}-heading`;
  return (
    <Card size="md" aria-labelledby={headingId} className="gap-5">
      <View className="flex-row flex-wrap items-start justify-between gap-x-6 gap-y-2">
        <View className="gap-1">
          <StatusLine order={order} />
          <H2 id={headingId} className="my-0 font-display text-xl font-semibold text-text">{ordersCopy.order(n)}</H2>
          <Text className="font-sans text-base tabular-nums lining-nums text-text-muted">{ordersCopy.placedOn(formatDate(order.created_at as string))}</Text>
        </View>
        <Amount amount={order.total} currency={order.currency_code} className="text-lg font-semibold" />
      </View>
      {mode === 'returns' ? <ReturnLines order={order} store={store} /> : <ItemLines items={order.items ?? []} currency={order.currency_code} />}
      {mode === 'track' ? <PickupPanel orderId={order.id} /> : null}
      {mode === 'track' ? <DeliveryPromise cartId={(order as { cart?: { id?: string } | null }).cart?.id} /> : null}
      {mode === 'track' ? <Tracker order={order} status={status} /> : null}
      {mode === 'track' && status ? <Shipments status={status} /> : null}
      {mode === 'returns' && status ? <AfterSales status={status} /> : null}
      {mode === 'orders' ? <TextAction href={entryPath('order').replace('[id]', encodeURIComponent(order.id))} label={ordersCopy.viewDetails(n)} /> : null}
      <View aria-live="polite" className="empty:hidden">{notice ? <Text className="font-sans text-base text-text">{notice}</Text> : null}</View>
    </Card>
  );
}

function ItemLines({ items, currency, amounts = false }: { items: readonly Item[]; currency: string; amounts?: boolean }) {
  return (
    <View role="list" className="gap-3 border-t border-border pt-4">
      {items.map((item) => (
        <View role="listitem" key={item.id} className="flex-row items-center gap-3">
          <LineThumbnail handle={item.product_handle} variantTitle={item.variant_title} alt="" size="sm" />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text className="font-sans text-base text-text">{item.product_title ?? item.title}</Text>
            <Text className="font-sans text-sm tabular-nums lining-nums text-text-muted">
              {item.variant_title ? `${materialName(item.variant_title)} · ` : ''}
              {ordersCopy.quantity(item.quantity)}
            </Text>
          </View>
          {amounts ? <Amount amount={item.total} currency={currency} /> : null}
        </View>
      ))}
    </View>
  );
}

/** The order detail: the status, date, total and number strip, the pieces, then delivery and after-sales. */
function OrderDetail({ row }: { row: Row }) {
  const { order, status } = row;
  const returns = useBusinessModule('returns');
  const n = order.display_id ?? order.id;
  const facts = [
    { key: 'status', label: ordersCopy.stripStatus, value: <StatusLine order={order} /> },
    { key: 'placed', label: ordersCopy.stripPlaced, value: <Text className="font-sans text-base tabular-nums lining-nums text-text">{formatDate(order.created_at as string)}</Text> },
    { key: 'total', label: ordersCopy.total, value: <Amount amount={order.total} currency={order.currency_code} className="text-base font-semibold" /> },
  ];
  return (
    <View className="gap-6">
      <Card size="md" aria-labelledby="order-heading" className="gap-4">
        <H2 id="order-heading" className="my-0 font-display text-2xl font-semibold text-text">{ordersCopy.order(n)}</H2>
        <DescriptionList className="m-0 flex-row flex-wrap gap-x-8 gap-y-4">
          {facts.map((fact) => (
            <View key={fact.key} className="min-w-24 gap-1">
              <DescriptionTerm className="font-sans text-sm text-text-muted">{fact.label}</DescriptionTerm>
              <DescriptionDetails className="m-0">{fact.value}</DescriptionDetails>
            </View>
          ))}
        </DescriptionList>
      </Card>
      <Card size="md" aria-labelledby="order-items-heading" className="gap-4">
        <H2 id="order-items-heading" className="my-0 font-display text-xl font-semibold text-text">{ordersCopy.itemsHeading}</H2>
        <ItemLines items={order.items ?? []} currency={order.currency_code} amounts />
        <View className="border-t border-border pt-3">
          <SummaryRow label={ordersCopy.subtotal} amount={order.item_subtotal} currency={order.currency_code} />
          {order.shipping_total === 0 ? <SummaryRow label={ordersCopy.deliveryCost} note={ordersCopy.free} /> : <SummaryRow label={ordersCopy.deliveryCost} amount={order.shipping_total} currency={order.currency_code} />}
          <SummaryRow label={ordersCopy.tax} amount={order.tax_total} currency={order.currency_code} />
        </View>
        <View className="border-t border-border pt-3">
          <SummaryRow label={ordersCopy.total} amount={order.total} currency={order.currency_code} strong />
        </View>
      </Card>
      <DigitalPanel orderId={order.id} />
      <Card size="md" aria-labelledby="order-delivery-heading" className="gap-4">
        <H2 id="order-delivery-heading" className="my-0 font-display text-xl font-semibold text-text">{ordersCopy.deliveryHeading}</H2>
        <PickupPanel orderId={order.id} />
        <DeliveryPromise cartId={(order as { cart?: { id?: string } | null }).cart?.id} />
        <DeliveryFacts order={order} />
        <Tracker order={order} status={status} />
        {status ? <Shipments status={status} /> : null}
        {status ? <AfterSales status={status} /> : null}
        {returns && RETURNABLE.has(order.fulfillment_status ?? '') ? <TextAction href={entryPath('returns')} label={ordersCopy.returnAPiece} /> : null}
      </Card>
    </View>
  );
}

/**
 * A pickup or curbside order's place in the store's queue, and for curbside
 * the one action the customer takes: saying they are outside. Nothing shows
 * for an order that is delivered.
 */
function PickupPanel({ orderId }: { orderId: string }) {
  const view = useInstanceStore<{ pickup: OrderPickup | null; busy: boolean; failed: boolean }>(() => ({ pickup: null, busy: false, failed: false }));
  const pickup = useStore(view, (s) => s.pickup);
  const busy = useStore(view, (s) => s.busy);
  const failed = useStore(view, (s) => s.failed);
  useEffect(() => {
    let live = true;
    void (async () => {
      const found = await (await commerceClient()).orders.pickup(orderId).catch(() => null);
      if (live) view.setState({ pickup: found });
    })();
    return () => {
      live = false;
    };
  }, [orderId, view]);
  if (!pickup) return null;
  const arrive = async () => {
    view.setState({ busy: true, failed: false });
    try {
      view.setState({ pickup: await (await commerceClient()).orders.arrived(orderId) });
    } catch {
      view.setState({ failed: true });
    } finally {
      view.setState({ busy: false });
    }
  };
  const canArrive = pickup.mode === 'curbside' && (pickup.status === 'preparing' || pickup.status === 'ready');
  return (
    <View className="gap-3 border-t border-border pt-4">
      <Text className="font-sans text-sm font-semibold text-text">{ordersCopy.pickupWhere(pickup.location?.name ?? ordersCopy.pickupHeading)}</Text>
      <View aria-live="polite">
        <Text className="font-sans text-base text-text">{ordersCopy.pickupStatus[pickup.status] ?? ''}</Text>
      </View>
      {pickup.mode === 'curbside' && pickup.vehicle && pickup.status !== 'collected' && pickup.status !== 'canceled' ? (
        <Text className="font-sans text-base text-text-muted">{ordersCopy.curbsideCar(pickup.vehicle)}</Text>
      ) : null}
      {canArrive ? <Button title={busy ? ordersCopy.imHereBusy : ordersCopy.imHere} size="lg" loading={busy} onPress={() => void arrive()} /> : null}
      <View aria-live="assertive" className="empty:hidden">{failed ? <Text className="font-sans text-base text-text">{ordersCopy.imHereFailed}</Text> : null}</View>
    </View>
  );
}

/**
 * What the order granted that is not shipped: downloads, and gift cards with
 * their code and what is left on them. Nothing shows for an order without
 * any.
 */
function DigitalPanel({ orderId }: { orderId: string }) {
  const view = useInstanceStore<{ grants: readonly DigitalGrant[]; opening: string | null; failed: string | null }>(() => ({ grants: [], opening: null, failed: null }));
  const grants = useStore(view, (s) => s.grants);
  const opening = useStore(view, (s) => s.opening);
  const failed = useStore(view, (s) => s.failed);
  useEffect(() => {
    let live = true;
    void (async () => {
      const all = await (await commerceClient()).orders.digital().catch(() => []);
      if (live) view.setState({ grants: all.filter((g) => g.order_id === orderId) });
    })();
    return () => {
      live = false;
    };
  }, [orderId, view]);
  if (!grants.length) return null;
  const open = async (grant: DigitalGrant) => {
    view.setState({ opening: grant.id, failed: null });
    try {
      const { url } = await (await commerceClient()).orders.download(grant.id);
      await Linking.openURL(url);
    } catch {
      view.setState({ failed: grant.id });
    } finally {
      view.setState({ opening: null });
    }
  };
  return (
    <Card size="md" aria-labelledby="order-digital-heading" className="gap-4">
      <H2 id="order-digital-heading" className="my-0 font-display text-xl font-semibold text-text">{ordersCopy.digitalHeading}</H2>
      <View role="list" className="gap-4">
        {grants.map((grant) => (
          <View role="listitem" key={grant.id} className="gap-2 border-t border-border pt-3 first:border-t-0 first:pt-0">
            <Text className="font-sans text-base font-semibold text-text">{grant.title}</Text>
            {grant.revoked ? (
              <Text className="font-sans text-base text-text-muted">{ordersCopy.revoked}</Text>
            ) : grant.kind === 'download' ? (
              <>
                <Button title={opening === grant.id ? ordersCopy.downloadBusy : ordersCopy.download(grant.title)} size="lg" loading={opening === grant.id} onPress={() => void open(grant)} />
                <View aria-live="assertive" className="empty:hidden">{failed === grant.id ? <Text className="font-sans text-base text-text">{ordersCopy.downloadFailed}</Text> : null}</View>
              </>
            ) : (
              <DescriptionList className="m-0 flex-row flex-wrap gap-x-8 gap-y-2">
                <View className="gap-1">
                  <DescriptionTerm className="font-sans text-sm text-text-muted">{ordersCopy.giftCardCode}</DescriptionTerm>
                  <DescriptionDetails className="m-0">
                    <Text selectable className="font-mono text-base tracking-wide text-text">{grant.code}</Text>
                  </DescriptionDetails>
                </View>
                <View className="gap-1">
                  <DescriptionTerm className="font-sans text-sm text-text-muted">{ordersCopy.giftCardLeft}</DescriptionTerm>
                  <DescriptionDetails className="m-0">
                    <Amount amount={grant.balance} currency={grant.currency_code} className="text-base" />
                  </DescriptionDetails>
                </View>
              </DescriptionList>
            )}
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Where the order goes and how: Medusa's shipping address and the delivery method's name. */
function DeliveryFacts({ order }: { order: StoreOrder }) {
  const a = order.shipping_address;
  const method = order.shipping_methods?.[0]?.name;
  const where = a ? [`${a.first_name ?? ''} ${a.last_name ?? ''}`.trim(), a.address_1, [a.city, (a.province ?? '').replace(/^us-/i, '').toUpperCase(), a.postal_code].filter(Boolean).join(' ')].filter(Boolean).join(', ') : '';
  if (!where && !method) return null;
  return (
    <DescriptionList className="m-0 gap-3">
      {where ? (
        <View className="gap-0.5">
          <DescriptionTerm className="font-sans text-sm text-text-muted">{ordersCopy.deliveringTo}</DescriptionTerm>
          <DescriptionDetails className="m-0 font-sans text-base text-text">{where}</DescriptionDetails>
        </View>
      ) : null}
      {method ? (
        <View className="gap-0.5">
          <DescriptionTerm className="font-sans text-sm text-text-muted">{ordersCopy.deliveryMethod}</DescriptionTerm>
          <DescriptionDetails className="m-0 font-sans text-base text-text">{method}</DescriptionDetails>
        </View>
      ) : null}
    </DescriptionList>
  );
}

/** The returnable pieces of a shipped order. Choosing one opens Medusa's reasons and the one solid action. */
function ReturnLines({ order, store }: { order: StoreOrder; store: OrdersStore }) {
  const returning = useStore(store, (s) => s.returning);
  const choosing = useStore(store, (s) => (s.choosing?.orderId === order.id ? s.choosing : null));
  const reasons = useStore(store, (s) => s.reasons);

  const submit = async (pick: Choosing) => {
    store.setState({ returning: pick.itemId });
    try {
      const api = await commerceClient();
      await api.orders.requestReturn(order as never, [{ id: pick.itemId, quantity: pick.quantity, reasonId: pick.reasonId ?? null }]);
      const [fresh, freshStatus] = await Promise.all([api.orders.retrieve(order.id), api.orders.status(order.id)]);
      store.setState((s) => ({
        rows: (s.rows ?? []).map((r) => (r.order.id === order.id ? { order: { ...fresh, cart: (order as { cart?: unknown }).cart } as StoreOrder, status: freshStatus } : r)),
        notice: { ...s.notice, [order.id]: ordersCopy.returnRequested },
        choosing: null,
      }));
    } catch {
      store.setState((s) => ({ notice: { ...s.notice, [order.id]: ordersCopy.returnFailed } }));
    } finally {
      store.setState({ returning: null });
    }
  };

  return (
    <View role="list" className="gap-4 border-t border-border pt-4">
      {(order.items ?? []).map((item) => {
        const left = returnable(item);
        const open = choosing?.itemId === item.id;
        const title = item.product_title ?? item.title;
        return (
          <View role="listitem" key={item.id} className="gap-4">
            <View className="flex-row flex-wrap items-center gap-3">
              <LineThumbnail handle={item.product_handle} variantTitle={item.variant_title} alt="" size="sm" />
              <View className="min-w-0 grow basis-40 gap-0.5">
                <Text className="font-sans text-base text-text">{title}</Text>
                <Text className="font-sans text-sm tabular-nums lining-nums text-text-muted">
                  {item.variant_title ? `${materialName(item.variant_title)} · ` : ''}
                  {left > 0 ? ordersCopy.returnPieces(left) : ordersCopy.quantity(item.quantity)}
                </Text>
              </View>
              {left > 0 && !open ? (
                <Button
                  title={ordersCopy.returnStart}
                  aria-label={`${ordersCopy.returnStart}: ${title}`}
                  variant="outline"
                  disabled={returning !== null}
                  onPress={() => store.setState({ choosing: { orderId: order.id, itemId: item.id, quantity: left, reasonId: undefined } })}
                />
              ) : null}
            </View>
            {open && choosing ? (
              <View className="gap-4 rounded-media bg-surface-sunken p-4">
                {reasons.length > 0 ? (
                  <OptionPicker
                    label={ordersCopy.returnReasonLabel}
                    layout="list"
                    value={choosing.reasonId}
                    disabled={returning !== null}
                    onValueChange={(reasonId) => store.setState((s) => ({ choosing: s.choosing ? { ...s.choosing, reasonId } : null }))}
                    options={reasons.map((r) => ({ value: r.id, label: r.label, description: r.description ?? undefined }))}
                  />
                ) : null}
                <View className="flex-row flex-wrap items-center gap-4">
                  <Button title={returning === item.id ? ordersCopy.returnRequesting : ordersCopy.returnSubmit} size="lg" loading={returning === item.id} onPress={() => void submit(choosing)} />
                  <ChangeLink label={ordersCopy.returnCancel} onPress={() => store.setState({ choosing: null })} />
                </View>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

function Shipments({ status }: { status: OrderStatus }) {
  // A packed parcel with no tracking says nothing the tracker's current stop does not.
  const shipments = status.fulfillments.filter((f) => !f.canceled_at && (f.shipped_at || f.delivered_at || f.tracking.length > 0));
  if (shipments.length === 0) return null;
  return (
    <View className="gap-3 border-t border-border pt-4">
      {shipments.map((f) => (
        <View key={f.id} className="gap-1">
          <Text className="font-sans text-base tabular-nums lining-nums text-text">
            {f.delivered_at ? ordersCopy.shipmentDelivered(formatDate(f.delivered_at)) : f.shipped_at ? ordersCopy.shipmentShipped(formatDate(f.shipped_at)) : ordersCopy.shipmentPacked}
          </Text>
          {f.tracking.map((t) =>
            t.url && /^https:\/\//i.test(t.url) ? (
              <Pressable
                key={t.number}
                role="link"
                aria-label={ordersCopy.trackingLink(t.number)}
                onPress={() => void Linking.openURL(t.url!)}
                className="min-h-11 justify-center self-start rounded-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                <Text className={`font-sans text-base tabular-nums lining-nums ${LINK_TEXT}`}>{ordersCopy.trackingNumber(t.number)}</Text>
              </Pressable>
            ) : (
              <Text key={t.number} selectable className="font-sans text-base tabular-nums lining-nums text-text-muted">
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
    <View className="gap-2 border-t border-border pt-4">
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
