import type { Endpoint } from 'payload';
import type { StaffOrder, StaffOrderPage } from '@acme/app/admin/staff-orders';
import { readUserId, userHasRole } from '../access/roles.ts';
import { CRM_MANAGER_ROLES } from '../crm/policy.ts';
import { orderAdminUrl } from '../crm/medusa-history.ts';
import { medusaAdminCall, readMedusaAdminEnv } from '../inbox/medusa-admin.ts';
import { demoDb } from '../demo/db.ts';
import { demoOrderView, enabled } from '../demo/orders.ts';

const limit = 20;
const onlineChannels = new Set(['ATELIER Web', 'ATELIER App']);
const headers = { 'cache-control': 'private, no-store', vary: 'Cookie, Authorization' };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

interface CommerceOrder {
  id: string; display_id: number; created_at: string; status: string; payment_status: string; fulfillment_status: string;
  total?: number; currency_code: string; items?: { title: string; quantity: number }[];
  sales_channel?: { name?: string | null } | null;
}

async function demoOrders(offset: number, before?: string): Promise<StaffOrder[]> {
  const filter = before ? 'WHERE placed_at < $3 ' : '';
  const rows = await demoDb().query('SELECT number,placed_at,lines FROM payload.demo_orders ' + filter + 'ORDER BY placed_at DESC,number DESC LIMIT $1 OFFSET $2', before ? [limit + 1, offset, before] : [limit + 1, offset]);
  return rows.rows.map(raw => {
    const row = demoOrderView(raw);
    return { origin: 'demo', salesperson: { kind: 'online' }, id: row.number, reference: 'Demo #' + row.number, date: new Date(row.date).toISOString(), status: row.status,
      payment: 'paid', fulfillment: row.status, currency: 'USD', total: row.items.reduce((sum, item) => sum + item.total, 0),
      items: row.items.map(item => ({ name: [item.title, item.finish].filter(Boolean).join(' · '), quantity: item.quantity })), adminUrl: null };
  });
}

async function medusaOrders(offset: number, before?: string): Promise<{ orders: StaffOrder[]; status: NonNullable<StaffOrderPage['medusaStatus']> }> {
  try {
    const env = readMedusaAdminEnv(process.env);
    if (!env) return { orders: [], status: 'not-configured' };
    const params = new URLSearchParams({ limit: String(limit + 1), offset: String(offset), order: '-created_at',
      fields: 'id,display_id,created_at,status,payment_status,fulfillment_status,currency_code,total,items.title,items.quantity,sales_channel.name' });
    if (before) params.set('created_at[$lt]', before);
    const result = await medusaAdminCall<{ orders: CommerceOrder[] }>(env, 'GET', '/admin/orders?' + params);
    // The POS attribution endpoint is an optional enrichment. An older backend
    // must still show its order list, but must not mislabel an unverified sale as Online.
    const ids = result.orders.map(row => row.id).filter(id => /^order_[a-z0-9]{1,128}$/i.test(id));
    const staff = ids.length ? await medusaAdminCall<{ salespeople: { order_id: string; name: string | null }[] }>(
      env, 'GET', '/admin/order-salespeople?' + new URLSearchParams({ ids: ids.join(',') }),
    ).then(response => Array.isArray(response.salespeople) ? new Map(response.salespeople
      .filter(entry => entry && typeof entry.order_id === 'string')
      .map(entry => [entry.order_id, typeof entry.name === 'string' ? entry.name.trim().slice(0, 100) || null : null])) : null).catch(() => null) : null;
    const orders: StaffOrder[] = result.orders.map(row => ({ origin: 'medusa',
      ...(staff?.has(row.id) ? { salesperson: { kind: 'staff', name: staff.get(row.id) ?? null } as const }
        : staff && row.sales_channel?.name && onlineChannels.has(row.sales_channel.name) ? { salesperson: { kind: 'online' } as const } : {}), id: row.id, reference: '#' + row.display_id, date: row.created_at,
      status: row.status, payment: row.payment_status, fulfillment: row.fulfillment_status, currency: row.currency_code, total: row.total ?? null,
      items: (row.items ?? []).map(item => ({ name: item.title, quantity: item.quantity })), adminUrl: orderAdminUrl(env.backendUrl, row.id) }));
    return { orders, status: 'available' };
  } catch {
    return { orders: [], status: 'unavailable' };
  }
}

