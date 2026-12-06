/// <reference types="jest" />
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { selectionStore } from '@acme/commerce/storefront/selection-store';
import { bagStore } from '../../storefront/bag';
import { productCopy } from '../../storefront/copy/product';
import { wishlistCopy } from '../../storefront/copy/wishlist';
import { productDetail } from '../../storefront/product-detail';
import { ARC_PAYLOAD_DOC, productFixture } from '../__fixtures__/commerce';
import { ProductScreen } from '../roots/ProductScreen';
import { SpatialContextWorkspace } from '../shell/SpatialContextWorkspace';
import { renderScreen } from './render';

jest.mock('../../account/auth-client', () => jest.requireActual('./session').authClientMock);
jest.mock('../../../ui/ResponsiveDialog', () => ({
  ResponsiveDialog: ({ open, children }: { open: boolean; children: React.ReactNode }) => open ? children : null,
}));

const ready = (payload: Record<string, unknown> | null = { ...ARC_PAYLOAD_DOC }) =>
  ({ state: 'ready', value: productDetail(productFixture(payload), 'app') }) as const;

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
    selectionStore.setState({ byHandle: {} });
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
    // Ivory is sold out, so the page opens on sage wool: $3,295, four in stock.
    expect(screen.getByRole('combobox', { name: 'Upholstery, Sage wool' })).toBeOnTheScreen();
    expect(screen.getByText('$3,295')).toBeOnTheScreen();
    expect(screen.getByText(productCopy.inStock(4))).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: productCopy.addToBag })).toBeEnabled();
    expect(screen.getByText(wishlistCopy.signInToSave)).toBeOnTheScreen();
  });

  it('says the chosen material is sold out and holds the add button', async () => {
    await renderScreen(<ProductScreen handle="arc-sofa" initial={ready()} />);
    await settled();

    expect(screen.queryByRole('option')).not.toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('combobox', { name: 'Upholstery, Sage wool' }));
    await fireEvent.press(await screen.findByRole('option', { name: 'Ivory bouclé' }));

    expect(screen.getByRole('combobox', { name: 'Upholstery, Ivory bouclé' })).toBeOnTheScreen();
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
    expect(screen.getByRole('combobox', { name: 'Material, Sage wool' })).toBeOnTheScreen();
    expect(screen.getByText('$3,295')).toBeOnTheScreen();
  });

  it('opens the spatial configuration panel and preserves the real variant when closed or resized', async () => {
    await renderScreen(
      <SpatialContextWorkspace enabled mainWindow={{ widthDp: 1280, heightDp: 800 }} routeKey="/products/arc-sofa">
        <ProductScreen handle="arc-sofa" initial={ready()} />
      </SpatialContextWorkspace>,
    );
    await settled();
    const measure = async (width: number) => {
      await fireEvent(screen.getByTestId('spatial-context-workspace'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width, height: 700 } } });
    };
    await measure(1120);
    expect(screen.queryByTestId('spatial-context-panel')).not.toBeOnTheScreen();
    expect(screen.getByTestId('spatial-main-surface')).toHaveStyle({ width: 1120, height: 700 });
    await fireEvent.press(screen.getByRole('button', { name: productCopy.openConfigurationPanel }));
    expect(screen.getByTestId('spatial-context-panel')).toBeOnTheScreen();
    expect(screen.getByTestId('spatial-main-surface')).toHaveStyle({ width: 788, height: 492.5 });
    expect(screen.getAllByRole('button', { name: productCopy.addToBag })).toHaveLength(1);
    await fireEvent.press(screen.getByRole('combobox', { name: 'Upholstery, Sage wool' }));
    await fireEvent.press(await screen.findByRole('option', { name: 'Ivory bouclé' }));
    expect(screen.getByText('$3,495')).toBeOnTheScreen();
    await fireEvent.press(screen.getByLabelText(productCopy.closeConfigurationPanel));
    expect(screen.queryByTestId('spatial-context-panel')).not.toBeOnTheScreen();
    expect(screen.getByTestId('spatial-main-surface')).toHaveStyle({ width: 1120, height: 700 });
    expect(screen.getByRole('combobox', { name: 'Upholstery, Ivory bouclé' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: productCopy.addToBag })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: productCopy.openConfigurationPanel }));
    await measure(700);
    expect(screen.queryByTestId('spatial-context-panel')).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: productCopy.openConfigurationPanel })).not.toBeOnTheScreen();
    expect(screen.getByRole('combobox', { name: 'Upholstery, Ivory bouclé' })).toBeOnTheScreen();
    await measure(1120);
    expect(screen.queryByTestId('spatial-context-panel')).not.toBeOnTheScreen();
  });

  // ProductScreen's mount effect once returned the store's persist promise as its cleanup, which threw here.
  it('unmounts without throwing when the bag store persists to SecureStore', async () => {
    bagStore.setState({ clearError });
    await renderScreen(<ProductScreen handle="arc-sofa" initial={ready()} />);
    await settled();
    await screen.unmount();
  });
});
