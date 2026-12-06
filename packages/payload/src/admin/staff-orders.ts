import type { Endpoint } from 'payload';
import type { StaffOrder, StaffOrderPage } from '@acme/app/admin/staff-orders';
import { readUserId, userHasRole } from '../access/roles.ts';
import { CRM_MANAGER_ROLES } from '../crm/policy.ts';
import { orderAdminUrl } from '../crm/medusa-history.ts';
import { medusaAdminCall, readMedusaAdminEnv } from '../inbox/medusa-admin.ts';
import { demoDb } from '../demo/db.ts';
import { demoOrderView, enabled } from '../demo/orders.ts';

const limit = 20;
const headers = { 'cache-control': 'private, no-store', vary: 'Cookie, Authorization' };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });

interface CommerceOrder {
  id: string; display_id: number; created_at: string; status: string; payment_status: string; fulfillment_status: string;
  total?: number; currency_code: string; items?: { title: string; quantity: number }[];
}

export async function staffOrders(query: URLSearchParams): Promise<Response> {
  const demoEnabled = enabled();
  const source = query.get('source') ?? (demoEnabled ? 'demo' : 'medusa');
  const page = Number(query.get('page') ?? 1);
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000 || (source !== 'demo' && source !== 'medusa')) return reply({ error: 'Invalid order list.' }, 400);
  const offset = (page - 1) * limit;
  let orders: StaffOrder[] = [];
  let connected = true;
  if (source === 'demo') {
    if (!demoEnabled) return reply({ error: 'Demo checkout is disabled.' }, 404);
    const rows = await demoDb().query('SELECT number,placed_at,lines FROM payload.demo_orders ORDER BY placed_at DESC,number DESC LIMIT $1 OFFSET $2', [limit + 1, offset]);
    orders = rows.rows.map(raw => {
      const row = demoOrderView(raw);
      return { id: row.number, reference: 'Demo #' + row.number, date: new Date(row.date).toISOString(), status: row.status,
        payment: 'Test card approved', fulfillment: row.status, currency: 'USD', total: row.items.reduce((sum, item) => sum + item.total, 0),
        items: row.items.map(item => ({ name: [item.title, item.finish].filter(Boolean).join(' · '), quantity: item.quantity })), adminUrl: null };
    });
  } else {
    const env = readMedusaAdminEnv(process.env);
    connected = Boolean(env);
    if (env) {
      const params = new URLSearchParams({ limit: String(limit + 1), offset: String(offset), order: '-created_at',
        fields: 'id,display_id,created_at,status,payment_status,fulfillment_status,currency_code,total,items.title,items.quantity' });
      const result = await medusaAdminCall<{ orders: CommerceOrder[] }>(env, 'GET', '/admin/orders?' + params);
      orders = result.orders.map(row => ({ id: row.id, reference: '#' + row.display_id, date: row.created_at, status: row.status,
        payment: row.payment_status, fulfillment: row.fulfillment_status, currency: row.currency_code, total: row.total ?? null,
        items: (row.items ?? []).map(item => ({ name: item.title, quantity: item.quantity })), adminUrl: orderAdminUrl(env.backendUrl, row.id) }));
    }
  }
  return reply({ source, demoEnabled, connected, hasNext: orders.length > limit, orders: orders.slice(0, limit) } satisfies StaffOrderPage);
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
