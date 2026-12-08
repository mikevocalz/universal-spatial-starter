/// <reference types="jest" />
import { screen } from '@testing-library/react-native';
import { bagStore, hydrateBag } from '../../storefront/bag';
import { checkoutStore } from '../../storefront/checkout';
import { stripePublishableKey } from '../../storefront/commerce-env';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { STRIPE_PROVIDER_ID } from '@acme/commerce/storefront/checkout-store';
import { DELIVERY_SLOTS, SHIPPING_OPTIONS, cartFixture, whiteGloveCartFixture } from '../__fixtures__/commerce';
import { CheckoutScreen } from '../commerce/CheckoutScreen';
import { renderScreen } from './render';

jest.mock('../../storefront/commerce-env', () => ({
  ...jest.requireActual('../../storefront/commerce-env'),
  stripePublishableKey: jest.fn(),
}));

beforeAll(async () => {
  await hydrateBag();
});

beforeEach(() => {
  bagStore.setState({ cart: null, cartId: null, count: 0, status: 'ready', error: null, busy: false });
  checkoutStore.getState().reset();
  jest.mocked(stripePublishableKey).mockReturnValue('');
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
  it.each([
    ['live publishable', 'pk_' + 'live_fixture', false],
    ['secret', 'sk_' + 'test_fixture', false],
    ['unset', '', false],
    ['test publishable', 'pk_' + 'test_fixture', true],
  ] as const)('only opens a Stripe payment session with an allowed key (%s)', async (_label, key, allowed) => {
    const cart = cartFixture();
    const startPayment = checkoutStore.getState().startPayment;
    const start = jest.fn(async () => false);
    jest.mocked(stripePublishableKey).mockReturnValue(key);
    bagStore.setState({ cart, cartId: cart.id, count: 3 });
    checkoutStore.setState({ step: 'payment', providers: [STRIPE_PROVIDER_ID], startPayment: start });
    try {
      await renderScreen(<CheckoutScreen />);
      if (allowed) {
        expect(start).toHaveBeenCalledTimes(1);
        expect(start).toHaveBeenCalledWith(STRIPE_PROVIDER_ID);
        expect(screen.getByText(checkoutCopy.paymentLoading)).toBeOnTheScreen();
      } else {
        expect(start).not.toHaveBeenCalled();
        expect(screen.getByText(checkoutCopy.noPayment)).toBeOnTheScreen();
      }
    } finally {
      checkoutStore.setState({ startPayment });
    }
  });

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
