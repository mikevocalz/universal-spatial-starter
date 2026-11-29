/**
 * Money is an integer in minor units with an ISO 4217 code (law 9). The client
 * formats; it never adds, discounts or taxes.
 */
export interface Money {
  readonly amount: number;
  readonly currency: 'USD';
}

const formatters = new Map<string, Intl.NumberFormat>();
function formatter(currency: string, cents: boolean) {
  const key = `${currency}:${cents}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: cents ? 2 : 0,
      maximumFractionDigits: cents ? 2 : 0,
    });
    formatters.set(key, f);
  }
  return f;
}

/**
 * Price spec (docs/design/STORE-CONTRACT.md "Price"): whole dollars when the
 * amount has no cents ("$3,495"), two decimals otherwise ("$89.50"). The
 * minus sign is U+2212 so a refund line aligns with tabular figures.
 */
export function formatMoney({ amount, currency }: Money): string {
  if (!Number.isInteger(amount)) throw new TypeError(`Money.amount must be an integer in minor units, got ${amount}`);
  const text = formatter(currency, amount % 100 !== 0).format(Math.abs(amount) / 100);
  return amount < 0 ? `−${text}` : text;
}
