// Bounded operational projections of real Medusa orders, not settlement or refund accounting.
const dayMs = 86_400_000;
export const pageSize = 50;
export const orderCap = 200;
export const COMMERCE_ANALYTICS_ROLES = ['ops', 'admin'] as const;
export const periods = ['today', '7d', '30d'] as const;
export type Period = (typeof periods)[number];
export interface Window { period: Period; from: string; until: string }
export function reportWindow(period: Period, now = Date.now()): Window {
  const today = Math.floor(now / dayMs) * dayMs;
  const days = period === 'today' ? 1 : period === '7d' ? 7 : 30;
  return { period, from: new Date(today - (days - 1) * dayMs).toISOString(), until: new Date(now).toISOString() };
}
export type CommerceAnalytics =
  | { state: 'not-configured' | 'unavailable' | 'too-many'; window: Window }
  | {
    state: 'ready'; window: Window; orders: number; captured: number; canceled: number;
    capturedByCurrency: { currency: string; total: number; orders: number }[];
    missingCapturedAmounts: number;
    days: { date: string; orders: number; captured: number }[];
    recent: { reference: string; date: string; payment: string | null }[];
  };

const safeState = (v: unknown): string | null => typeof v === 'string' && /^[a-z_]{1,32}$/.test(v) ? v : null;

export function orderReport(window: Window, rows: unknown[]): CommerceAnalytics {
  if (rows.length > orderCap) return { state: 'too-many', window };
  const orders = new Set<string>();
  const days = new Map<string, { date: string; orders: number; captured: number }>();
  const amounts = new Map<string, { currency: string; total: number; orders: number }>();
  const recent: { reference: string; date: string; payment: string | null }[] = [];
  const from = Date.parse(window.from);
  const until = Date.parse(window.until);
  for (let t = from; t <= until; t += dayMs) {
    const date = new Date(t).toISOString().slice(0, 10);
    days.set(date, { date, orders: 0, captured: 0 });
  }
  let captured = 0, canceled = 0, missingCapturedAmounts = 0;
  for (const raw of rows) {
    if (typeof raw !== 'object' || raw === null) return { state: 'unavailable', window };
    const row = raw as Record<string, unknown>;
    const t = typeof row.created_at === 'string' ? Date.parse(row.created_at) : NaN;
    if (typeof row.id !== 'string' || !/^order_[a-z0-9]{1,128}$/i.test(row.id) || orders.has(row.id) ||
        !Number.isFinite(t) || t < from || t >= until ||
        typeof row.display_id !== 'number' || !Number.isSafeInteger(row.display_id) || row.display_id < 1) return { state: 'unavailable', window };
    orders.add(row.id);
    const date = new Date(t).toISOString();
    const bucket = days.get(date.slice(0, 10));
    if (!bucket) return { state: 'unavailable', window };
    bucket.orders += 1;
    const payment = safeState(row.payment_status);
    const status = safeState(row.status);
    if (status === null || payment === null) return { state: 'unavailable', window };
    recent.push({ reference: '#' + row.display_id, date, payment });
    if (status === 'canceled') { canceled += 1; continue; }
    if (payment !== 'captured') continue;
    captured += 1;
    bucket.captured += 1;
    if (typeof row.currency_code !== 'string' || !/^[a-z]{3}$/i.test(row.currency_code) ||
        typeof row.total !== 'number' || !Number.isFinite(row.total) || row.total < 0) {
      missingCapturedAmounts += 1;
      continue;
    }
    const currency = row.currency_code.toUpperCase();
    const amount = amounts.get(currency) ?? { currency, total: 0, orders: 0 };
    amount.orders += 1;
    amount.total += row.total;
    if (!Number.isFinite(amount.total)) return { state: 'unavailable', window };
    amounts.set(currency, amount);
  }
  return { state: 'ready', window, orders: orders.size, captured, canceled, missingCapturedAmounts,
    capturedByCurrency: [...amounts.values()].sort((a, b) => a.currency.localeCompare(b.currency)),
    days: [...days.values()],
    recent: recent.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8),
  };
}

export function ordersPath(window: Window, offset: number): string {
  return '/admin/orders?' + new URLSearchParams({
    limit: String(pageSize), offset: String(offset), order: '-created_at',
    fields: 'id,display_id,created_at,status,payment_status,currency_code,total',
    'created_at[$gte]': window.from, 'created_at[$lt]': window.until,
  });
}
