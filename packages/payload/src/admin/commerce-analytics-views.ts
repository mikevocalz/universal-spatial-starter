import type { CommerceAnalytics, Period } from './commerce-analytics-report.ts';
import { periods } from './commerce-analytics-report.ts';

export const reportViews = {
  overview: 'Overview',
  trend: 'Daily volume chart',
  daily: 'Daily volume table',
  captured: 'Captured totals',
  recent: 'Recent orders',
} as const;
export type ReportView = keyof typeof reportViews;
export type SavedReport = Readonly<{ period: Period; view: ReportView }>;
export const maxSavedReports = 8;

export function isReportView(value: unknown): value is ReportView {
  return typeof value === 'string' && Object.hasOwn(reportViews, value);
}

export function reportStorageKey(id: unknown, adminPath: string): string | undefined {
  const viewer = typeof id === 'number' && Number.isSafeInteger(id) ? String(id) : id;
  if (typeof viewer !== 'string' || !/^[a-z0-9_-]{1,64}$/i.test(viewer)) return undefined;
  return 'atelier:analytics:views:v1:' + encodeURIComponent(adminPath) + ':' + viewer;
}

export const reportKey = ({ period, view }: SavedReport) => period + ':' + view;
export function readSavedReports(input: string | null): SavedReport[] {
  if (!input || input.length > 4096) return [];
  try {
    const value: unknown = JSON.parse(input);
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    const result: SavedReport[] = [];
    for (const row of value) {
      if (result.length === maxSavedReports) break;
      if (typeof row !== 'object' || row === null) continue;
      const { period, view } = row as { period?: unknown; view?: unknown };
      if (!periods.some(p => p === period) || !isReportView(view)) continue;
      const entry = { period: period as Period, view };
      const key = reportKey(entry);
      if (!seen.has(key)) { result.push(entry); seen.add(key); }
    }
    return result;
  } catch {
    return [];
  }
}

/** Serialize only report dimensions. Never include saved labels, PII, hidden fields,
 * or stringified server responses; spreadsheet formulas cannot be emitted. */
export function reportCsv(report: Extract<CommerceAnalytics, { state: 'ready' }>, view: ReportView): string {
  const safeDate = (value: string) => /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}\.\d{3}Z)?$/.test(value) ? value : '';
  const safeNumber = (value: number) => Number.isFinite(value) && value >= 0 ? String(value) : '';
  const period = report.window.period;
  const common = [periods.some(p => p === period) ? period : '', safeDate(report.window.from), safeDate(report.window.until)];
  const grid: string[][] = [['period', 'from_utc', 'before_utc']];
  if (view === 'captured') {
    grid[0]!.push('currency', 'captured_orders_with_amount', 'captured_order_total', 'captured_orders_without_amount');
    for (const row of report.capturedByCurrency) grid.push([...common, /^[A-Z]{3}$/.test(row.currency) ? row.currency : '', safeNumber(row.orders), safeNumber(row.total), '']);
    if (report.missingCapturedAmounts > 0) grid.push([...common, '', '', '', safeNumber(report.missingCapturedAmounts)]);
  } else if (view === 'recent') {
    grid[0]!.push('order_reference', 'placed_at_utc', 'payment_status');
    for (const row of report.recent) grid.push([...common,
      /^#\d+$/.test(row.reference) ? row.reference : '', safeDate(row.date),
      row.payment && /^[a-z_]{1,32}$/.test(row.payment) ? row.payment : '',
    ]);
  } else {
    grid[0]!.push('date_utc', 'orders_placed', 'fully_captured_orders');
    for (const day of report.days) grid.push([...common, safeDate(day.date), safeNumber(day.orders), safeNumber(day.captured)]);
  }
  return grid.map(line => line.join(',')).join('\r\n') + '\r\n';
}
