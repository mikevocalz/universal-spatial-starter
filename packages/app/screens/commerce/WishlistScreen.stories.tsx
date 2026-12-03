import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { SIGNED_IN, commerceStoryEnv } from '../__fixtures__/story-env';
import { WishlistScreen } from './WishlistScreen';

/** Web render tests for the wishlist: ids from Payload, products from Medusa. */
const meta = {
  title: 'App/Commerce/Wishlist',
  component: WishlistScreen,
  parameters: { layout: 'fullscreen' },
  beforeEach: () => commerceStoryEnv(),
} satisfies Meta<typeof WishlistScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

export const SignedOut: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('heading', { level: 1, name: wishlistCopy.webTitle })).toBeVisible();
    // The session read settles after the first render, which shows the skeleton.
    await expect(await canvas.findByRole('heading', { name: wishlistCopy.signedOutHeading })).toBeVisible();
    await expect(canvas.getByText(wishlistCopy.signedOutBody)).toBeVisible();
    await expect(canvas.getByRole('link', { name: wishlistCopy.signIn })).toHaveAttribute('href', '/account/sign-in');
    await expect(globalThis.fetch).not.toHaveBeenCalled();
  },
};

export const SignedInOffline: Story = {
  beforeEach: () => commerceStoryEnv(SIGNED_IN),
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole('heading', { name: wishlistCopy.loadFailedHeading })).toBeVisible();
    await expect(canvas.getByRole('button', { name: wishlistCopy.retry })).toBeVisible();
  },
};
