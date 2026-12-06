import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { productCopy } from '../../storefront/copy/product';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { productDetail } from '../../storefront/product-detail';
import { ARC_PAYLOAD_DOC, productFixture } from '../__fixtures__/commerce';
import { commerceStoryEnv } from '../__fixtures__/story-env';
import { ProductScreen } from './ProductScreen';

/**
 * Web render tests for the product page. `initial` is what the web server
 * renders; the page also re-reads Medusa on mount, which fails offline, and
 * a failed refresh keeps what is on screen (storefront/use-product.ts).
 */
const meta = {
  title: 'App/Commerce/Product',
  component: ProductScreen,
  parameters: { layout: 'fullscreen' },
  args: { handle: 'arc-sofa', initial: { state: 'ready', value: productDetail(productFixture(), 'web') } },
  beforeEach: () => commerceStoryEnv(),
} satisfies Meta<typeof ProductScreen>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The one rendered copy of a price. The sticky buy bar repeats it but is
 * `lg:hidden`, so at the story's desktop width it is in the DOM, not drawn.
 */
const shownPrice = (canvas: { getAllByText: (text: string) => HTMLElement[] }, text: string) => {
  const shown = canvas.getAllByText(text).filter((el) => el.checkVisibility());
  expect(shown).toHaveLength(1);
  return shown[0];
};

/** The refresh from Medusa has been tried (and failed offline), so the page shows `initial` for good. */
const refreshed = () => waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());

export const PayloadContent: Story = {
  play: async ({ canvas }) => {
    await refreshed();
    await expect(canvas.getByRole('heading', { level: 1, name: ARC_PAYLOAD_DOC.title })).toBeVisible();
    await expect(canvas.getByText(ARC_PAYLOAD_DOC.collection)).toBeVisible();
    await expect(canvas.getByText(ARC_PAYLOAD_DOC.designNote)).toBeVisible();

    // Payload names the option and its values; Medusa stores opt_material / ivory-boucle.
    await expect(await canvas.findByRole('combobox', { name: 'Upholstery, Sage wool' })).toHaveAttribute('aria-expanded', 'false');
    // Ivory is sold out, so the page opens on sage wool: Medusa's $3,295, four in stock.
    await expect(shownPrice(canvas, '$3,295')).toBeVisible();
    await expect(canvas.getByText(productCopy.inStock(4))).toBeVisible();
    await expect(canvas.getByRole('button', { name: productCopy.addToBag })).not.toHaveAttribute('aria-disabled', 'true');
    // WishlistToggle is a lazy chunk; under a full parallel run it can take longer than findBy's 1s default.
    await expect(await canvas.findByRole('link', { name: wishlistCopy.signInToSave }, { timeout: 5000 })).toHaveAttribute('href', '/account/sign-in');
  },
};

export const SoldOutMaterial: Story = {
  play: async ({ canvas, userEvent }) => {
    await refreshed();
    await userEvent.click(await canvas.findByRole('combobox', { name: 'Upholstery, Sage wool' }));
    await userEvent.click(await canvas.findByRole('option', { name: 'Ivory bouclé' }));

    await expect(canvas.getByRole('combobox', { name: 'Upholstery, Ivory bouclé' })).toHaveAttribute('aria-expanded', 'false');
    await expect(canvas.getByText(productCopy.soldOut)).toBeVisible();
    await expect(shownPrice(canvas, '$3,495')).toBeVisible();
    await expect(canvas.getByRole('button', { name: productCopy.addToBag })).toHaveAttribute('aria-disabled', 'true');
  },
};

export const MedusaFallback: Story = {
  args: { initial: { state: 'ready', value: productDetail(productFixture(null), 'web') } },
  play: async ({ canvas }) => {
    await refreshed();
    await expect(canvas.getByRole('heading', { level: 1, name: 'Arc Modular Sofa (Medusa)' })).toBeVisible();
    await expect(canvas.getByText('Medusa description')).toBeVisible();
    await expect(await canvas.findByRole('combobox', { name: 'Material, Sage wool' })).toHaveAttribute('aria-expanded', 'false');
    await expect(shownPrice(canvas, '$3,295')).toBeVisible();
  },
};
