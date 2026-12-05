/// <reference types="jest" />
import { act, fireEvent, screen } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { BusinessPurchasesSection } from '../account/BusinessPurchases';
import { renderScreen } from './render';

const mockQuotes = jest.fn();
const mockInvoices = jest.fn();
const mockAccept = jest.fn();
jest.mock('../../storefront/commerce-session', () => ({
  commerceSession: () => ({ businessQuotes: mockQuotes, businessInvoices: mockInvoices, acceptBusinessQuote: mockAccept }),
}));

const quote = {
  id: 'quote_1',
  lines: [{ item_id: 'line_1', title: 'Arc Chair', quantity: 2, unit_price: 400 }],
  agreed_subtotal: 800,
  currency_code: 'usd',
  expires_at: '2099-12-31T00:00:00Z',
  payment_terms: 'net_30',
  status: 'issued',
  po_number: null,
};

function purchases(canAccept: boolean, current = quote) {
  return { ok: true, data: { business: { can_accept_quotes: canAccept, po_required: true }, quotes: [current] } };
}

beforeEach(() => {
  mockQuotes.mockReset();
  mockInvoices.mockReset().mockResolvedValue({ ok: true, data: { invoices: [] } });
  mockAccept.mockReset();
});

it('keeps quotes invisible for a signed-in customer without a business account', async () => {
  mockQuotes.mockResolvedValue({ ok: true, data: { business: null, quotes: [] } });
  await renderScreen(<BusinessPurchasesSection />);
  expect(screen.queryByText('Business purchases')).not.toBeOnTheScreen();
  expect(mockInvoices).not.toHaveBeenCalled();
});

it('shows the quoted line but provides no acceptance control to buyers', async () => {
  mockQuotes.mockResolvedValue(purchases(false));
  await renderScreen(<BusinessPurchasesSection />);
  const review = await screen.findByRole('button', { name: 'Review quote' });
  await act(async () => { fireEvent.press(review); });
  expect(screen.getByText(/Arc Chair/)).toBeOnTheScreen();
  expect(screen.getByText('An approver must accept this quote.')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Accept quote and place order' })).not.toBeOnTheScreen();
});

it('requires a valid PO before acceptance, then displays the server-issued invoice', async () => {
  mockQuotes.mockResolvedValueOnce(purchases(true)).mockResolvedValue(purchases(true, { ...quote, status: 'converted' }));
  const invoice = { id: 'invoice_1', number: 'INV-001', amount: 800, balance: 800, paid: 0, status: 'open', currency_code: 'usd', due_at: '2100-01-30T00:00:00Z', po_number: 'PO-42' };
  mockInvoices.mockResolvedValueOnce({ ok: true, data: { invoices: [] } }).mockResolvedValue({ ok: true, data: { invoices: [invoice] } });
  mockAccept.mockResolvedValue({ ok: true, data: { invoice } });
  await renderScreen(<BusinessPurchasesSection />);
  const review = await screen.findByRole('button', { name: 'Review quote' });
  await act(async () => { fireEvent.press(review); });
  await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Accept quote and place order' })); });
  expect(screen.getByText('Enter a purchase-order number.')).toBeOnTheScreen();
  expect(mockAccept).not.toHaveBeenCalled();
  await act(async () => { fireEvent.changeText(screen.getByLabelText('Purchase-order number (required)'), ' PO-42 '); });
  await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Accept quote and place order' })); });
  expect(mockAccept).toHaveBeenCalledWith('quote_1', 'PO-42', false);
  expect(await screen.findByText('INV-001 · Open')).toBeOnTheScreen();
});

it('recovers an expired order without allowing a new order to be placed', async () => {
  mockQuotes.mockResolvedValue(purchases(true, { ...quote, expires_at: '2020-01-01T00:00:00Z' }));
  mockAccept.mockResolvedValue({ ok: false, reason: 'refused' });
  await renderScreen(<BusinessPurchasesSection />);
  const review = await screen.findByRole('button', { name: 'Review quote' });
  await act(async () => { fireEvent.press(review); });
  expect(screen.queryByRole('button', { name: 'Accept quote and place order' })).not.toBeOnTheScreen();
  await act(async () => { fireEvent.press(screen.getByRole('button', { name: 'Check existing order' })); });
  expect(mockAccept).toHaveBeenCalledWith('quote_1', undefined, true);
});


describe('issued quote deadline', () => {
  const expiresAt = '2026-12-05T03:00:00Z';
  const deadline = Date.parse(expiresAt);
  const acceptLabel = 'Accept quote and place order';
  const recoveryLabel = 'Check existing order';

  beforeEach(() => {
    jest.useFakeTimers({ now: deadline - 1_000 });
    mockQuotes.mockResolvedValue(purchases(true, { ...quote, expires_at: expiresAt }));
    mockAccept.mockResolvedValue({ ok: false, reason: 'refused' });
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  async function openQuote() {
    const result = await renderScreen(<BusinessPurchasesSection />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Review quote' }));
    return result;
  }

  it('replaces the accept button with recovery on the exact deadline', async () => {
    const view = await openQuote();
    await act(async () => { jest.advanceTimersByTime(999); });
    expect(screen.getByRole('button', { name: acceptLabel })).toBeOnTheScreen();
    await act(async () => { jest.advanceTimersByTime(1); });
    expect(screen.queryByRole('button', { name: acceptLabel })).not.toBeOnTheScreen();
    expect(screen.queryByLabelText('Purchase-order number (required)')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: recoveryLabel }));
    expect(mockAccept).toHaveBeenCalledWith('quote_1', undefined, true);
    await view.unmount();
  });

  it('uses recovery if the timer has not run yet, and refreshes on foreground resume', async () => {
    let notify: ((status: AppStateStatus) => void) | undefined;
    const remove = jest.fn();
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      notify = handler;
      return { remove };
    });
    const schedule = jest.spyOn(globalThis, 'setTimeout');
    const cancel = jest.spyOn(globalThis, 'clearTimeout');
    const view = await openQuote();
    const quoteTimer = schedule.mock.results[schedule.mock.calls.findIndex(([callback, delay]) =>
      typeof callback === 'function' && callback.name === 'observe' && delay === 1_000)]?.value;
    expect(quoteTimer).toBeDefined();
    // Simulate the clock passing the deadline while app timers are suspended.
    jest.setSystemTime(deadline + 1);
    await fireEvent.press(screen.getByRole('button', { name: acceptLabel }));
    expect(mockAccept).toHaveBeenCalledWith('quote_1', undefined, true);
    await act(async () => { notify?.('active'); });
    expect(screen.getByRole('button', { name: recoveryLabel })).toBeOnTheScreen();
    await view.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledWith(quoteTimer);
  });
});
