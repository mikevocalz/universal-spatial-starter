// Words and amounts the register shows, shared by the web and native screens
// so a failure reads the same on both. docs/design/square/pos-register/copy.md
// is the reference for every string here.
import { minorUnitDigits } from '../src/money.ts';
import type { SquarePosClientErrorCode } from './client.ts';
import type { MoneyMinor, SquarePosCheckoutStatus, SquarePosTenderType } from './contract.ts';
import type { TenderBlock } from './tenders.ts';

export const TENDER_LABEL: Readonly<Record<SquarePosTenderType, string>> = {
  card: 'Card',
  gift_card: 'Gift card',
  cash: 'Cash',
  terminal: 'Square Terminal',
  mobile_payments_sdk: 'Card reader',
};

export function tenderReason(block: TenderBlock, missingScopes: readonly string[] = []): string {
  switch (block) {
    case 'no_permission':
      return 'Your POS role cannot take payments. Ask a manager to change it.';
    case 'capability_off':
      return 'Not enabled for this location.';
    case 'missing_scopes':
      return missingScopes.length
        ? `Reconnect Square and grant ${missingScopes.join(', ')}.`
        : 'Reconnect Square and grant the missing permissions.';
    case 'not_connected':
      return 'Square is not connected for this business.';
    case 'no_device':
      return 'No Square Terminal is paired with this location.';
    case 'register_closed':
      return 'Open the register to take cash.';
    case 'web_payments_unconfigured':
      return 'Card entry is not set up on this server.';
    case 'not_on_this_device':
      return 'Not available on this device.';
  }
}

/** The message for a failed call, by the code the server or the client chose. */
export function errorMessage(code: SquarePosClientErrorCode): string {
  switch (code) {
    case 'invalid_input':
      return 'Some details were not accepted. Check them and try again.';
    case 'not_found':
      return 'That sale, cart or register no longer exists here.';
    case 'not_connected':
      return 'Square is not connected for this business. Connect it in Integrations, then try again.';
    case 'missing_permission':
      return 'Square has not granted the permission this needs. Reconnect Square and grant it.';
    case 'catalog_search_unavailable':
      return 'Product search is temporarily unavailable. Try again or scan the item’s code.';
    case 'square_unavailable':
      return 'Square did not answer. Nothing was charged. Try again.';
    case 'payment_declined':
      return 'The payment was declined. Ask for another way to pay.';
    case 'conflict':
      return 'This sale changed on another device. Reload it before taking payment.';
    case 'amount_mismatch':
      return 'The total changed before payment. Nothing was charged. Check the cart and try again.';
    case 'out_of_stock':
      return 'One of the items is out of stock at this location.';
    case 'unsupported':
      return 'This is not enabled for this location.';
    case 'forbidden':
      return 'Your POS role does not allow this. Ask a manager.';
    case 'register_closed':
      return 'The register is closed. Open it first.';
    case 'unauthorized':
      return 'Your session ended. Sign in again.';
    case 'network':
      return 'No connection to the store server. Nothing was charged. Check the network and try again.';
    case 'unknown':
      return 'The store server could not complete this. Try again.';
  }
}

export const CHECKOUT_STATUS_LABEL: Readonly<Record<SquarePosCheckoutStatus, string>> = {
  awaiting_payment: 'Waiting for payment',
  paid: 'Paid',
  completed: 'Completed',
  failed: 'Failed',
  canceled: 'Canceled',
  partially_refunded: 'Partly refunded',
  refunded: 'Refunded',
};

/** `$12.50` in the device's locale. */
export function formatMoney(value: MoneyMinor, locale?: string): string {
  const digits = minorUnitDigits(value.currency);
  return new Intl.NumberFormat(locale, { style: 'currency', currency: value.currency, minimumFractionDigits: digits, maximumFractionDigits: digits })
    .format(value.amount / 10 ** digits);
}

/**
 * Reads an amount the staff member typed ("20", "20.5", "20.50") as minor
 * units, or null when it is not a plain non-negative amount with at most the
 * currency's digits. Commas as thousands separators are ignored.
 */
export function parseMinor(text: string, currency: string): number | null {
  const digits = minorUnitDigits(currency);
  const clean = text.trim().replace(/,/g, '');
  const pattern = digits === 0 ? /^\d+$/ : new RegExp(`^\\d+(\\.\\d{1,${digits}})?$`);
  if (!pattern.test(clean)) return null;
  const [whole = '0', fraction = ''] = clean.split('.');
  const amount = Number.parseInt(whole, 10) * 10 ** digits + (digits ? Number.parseInt(fraction.padEnd(digits, '0') || '0', 10) : 0);
  return Number.isSafeInteger(amount) ? amount : null;
}
