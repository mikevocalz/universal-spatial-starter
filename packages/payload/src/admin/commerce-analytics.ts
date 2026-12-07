import type { Endpoint } from 'payload';
import { readUserId, userHasRole } from '../access/roles.ts';
import { medusaAdminCall, readMedusaAdminEnv } from '../inbox/medusa-admin.ts';
import { COMMERCE_ANALYTICS_ROLES, type CommerceAnalytics, type Period, orderCap, orderReport, ordersPath, pageSize, reportWindow } from './commerce-analytics-report.ts';

export { COMMERCE_ANALYTICS_ROLES };
const reply = (body: unknown, status = 200) => Response.json(body, {
  status, headers: { 'cache-control': 'private, no-store', vary: 'Cookie, Authorization' },
});

export async function readCommerceAnalytics(
  period: Period,
  { now = Date.now(), fetchImpl = fetch }: { now?: number; fetchImpl?: typeof fetch } = {},
): Promise<CommerceAnalytics> {
  const window = reportWindow(period, now);
  try {
    const env = readMedusaAdminEnv(process.env);
    if (!env) return { state: 'not-configured', window };
    const timeout = AbortSignal.timeout(8_000);
    const scopedFetch: typeof fetch = (input, init) => fetchImpl(input, {
      ...init, signal: AbortSignal.any([timeout, ...(init?.signal ? [init.signal] : [])]),
    });
    const rows: unknown[] = [];
    let count: number | undefined;
    // Fixed, bounded Medusa Admin API reads only. No arbitrary query or SQL ingress.
    for (let offset = 0; offset < orderCap; offset += pageSize) {
      const page = await medusaAdminCall<{ orders?: unknown; count?: unknown }>(
        env, 'GET', ordersPath(window, offset), undefined, scopedFetch,
      );
      if (!Array.isArray(page.orders) || page.orders.length > pageSize ||
          typeof page.count !== 'number' || !Number.isSafeInteger(page.count) || page.count < 0 ||
          (count !== undefined && count !== page.count)) return { state: 'unavailable', window };
      if (page.count > orderCap) return { state: 'too-many', window };
      count = page.count;
      rows.push(...page.orders);
      if (rows.length === count) return orderReport(window, rows);
      if (rows.length > count || page.orders.length < pageSize) return { state: 'unavailable', window };
    }
    return { state: 'unavailable', window };
  } catch {
    return { state: 'unavailable', window };
  }
}

export const commerceAnalyticsEndpoint: Endpoint = {
  path: '/admin-workspace/analytics', method: 'get',
  handler: async req => {
    const id = readUserId(req.user);
    if (req.user?.collection !== 'users' || id === undefined) return reply({ error: 'Sign in to the staff dashboard.' }, 401);
    if (!userHasRole(req.user, COMMERCE_ANALYTICS_ROLES)) return reply({ error: 'Store analytics access is required.' }, 403);
    const query = new URL(req.url ?? '/', 'http://localhost').searchParams;
    const period = query.get('period') ?? '7d';
    if ((period !== 'today' && period !== '7d' && period !== '30d') ||
        query.getAll('period').length > 1 || [...query.keys()].some(key => key !== 'period')) {
      return reply({ error: 'Choose today, 7d or 30d.' }, 400);
    }
    try {
      const current = await req.payload.findByID({ collection: 'users', id, depth: 0, select: { role: true }, overrideAccess: true, req });
      if (!userHasRole(current, COMMERCE_ANALYTICS_ROLES)) return reply({ error: 'Store analytics access is required.' }, 403);
      return reply(await readCommerceAnalytics(period));
    } catch {
      return reply({ error: 'Analytics could not be loaded. Try again.' }, 503);
    }
  },
};