// A shared cutoff keeps newly created orders from shifting either source while paging.
async function allOrders(demoEnabled: boolean, cursor: string | null): Promise<Response> {
  const now = Date.now();
  const parts = cursor === null ? ['0', '0', String(now)] : cursor.split(':');
  if (parts.length !== 3 || !/^\d{1,6}$/.test(parts[0]!) || !/^\d{1,6}$/.test(parts[1]!) ||
    !/^\d{13}$/.test(parts[2]!) || Number(parts[2]) > now) return reply({ error: 'Invalid order page. Refresh to see the latest orders.' }, 400);
  const [medusaOffset, demoOffset, cutoff] = parts.map(Number) as [number, number, number];
  const before = new Date(cutoff).toISOString();
  const [medusa, demo] = await Promise.all([medusaOrders(medusaOffset, before), demoEnabled ? demoOrders(demoOffset, before) : Promise.resolve([])]);
  const sorted = [...medusa.orders, ...demo].sort((a, b) => Date.parse(b.date) - Date.parse(a.date));
  const orders = sorted.slice(0, limit);
  const nextMedusa = medusaOffset + orders.filter(order => order.origin === 'medusa').length;
  const nextDemo = demoOffset + orders.filter(order => order.origin === 'demo').length;
  const hasNext = sorted.length > limit;
  return reply({ source: 'all', demoEnabled, connected: demoEnabled || medusa.status === 'available', medusaStatus: medusa.status, hasNext, orders,
    ...(hasNext ? { nextCursor: `${nextMedusa}:${nextDemo}:${cutoff}` } : {}) } satisfies StaffOrderPage);
}

export async function staffOrders(query: URLSearchParams): Promise<Response> {
  const demoEnabled = enabled();
  const source = query.get('source') ?? 'all';
  if (source === 'all') return allOrders(demoEnabled, query.get('cursor'));
  const page = Number(query.get('page') ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000 || (source !== 'demo' && source !== 'medusa')) return reply({ error: 'Invalid order list.' }, 400);
  const offset = (page - 1) * limit;
  if (source === 'demo' && !demoEnabled) return reply({ error: 'Demo checkout is disabled.' }, 404);
  const result = source === 'medusa' ? await medusaOrders(offset) : { orders: await demoOrders(offset), status: 'available' as const };
  if (source === 'medusa' && result.status === 'unavailable') return reply({ error: 'Medusa orders could not be loaded. Try again.' }, 503);
  return reply({ source, demoEnabled, connected: result.status === 'available', hasNext: result.orders.length > limit,
    orders: result.orders.slice(0, limit) } satisfies StaffOrderPage);
}

export const staffOrdersEndpoint: Endpoint = {
  path: '/admin-workspace/orders', method: 'get',
  handler: async req => {
    const id = readUserId(req.user);
    if (req.user?.collection !== 'users' || id === undefined) return reply({ error: 'Sign in to the staff dashboard.' }, 401);
    if (!userHasRole(req.user, CRM_MANAGER_ROLES)) return reply({ error: 'Order management access is required.' }, 403);
    try {
      const current = await req.payload.findByID({ collection: 'users', id, depth: 0, select: { role: true }, overrideAccess: true, req });
      if (!userHasRole(current, CRM_MANAGER_ROLES)) return reply({ error: 'Order management access is required.' }, 403);
      return await staffOrders(new URL(req.url ?? '/', 'http://localhost').searchParams);
    } catch { return reply({ error: 'Orders could not be loaded. Try again.' }, 503); }
  },
};
