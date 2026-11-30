/// <reference types="jest" />
import { screen, userEvent, waitFor } from '@testing-library/react-native';
import { bagStore } from '../../storefront/bag';
import { productCopy } from '../../storefront/copy/product';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { productDetail } from '../../storefront/product-detail';
import { ARC_PAYLOAD_DOC, productFixture } from '../__fixtures__/commerce';
import { ProductScreen } from '../roots/ProductScreen';
import { renderScreen } from './render';

jest.mock('../../account/auth-client', () => jest.requireActual('./session').authClientMock);

const ready = (payload: Record<string, unknown> | null = { ...ARC_PAYLOAD_DOC }) =>
  ({ state: 'ready', value: productDetail(productFixture(payload), 'web') }) as const;

/** useProduct re-reads from Medusa on mount; offline, that read fails and the page keeps `initial`. */
async function settled() {
  await waitFor(() => expect(globalThis.fetch).toHaveBeenCalled());
}

// ProductScreen.tsx:99 is `useEffect(() => bagStore.getState().clearError(), [])`.
// clearError goes through zustand's persist `set`, which returns the storage
// write; on native that is SecureStore.setItemAsync's Promise, so React takes
// the Promise for the effect's cleanup and unmounting the page throws
// "destroy is not a function". The last test below pins that bug down; the
// others wrap clearError so their own unmount is clean.
const clearError = bagStore.getState().clearError;
const clearErrorReturningNothing = () => {
  clearError();
};

describe('ProductScreen (native)', () => {
  beforeEach(() => {
    bagStore.setState({ clearError: clearErrorReturningNothing });
  });

  it("reads the title and option labels from Payload, and the default variant's price and stock from Medusa", async () => {
    await renderScreen(<ProductScreen handle="arc-sofa" initial={ready()} />);
    await settled();

    expect(screen.getByRole('header', { name: ARC_PAYLOAD_DOC.title })).toBeOnTheScreen();
    expect(screen.getByText(ARC_PAYLOAD_DOC.collection)).toBeOnTheScreen();
    expect(screen.getByText(ARC_PAYLOAD_DOC.designNote)).toBeOnTheScreen();
    // Payload names the option and its values; Medusa stores `opt_material` / `ivory-boucle`.
    expect(screen.getByText('Upholstery')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'Ivory bouclé' })).not.toBeChecked();
    // Ivory is sold out, so the page opens on sage wool: $3,295, four in stock.
    expect(screen.getByRole('radio', { name: 'Sage wool' })).toBeChecked();
    expect(screen.getByText('$3,295')).toBeOnTheScreen();
    expect(screen.getByText(productCopy.inStock(4))).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: productCopy.addToBag })).toBeEnabled();
    expect(screen.getByText(wishlistCopy.signInToSave)).toBeOnTheScreen();
  });

  it('says the chosen material is sold out and holds the add button', async () => {
    await renderScreen(<ProductScreen handle="arc-sofa" initial={ready()} />);
    await settled();

    const user = userEvent.setup();
    await user.press(screen.getByRole('radio', { name: 'Ivory bouclé' }));

    expect(screen.getByRole('radio', { name: 'Ivory bouclé' })).toBeChecked();
    expect(screen.getByText(productCopy.soldOut)).toBeOnTheScreen();
    expect(screen.getByText('$3,495')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: productCopy.addToBag })).toBeDisabled();
  });

  it("falls back to Medusa's title and option values when Payload has no published document", async () => {
    await renderScreen(<ProductScreen handle="arc-sofa" initial={ready(null)} />);
    await settled();

    expect(screen.getByRole('header', { name: 'Arc Modular Sofa (Medusa)' })).toBeOnTheScreen();
    expect(screen.getByText('Medusa description')).toBeOnTheScreen();
    expect(screen.getByText('Material')).toBeOnTheScreen();
    expect(screen.getByRole('radio', { name: 'sage-wool' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'ivory-boucle' })).toBeOnTheScreen();
    expect(screen.getByText('$3,295')).toBeOnTheScreen();
  });

  // Fails today (see the note above): passes once ProductScreen's effect stops returning clearError's result.
  it('unmounts without throwing when the bag store persists to SecureStore', async () => {
    bagStore.setState({ clearError });
    await renderScreen(<ProductScreen handle="arc-sofa" initial={ready()} />);
    await settled();
    await screen.unmount();
  });
});
