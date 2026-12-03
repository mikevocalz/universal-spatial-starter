import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { checkoutStore } from '../../storefront/checkout';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { orderFixture } from '../__fixtures__/commerce';
import { commerceStoryEnv } from '../__fixtures__/story-env';
import { ConfirmationScreen } from './ConfirmationScreen';

/** Web render tests for the order confirmation, from the order the checkout store holds. */
const meta = {
  title: 'App/Commerce/Confirmation',
  component: ConfirmationScreen,
  parameters: { layout: 'fullscreen' },
  beforeEach: () => commerceStoryEnv(),
} satisfies Meta<typeof ConfirmationScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const OrderPlaced: Story = {
  beforeEach: () => {
    const order = orderFixture();
    checkoutStore.setState({ step: 'done', order, orderId: order.id });
  },
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: 'Thank you. Order 7 is placed.' })).toBeVisible();
    await expect(canvas.getByText(checkoutCopy.confirmedBody('ada@example.com'))).toBeVisible();
    await expect(canvas.getByText(checkoutCopy.confirmedFor('Ivory bouclé', 'Arc Modular Sofa'))).toBeVisible();
    await expect(canvas.getByRole('heading', { name: checkoutCopy.confirmedNextHeading })).toBeVisible();
    const confirmed = canvas.getByRole('region', { name: checkoutCopy.confirmedItems });
    await expect(confirmed).toHaveTextContent('Arc Modular Sofa, Ivory bouclé × 1$3,495');
    await expect(confirmed).toHaveTextContent(`${checkoutCopy.delivery}$250`);
    await expect(confirmed).toHaveTextContent(`${checkoutCopy.total}$3,745`);
    await expect(canvas.getByRole('link', { name: checkoutCopy.confirmedOrders })).toHaveAttribute('href', '/orders');
    // The order is on the device already: nothing is read from Medusa.
    await expect(globalThis.fetch).not.toHaveBeenCalled();
  },
};

export const NoRecentOrder: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: checkoutCopy.confirmMissingHeading })).toBeVisible();
    await expect(canvas.getByText(checkoutCopy.confirmMissingBody)).toBeVisible();
  },
};
