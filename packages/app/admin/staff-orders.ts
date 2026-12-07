export type StaffOrderSource = 'medusa' | 'demo';
export interface StaffOrder {
  origin: StaffOrderSource;
  salesperson?: { kind: 'online' } | { kind: 'staff'; name: string | null };
  id: string;
  reference: string;
  date: string;
  status: string;
  payment: string;
  fulfillment: string;
  total: number | null;
  currency: string;
  items: { name: string; quantity: number }[];
  adminUrl: string | null;
}
export interface StaffOrderPage {
  source: StaffOrderSource | 'all';
  medusaStatus?: 'available' | 'not-configured' | 'unavailable';
  nextCursor?: string;
  demoEnabled: boolean;
  connected: boolean;
  hasNext: boolean;
  orders: StaffOrder[];
}
export function staffOrderTotal(order: StaffOrder) {
  if (order.total === null || !/^[a-z]{3}$/i.test(order.currency)) return '—';
  return new Intl.NumberFormat(undefined, { style: 'currency', currency: order.currency.toUpperCase() }).format(order.total);
}

export function staffOrderPaymentLabel(order: StaffOrder) {
  if (order.payment === 'paid' || order.payment === 'captured') return 'Paid';
  if (order.payment === 'awaiting') return 'Awaiting payment';
  const label = order.payment?.replaceAll('_', ' ');
  return label ? label[0]!.toUpperCase() + label.slice(1) : 'Not available';
}

export function staffOrderSalesperson(order: StaffOrder) {
  if (order.salesperson?.kind === 'online' || order.origin === 'demo') return 'Online';
  if (order.salesperson?.kind === 'staff') return order.salesperson.name ?? 'Name unavailable';
  return 'Not verified';
}
