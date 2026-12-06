/// <reference types="jest" />
import { act, fireEvent, screen } from '@testing-library/react-native';
import * as commerceEnv from '../../storefront/commerce-env';
import { commerceClient } from '../../storefront/bag';
import { ordersCopy } from '../../storefront/copy/orders';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { wishlistStore } from '../../storefront/wishlist';
import { OrdersScreen } from '../commerce/OrdersScreen';
import { WishlistScreen } from '../commerce/WishlistScreen';
import { renderScreen } from './render';
import { SIGNED_IN_USER, resetSession, setSession } from './session';

jest.mock('../../account/auth-client', () => jest.requireActual('./session').authClientMock);
jest.mock('../../storefront/bag', () => {
  const actual = jest.requireActual('../../storefront/bag');
  return { ...actual, commerceClient: jest.fn(actual.commerceClient) };
});

beforeEach(() => {
  resetSession();
  wishlistStore.setState({ productIds: [], status: 'idle', pending: [] });
});

describe('OrdersScreen (native)', () => {
  // Native titles these in the stack header, so the body is what differs from web.
  it.each(['orders', 'track', 'returns', 'detail'] as const)('asks a signed-out shopper to sign in (%s)', async (mode) => {
    await renderScreen(<OrdersScreen mode={mode} />);

    expect(screen.getByRole('header', { name: ordersCopy.signedOutHeading })).toBeOnTheScreen();
    expect(screen.getByText(ordersCopy.signedOutBody)).toBeOnTheScreen();
    expect(screen.getByText(ordersCopy.signIn)).toBeOnTheScreen();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('loads one owned order and its tracking without pulling the full history', async () => {
    setSession({ user: SIGNED_IN_USER });
    const id = 'order_01ATELIER001';
    const retrieve = jest.fn(async () => ({ id, display_id: 62, created_at: '2026-11-30T11:00:00Z', total: 850, currency_code: 'usd', items: [{ id: 'line-1', title: 'Arc Chair', quantity: 2 }], fulfillment_status: 'shipped' }));
    const status = jest.fn(async () => ({ fulfillments: [{ id: 'ship-1', shipped_at: '2026-11-30T11:10:00Z', tracking: [{ number: 'ATELIER123' }] }], returns: [], exchanges: [] }));
    const list = jest.fn();
    jest.mocked(commerceClient).mockResolvedValueOnce({ orders: { list, retrieve, status } } as unknown as Awaited<ReturnType<typeof commerceClient>>);
    await renderScreen(<OrdersScreen mode="detail" orderId={id} />);
    expect(await screen.findByRole('header', { name: ordersCopy.order(62) })).toBeOnTheScreen();
    expect(screen.getByText('Arc Chair')).toBeOnTheScreen();
    expect(screen.getByText('Quantity 2')).toBeOnTheScreen();
    expect(screen.getByText('Tracking ATELIER123')).toBeOnTheScreen();
    expect(retrieve).toHaveBeenCalledWith(id);
    expect(status).toHaveBeenCalledWith(id);
    expect(list).not.toHaveBeenCalled();
  });

  it('does not disclose details when the authenticated order endpoint refuses the order', async () => {
    setSession({ user: SIGNED_IN_USER });
    const retrieve = jest.fn(async () => { throw Object.assign(new Error('Order not found'), { kind: 'not-found', status: 404 }); });
    const status = jest.fn();
    jest.mocked(commerceClient).mockResolvedValueOnce({ orders: { retrieve, status } } as unknown as Awaited<ReturnType<typeof commerceClient>>);
    await renderScreen(<OrdersScreen mode="detail" orderId="order_01OTHERUSER00" />);
    expect(await screen.findByRole('header', { name: ordersCopy.unavailableHeading })).toBeOnTheScreen();
    expect(screen.getByText(ordersCopy.backToOrders)).toBeOnTheScreen();
    expect(status).not.toHaveBeenCalled();
  });

  it('shows the loading state while the session is read', async () => {
    setSession({ isPending: true });
    await renderScreen(<OrdersScreen mode="orders" />);

    expect(screen.getByLabelText(ordersCopy.loading)).toBeBusy();
    expect(screen.queryByText(ordersCopy.signedOutHeading)).not.toBeOnTheScreen();
  });

  it('says the orders did not load when Medusa cannot be reached', async () => {
    setSession({ user: SIGNED_IN_USER });
    await renderScreen(<OrdersScreen mode="orders" />);

    expect(await screen.findByRole('header', { name: ordersCopy.loadFailedHeading })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: ordersCopy.retry })).toBeOnTheScreen();
  });
});

describe('WishlistScreen (native)', () => {
  it('asks a signed-out shopper to sign in', async () => {
    await renderScreen(<WishlistScreen />);

    expect(screen.getByRole('header', { name: wishlistCopy.signedOutHeading })).toBeOnTheScreen();
    expect(screen.getByText(wishlistCopy.signedOutBody)).toBeOnTheScreen();
    expect(screen.getByText(wishlistCopy.signIn)).toBeOnTheScreen();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('renders saved rows on the native path and removes a discontinued product', async () => {
    setSession({ user: SIGNED_IN_USER });
    const id = 'prod_missing_fixture';
    const config = jest.spyOn(commerceEnv, 'commerceConfig').mockReturnValue({ baseUrl: 'http://localhost:9000', publishableKey: 'pk_fixture' });
    const fetch = jest.mocked(globalThis.fetch);
    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ wishlist: { productIds: [id] } })));
    fetch.mockResolvedValueOnce(new Response(JSON.stringify({ wishlist: { productIds: [] } })));
    const byIds = jest.fn(async () => []);
    jest.mocked(commerceClient).mockResolvedValue({ products: { byIds } } as unknown as Awaited<ReturnType<typeof commerceClient>>);
    try {
      await renderScreen(<WishlistScreen />);
      expect(await screen.findByText(wishlistCopy.noLongerSold)).toBeOnTheScreen();
      expect(byIds).toHaveBeenCalledWith([id]);
      await act(async () => { fireEvent.press(screen.getByRole('button', { name: wishlistCopy.remove(wishlistCopy.noLongerSold) })); });
      expect(await screen.findByRole('header', { name: wishlistCopy.emptyHeading })).toBeOnTheScreen();
      expect(fetch).toHaveBeenCalledWith('http://localhost:3000/payload-api/wishlists/toggle', expect.objectContaining({ method: 'POST', body: JSON.stringify({ productId: id, saved: false }) }));
    } finally {
      config.mockRestore();
      jest.mocked(commerceClient).mockImplementation(jest.requireActual('../../storefront/bag').commerceClient);
    }
  });

  it('reads a saved piece from the published catalog when Medusa is not configured', async () => {
    setSession({ user: SIGNED_IN_USER });
    const id = 'prod_catalog_fixture';
    const fetch = jest.mocked(globalThis.fetch);
    fetch.mockResolvedValueOnce(Response.json({ wishlist: { productIds: [id] } }));
    fetch.mockResolvedValueOnce(Response.json({ docs: [{ handle: 'vale-chair', title: 'Vale Chair', medusaId: id }] }));
    await renderScreen(<WishlistScreen />);
    expect(await screen.findByText('Vale Chair')).toBeOnTheScreen();
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/payload-api/products?'), expect.objectContaining({ credentials: 'omit' }));
  });

  it('says the wishlist did not load when Payload cannot be reached', async () => {
    setSession({ user: SIGNED_IN_USER });
    await renderScreen(<WishlistScreen />);

    expect(await screen.findByRole('header', { name: wishlistCopy.loadFailedHeading })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: wishlistCopy.retry })).toBeOnTheScreen();
  });
});
