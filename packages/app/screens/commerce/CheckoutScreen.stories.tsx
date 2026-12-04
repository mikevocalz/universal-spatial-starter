import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { bagStore } from '../../storefront/bag';
import { checkoutStore } from '../../storefront/checkout';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { DELIVERY_SLOTS, SHIPPING_OPTIONS, cartFixture, whiteGloveCartFixture } from '../__fixtures__/commerce';
import { commerceStoryEnv } from '../__fixtures__/story-env';
import { CheckoutScreen } from './CheckoutScreen';

/** Web render tests for checkout: the bag store holds Medusa's cart, the checkout store the step. */
const meta = {
  title: 'App/Commerce/Checkout',
  component: CheckoutScreen,
  parameters: { layout: 'fullscreen' },
  beforeEach: () => commerceStoryEnv(),
} satisfies Meta<typeof CheckoutScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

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

export const EmptyBag: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 1, name: checkoutCopy.title })).toBeVisible();
    await expect(await canvas.findByRole('heading', { name: checkoutCopy.emptyHeading })).toBeVisible();
    await expect(canvas.getByText(checkoutCopy.emptyBody)).toBeVisible();
    await expect(canvas.getByRole('link', { name: checkoutCopy.emptyAction })).toHaveAttribute('href', '/shop');
  },
};

export const AddressStep: Story = {
  beforeEach: () => {
    const cart = cartFixture();
    bagStore.setState({ cart, cartId: cart.id, count: 3 });
  },
  play: async ({ canvas }) => {
    const address = canvas.getByRole('region', { name: checkoutCopy.contactHeading });
    for (const label of ADDRESS_LABELS) await expect(canvas.getByLabelText(label)).toBeVisible();
    await expect(address).toHaveTextContent(checkoutCopy.usOnly);
    await expect(canvas.getByRole('button', { name: checkoutCopy.continueToDelivery })).toBeVisible();

    const summary = canvas.getByRole('region', { name: checkoutCopy.summaryHeading });
    await expect(summary).toHaveTextContent('Arc Modular Sofa, Ivory bouclé × 1$3,495');
    await expect(summary).toHaveTextContent('Halo Floor Lamp, Brass × 2$1,250');
    await expect(summary).toHaveTextContent(`${checkoutCopy.delivery}${checkoutCopy.deliveryPending}`);
    await expect(summary).toHaveTextContent(`${checkoutCopy.total}$4,745`);
  },
};

export const DeliveryStepWithWhiteGlove: Story = {
  beforeEach: () => {
    const cart = whiteGloveCartFixture();
    bagStore.setState({ cart, cartId: cart.id, count: 3 });
    checkoutStore.setState({ step: 'delivery', options: SHIPPING_OPTIONS, slots: DELIVERY_SLOTS });
  },
  play: async ({ canvas }) => {
    const options = canvas.getByRole('radiogroup', { name: checkoutCopy.deliveryOptionsLabel });
    const [parcel, whiteGlove] = SHIPPING_OPTIONS;
    const parcelRow = canvas.getByRole('radio', { name: new RegExp(parcel!.name) });
    const whiteGloveRow = canvas.getByRole('radio', { name: new RegExp(whiteGlove!.name) });
    await expect(options).toContainElement(parcelRow);
    await expect(parcelRow).toHaveAttribute('aria-checked', 'false');
    await expect(parcelRow).toHaveTextContent(checkoutCopy.free);
    await expect(whiteGloveRow).toHaveAttribute('aria-checked', 'true');
    await expect(whiteGloveRow).toHaveTextContent('$250');
    await expect(whiteGloveRow).toHaveTextContent(whiteGlove!.type.description);

    await expect(canvas.getByText(checkoutCopy.whiteGloveSlotsHeading)).toBeVisible();
    await expect(canvas.getByText(checkoutCopy.whiteGloveSlotsBody(DELIVERY_SLOTS.available ? DELIVERY_SLOTS.zone.hold_minutes : 0))).toBeVisible();
    await expect(canvas.getByText(/Thursday, Dec 3/)).toBeVisible();
    for (const slot of DELIVERY_SLOTS.slots) {
      const row = canvas.getByRole('radio', { name: new RegExp(slot.window.label) });
      await expect(row).toHaveTextContent(checkoutCopy.slotRemaining(slot.remaining));
      await expect(row).toHaveAttribute('aria-checked', 'false');
    }
    // The address step is answered: a summary line and "Change", no form.
    await expect(canvas.queryByLabelText(checkoutCopy.email)).toBeNull();
    const contact = canvas.getByRole('region', { name: checkoutCopy.contactHeading });
    await expect(contact).toHaveTextContent('ada@example.com');
    await expect(contact).toHaveTextContent('Ada Lovelace, 12 Crosby Street, New York NY 10013');
    await expect(canvas.getByRole('button', { name: `${checkoutCopy.edit}: ${checkoutCopy.contactHeading}` })).toBeVisible();
  },
};
