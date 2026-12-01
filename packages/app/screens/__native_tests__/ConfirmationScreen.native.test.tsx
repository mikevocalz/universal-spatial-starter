/// <reference types="jest" />
import { screen } from '@testing-library/react-native';
import { checkoutStore } from '../../storefront/checkout';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { orderFixture } from '../__fixtures__/commerce';
import { ConfirmationScreen } from '../commerce/ConfirmationScreen';
import { renderScreen } from './render';

beforeEach(() => {
  checkoutStore.getState().reset();
});

describe('ConfirmationScreen (native)', () => {
  it("thanks the shopper with Medusa's order number, items and totals", async () => {
    const order = orderFixture();
    checkoutStore.setState({ step: 'done', order, orderId: order.id });
    await renderScreen(<ConfirmationScreen />);

    expect(await screen.findByRole('header', { name: checkoutCopy.confirmedHeading(7) })).toBeOnTheScreen();
    expect(screen.getByText('Thank you. Order 7 is placed.')).toBeOnTheScreen();
    expect(screen.getByText(checkoutCopy.confirmedBody('ada@example.com'))).toBeOnTheScreen();
    expect(screen.getByText('Arc Modular Sofa, Ivory bouclé × 1')).toBeOnTheScreen();
    expect(screen.getByText('$3,495')).toBeOnTheScreen();
    expect(screen.getByText('$250')).toBeOnTheScreen();
    expect(screen.getByText('$3,745')).toBeOnTheScreen();
    expect(screen.getByText(checkoutCopy.confirmedOrders)).toBeOnTheScreen();
    // The order is already on the device, so nothing is read from Medusa.
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it('says there is no recent order when the device holds none', async () => {
    await renderScreen(<ConfirmationScreen />);

    expect(await screen.findByRole('header', { name: checkoutCopy.confirmMissingHeading })).toBeOnTheScreen();
    expect(screen.getByText(checkoutCopy.confirmMissingBody)).toBeOnTheScreen();
  });
});
