/// <reference types="jest" />
import { screen } from '@testing-library/react-native';
import { ordersCopy } from '../../storefront/copy/orders';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { wishlistStore } from '../../storefront/wishlist';
import { OrdersScreen } from '../commerce/OrdersScreen';
import { WishlistScreen } from '../commerce/WishlistScreen';
import { renderScreen } from './render';
import { SIGNED_IN_USER, resetSession, setSession } from './session';

jest.mock('../../account/auth-client', () => jest.requireActual('./session').authClientMock);

beforeEach(() => {
  resetSession();
  wishlistStore.setState({ productIds: [], status: 'idle', pending: [] });
});

describe('OrdersScreen (native)', () => {
  // Native titles these in the stack header, so the body is what differs from web.
  it.each(['orders', 'track', 'returns'] as const)('asks a signed-out shopper to sign in (%s)', async (mode) => {
    await renderScreen(<OrdersScreen mode={mode} />);

    expect(screen.getByRole('header', { name: ordersCopy.signedOutHeading })).toBeOnTheScreen();
    expect(screen.getByText(ordersCopy.signedOutBody)).toBeOnTheScreen();
    expect(screen.getByText(ordersCopy.signIn)).toBeOnTheScreen();
    expect(globalThis.fetch).not.toHaveBeenCalled();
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

  it('says the wishlist did not load when Payload cannot be reached', async () => {
    setSession({ user: SIGNED_IN_USER });
    await renderScreen(<WishlistScreen />);

    expect(await screen.findByRole('header', { name: wishlistCopy.loadFailedHeading })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: wishlistCopy.retry })).toBeOnTheScreen();
  });
});
