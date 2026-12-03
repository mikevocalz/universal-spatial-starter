/// <reference types="jest" />
import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { bagStore, hydrateBag } from '../../storefront/bag';
import { bagCopy } from '../../storefront/copy/bag';
import { BAG_LINES, cartFixture } from '../__fixtures__/commerce';
import { BagScreen } from '../roots/BagScreen';
import { renderScreen } from './render';

const EMPTY_BAG = { cart: null, cartId: null, count: 0, status: 'ready', error: null, busy: false } as const;

beforeAll(async () => {
  // Read the (empty) stored bag once, so the screen's own hydration is a no-op
  // and cannot overwrite the state each test sets.
  await hydrateBag();
});

beforeEach(() => {
  bagStore.setState(EMPTY_BAG);
});

describe('BagScreen (native)', () => {
  it('shows the empty bag with a way back to the shop when there is no cart', async () => {
    await renderScreen(<BagScreen />);

    expect(screen.getByRole('header', { name: bagCopy.emptyHeading })).toBeOnTheScreen();
    expect(screen.getByText(bagCopy.emptyBody)).toBeOnTheScreen();
    expect(screen.getByText(bagCopy.rootEmptyAction)).toBeOnTheScreen();
    expect(screen.queryByText(bagCopy.checkout)).not.toBeOnTheScreen();
  });

  it("lists each line with Medusa's amounts and links on to checkout", async () => {
    const cart = cartFixture();
    bagStore.setState({ cart, cartId: cart.id, count: 3, status: 'ready' });
    await renderScreen(<BagScreen />);

    for (const line of BAG_LINES) {
      expect(screen.getByText(line.title)).toBeOnTheScreen();
      // On the line and, for catalog materials, again on the summary's sample card.
      expect(screen.getAllByText(line.variant).length).toBeGreaterThanOrEqual(1);
      expect(screen.getByRole('button', { name: bagCopy.removeLine(line.title) })).toBeOnTheScreen();
    }
    // Line totals, then the subtotal, the pieces total and the checkout bar's total (all $4,745).
    expect(screen.getByText('$3,495')).toBeOnTheScreen();
    expect(screen.getByText('$1,250')).toBeOnTheScreen();
    expect(screen.getAllByText('$4,745')).toHaveLength(3);
    expect(screen.getByText(bagCopy.deliveryValue)).toBeOnTheScreen();
    expect(screen.getByText(bagCopy.taxValue)).toBeOnTheScreen();
    // The summary's action and the checkout bar's (the screen width decides which one shows).
    expect(screen.getAllByText(bagCopy.checkout)).toHaveLength(2);
  });

  it('says the bag did not load, and asks Medusa again on retry', async () => {
    bagStore.setState({ cart: null, cartId: 'cart_01', status: 'error' });
    await renderScreen(<BagScreen />);

    expect(screen.getByRole('header', { name: bagCopy.loadFailedHeading })).toBeOnTheScreen();
    expect(screen.getByText(bagCopy.loadFailedBody)).toBeOnTheScreen();

    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: bagCopy.retry }));
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    const [url] = jest.mocked(globalThis.fetch).mock.calls[0]!;
    expect(String(url)).toContain('/store/carts/cart_01');
    // Still offline: the failure screen stays, with the retry.
    expect(await screen.findByRole('button', { name: bagCopy.retry })).toBeOnTheScreen();
  });
});
