import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, mocked, waitFor, within } from 'storybook/test';
import { bagStore } from '../../storefront/bag';
import { bagCopy } from '../../storefront/copy/bag';
import { BAG_LINES, cartFixture } from '../__fixtures__/commerce';
import { commerceStoryEnv } from '../__fixtures__/story-env';
import { BagScreen } from './BagScreen';

/**
 * Web render tests for the bag (storybook vitest, headless Chromium). Each
 * story sets the bag store, renders offline, and checks what the shopper
 * reads: copy from storefront/copy/bag.ts, amounts formatted from Medusa's.
 */
const meta = {
  title: 'App/Commerce/Bag',
  component: BagScreen,
  parameters: { layout: 'fullscreen' },
  beforeEach: () => commerceStoryEnv(),
} satisfies Meta<typeof BagScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 1, name: bagCopy.heading })).toBeVisible();
    await expect(await canvas.findByRole('heading', { name: bagCopy.emptyHeading })).toBeVisible();
    await expect(canvas.getByText(bagCopy.emptyBody)).toBeVisible();
    await expect(canvas.getByRole('link', { name: bagCopy.rootEmptyAction })).toHaveAttribute('href', '/shop');
    await expect(canvas.queryByRole('link', { name: bagCopy.checkout })).toBeNull();
  },
};

export const WithLines: Story = {
  beforeEach: () => {
    const cart = cartFixture();
    bagStore.setState({ cart, cartId: cart.id, count: 3, status: 'ready' });
  },
  play: async ({ canvas }) => {
    // The first list is the bag's lines; the summary's sample card is a second list.
    const lines = within(canvas.getAllByRole('list')[0]!).getAllByRole('listitem');
    await expect(lines).toHaveLength(BAG_LINES.length);
    for (const [i, line] of BAG_LINES.entries()) {
      await expect(lines[i]).toHaveTextContent(line.title);
      await expect(lines[i]).toHaveTextContent(line.variant);
      await expect(canvas.getByRole('button', { name: bagCopy.removeLine(line.title) })).toBeVisible();
    }
    await expect(lines[0]).toHaveTextContent('$3,495');
    await expect(lines[1]).toHaveTextContent('$1,250');

    const summary = canvas.getByRole('region', { name: bagCopy.summaryHeading });
    await expect(summary).toHaveTextContent(`${bagCopy.subtotal}$4,745`);
    await expect(summary).toHaveTextContent(`${bagCopy.subtotalAfterDiscount}$4,745`);
    await expect(summary).toHaveTextContent(bagCopy.deliveryValue);
    await expect(summary).toHaveTextContent(bagCopy.taxValue);
    await expect(canvas.getByRole('link', { name: bagCopy.checkout })).toHaveAttribute('href', '/checkout');
  },
};

export const LoadFailed: Story = {
  beforeEach: () => {
    bagStore.setState({ cart: null, cartId: 'cart_01', status: 'error' });
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole('heading', { name: bagCopy.loadFailedHeading })).toBeVisible();
    await expect(canvas.getByText(bagCopy.loadFailedBody)).toBeVisible();

    await userEvent.click(canvas.getByRole('button', { name: bagCopy.retry }));
    // The retry reads the stored cart from Medusa; offline, the failure stays.
    await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
    await expect(String(mocked(globalThis.fetch).mock.calls[0]?.[0])).toContain('/store/carts/cart_01');
    await expect(await canvas.findByRole('button', { name: bagCopy.retry })).toBeVisible();
  },
};
