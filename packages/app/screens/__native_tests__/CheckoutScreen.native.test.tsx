/// <reference types="jest" />
import { screen } from '@testing-library/react-native';
import { bagStore, hydrateBag } from '../../storefront/bag';
import { checkoutStore } from '../../storefront/checkout';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { DELIVERY_SLOTS, SHIPPING_OPTIONS, cartFixture, whiteGloveCartFixture } from '../__fixtures__/commerce';
import { CheckoutScreen } from '../commerce/CheckoutScreen';
import { renderScreen } from './render';

beforeAll(async () => {
  await hydrateBag();
});

beforeEach(() => {
  bagStore.setState({ cart: null, cartId: null, count: 0, status: 'ready', error: null, busy: false });
  checkoutStore.getState().reset();
});

const ADDRESS_LABELS = [
  checkoutCopy.email,
  checkoutCopy.firstName,
  checkoutCopy.lastName,
  checkoutCopy.address1,
  checkoutCopy.address2,
  checkoutCopy.city,
  checkoutCopy.state,
  checkoutCopy.postcode,
  checkoutCopy.phone,
];

describe('CheckoutScreen (native)', () => {
  it('sends an empty bag back to the shop', async () => {
    await renderScreen(<CheckoutScreen />);

    expect(screen.getByRole('header', { name: checkoutCopy.emptyHeading })).toBeOnTheScreen();
    expect(screen.getByText(checkoutCopy.emptyBody)).toBeOnTheScreen();
    expect(screen.getByText(checkoutCopy.emptyAction)).toBeOnTheScreen();
  });

  it("opens on the address step, beside Medusa's order summary", async () => {
    const cart = cartFixture();
    bagStore.setState({ cart, cartId: cart.id, count: 3 });
    await renderScreen(<CheckoutScreen />);

    expect(screen.getByRole('header', { name: checkoutCopy.contactHeading })).toBeOnTheScreen();
    for (const label of ADDRESS_LABELS) expect(screen.getByText(label)).toBeOnTheScreen();
    expect(screen.getByText(checkoutCopy.usOnly)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: checkoutCopy.continueToDelivery })).toBeEnabled();

    expect(screen.getByRole('header', { name: checkoutCopy.summaryHeading })).toBeOnTheScreen();
    expect(screen.getByText(checkoutCopy.deliveryPending)).toBeOnTheScreen();
    // Medusa's $4,745 three times: the total beside the summary heading on a
    // phone, then the subtotal and the total rows, before delivery and tax.
    expect(screen.getAllByText('$4,745')).toHaveLength(3);
  });

  it('lists the delivery options, and the white-glove windows with places left', async () => {
    const cart = whiteGloveCartFixture();
    bagStore.setState({ cart, cartId: cart.id, count: 3 });
    checkoutStore.setState({ step: 'delivery', options: SHIPPING_OPTIONS, slots: DELIVERY_SLOTS });
    await renderScreen(<CheckoutScreen />);

    const parcel = screen.getByRole('radio', { name: /Parcel delivery/ });
    const whiteGlove = screen.getByRole('radio', { name: /White-glove delivery/ });
    expect(parcel).not.toBeChecked();
    expect(whiteGlove).toBeChecked();
    expect(parcel).toHaveTextContent(new RegExp(checkoutCopy.free));
    expect(whiteGlove).toHaveTextContent(/\$250/);
    expect(screen.getByText(SHIPPING_OPTIONS[1]!.type.description)).toBeOnTheScreen();

    expect(screen.getByText(checkoutCopy.whiteGloveSlotsHeading)).toBeOnTheScreen();
    expect(screen.getByText(checkoutCopy.whiteGloveSlotsBody(15))).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: /8 am to 12 pm/ })).toHaveTextContent(new RegExp(checkoutCopy.slotRemaining(3)));
    expect(screen.getByRole('radio', { name: /12 pm to 4 pm/ })).toHaveTextContent(new RegExp(checkoutCopy.slotRemaining(1)));
    // The address step is done: it shows as a summary with a way back.
    expect(screen.queryByRole('button', { name: checkoutCopy.continueToDelivery })).not.toBeOnTheScreen();
    expect(screen.getByText('ada@example.com')).toBeOnTheScreen();
    expect(screen.getByText(/Ada Lovelace, 12 Crosby Street, New York NY 10013/)).toBeOnTheScreen();
  });
});
