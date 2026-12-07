export type StaffOrderSource = 'medusa' | 'demo';
export interface StaffOrder {
  origin: StaffOrderSource;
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
  return order.payment === 'paid' || order.payment === 'captured' ? 'Paid' : order.payment?.replaceAll('_', ' ') || 'Not available';
}
