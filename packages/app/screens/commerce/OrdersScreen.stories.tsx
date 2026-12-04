import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { ordersCopy } from '../../storefront/copy/orders';
import { SIGNED_IN, commerceStoryEnv } from '../__fixtures__/story-env';
import { OrdersScreen } from './OrdersScreen';

/** Web render tests for My orders, Track delivery and Returns: one screen over the customer's Medusa orders. */
const meta = {
  title: 'App/Commerce/Orders',
  component: OrdersScreen,
  parameters: { layout: 'fullscreen' },
  args: { mode: 'orders' },
  beforeEach: () => commerceStoryEnv(),
} satisfies Meta<typeof OrdersScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

const signedOut = (title: string): Story['play'] =>
  async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 1, name: title })).toBeVisible();
    // The state block's artwork and copy load on demand on web.
    await expect(await canvas.findByRole('heading', { name: ordersCopy.signedOutHeading })).toBeVisible();
    await expect(canvas.getByText(ordersCopy.signedOutBody)).toBeVisible();
    await expect(canvas.getByRole('link', { name: ordersCopy.signIn })).toHaveAttribute('href', '/account/sign-in');
    // Signed out, the screen never asks Medusa for orders.
    await expect(globalThis.fetch).not.toHaveBeenCalled();
  };

export const SignedOut: Story = { play: signedOut(ordersCopy.ordersTitle) };
export const TrackSignedOut: Story = { args: { mode: 'track' }, play: signedOut(ordersCopy.trackTitle) };
export const ReturnsSignedOut: Story = { args: { mode: 'returns' }, play: signedOut(ordersCopy.returnsTitle) };

export const SignedInOffline: Story = {
  beforeEach: () => commerceStoryEnv(SIGNED_IN),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: ordersCopy.loadFailedHeading })).toBeVisible();
    await expect(canvas.getByText(ordersCopy.loadFailedBody)).toBeVisible();
    await expect(canvas.getByRole('button', { name: ordersCopy.retry })).toBeVisible();
  },
};
