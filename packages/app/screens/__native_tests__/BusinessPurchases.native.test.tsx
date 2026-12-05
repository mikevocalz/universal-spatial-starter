/// <reference types="jest" />
import { act, fireEvent, screen } from '@testing-library/react-native';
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
