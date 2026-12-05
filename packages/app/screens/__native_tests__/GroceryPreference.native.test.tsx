/// <reference types="jest" />
import { fireEvent, screen, userEvent } from '@testing-library/react-native';
import { BusinessModulesProvider } from '../../business/modules-context';
import { bagStore, commerceClient, hydrateBag } from '../../storefront/bag';
import type { CommerceClient } from '@acme/commerce/storefront/client';
import { cartFixture } from '../__fixtures__/commerce';
import { groceryRequestId } from '../commerce/grocery-request-id';
import GroceryPreference from '../commerce/GroceryPreference';
import { BagScreen } from '../roots/BagScreen';
import { renderScreen } from './render';

jest.mock('../../storefront/bag', () => ({
  ...jest.requireActual('../../storefront/bag'),
  commerceClient: jest.fn(),
}));
jest.mock('../commerce/grocery-request-id', () => ({ groceryRequestId: jest.fn() }));
// Simulate the host's choice without relying on a real iOS picker sheet.
// The application component, permission gating, buttons and callbacks are real.
jest.mock('@acme/ui/FixedSemanticSelect', () => {
  const { Button } = jest.requireActual<typeof import('@acme/ui')>('@acme/ui');
  return {
    FixedSemanticSelect: ({ options, onValueChange }: {
      options: { value: string; label: string }[];
      onValueChange: (value: string) => void;
    }) => options.map(({ value, label }) => (
      <Button key={value} title={label} onPress={() => onValueChange(value)} />
    )),
  };
});

const props = { cartId: 'cart_grocery', lineId: 'cali_apples', productId: 'prod_grocery', variantId: 'variant_original',
  locationId: 'location_grocery', title: 'Apples', handle: 'apples', currency: 'usd', quantity: 2, unitPrice: 5 };
const consent = { line_id: props.lineId, original_variant_id: props.variantId, substitute_variant_id: 'variant_alternative',
  location_id: props.locationId, currency_code: 'usd', quantity: 2, max_unit_minor: 500, version: 1 };
const preference = jest.fn();
const save = jest.fn();
const products = jest.fn();

beforeAll(async () => { await hydrateBag(); });
beforeEach(() => {
  jest.mocked(groceryRequestId).mockReset().mockReturnValueOnce('preference-request-12345').mockReturnValue('preference-revoke-12345');
  const fixture = cartFixture();
  const item = fixture.items?.[0]!;
  bagStore.setState({ cart: { ...fixture, id: props.cartId, metadata: { restaurant: { location_id: props.locationId, fulfillment_mode: 'pickup' } },
    items: [{ ...item, id: props.lineId, variant_id: props.variantId, product_id: props.productId, product_handle: props.handle,
      product_title: props.title, unit_price: 5, metadata: { restaurant: { v: 1, modifiers: [] } } }] },
  cartId: props.cartId, count: 1, status: 'ready', busy: false, error: null });
  preference.mockReset().mockResolvedValue(null);
  save.mockReset();
  products.mockReset().mockResolvedValue({ id: props.productId, variants: [
    { id: props.variantId, title: 'Original', sku: 'original', calculated_price: { calculated_amount: 5 } },
    { id: 'variant_alternative', title: 'Other pack', sku: 'other-pack', calculated_price: { calculated_amount: 4.25 } },
    { id: 'variant_costlier', title: 'Costlier pack', sku: 'costlier', calculated_price: { calculated_amount: 6 } },
  ] });
  jest.mocked(commerceClient).mockReset().mockResolvedValue({
    products: { byHandle: products },
    cart: { groceryConsent: preference, setGroceryConsent: save },
  } as unknown as CommerceClient);
});

describe('Grocery substitution preference', () => {
  it.each(['restaurant', 'disabled'] as const)('never exposes or requests preferences when %s', async (state) => {
    await renderScreen(<BusinessModulesProvider modules={state === 'restaurant' ? ['kitchen'] : []} industry={state === 'restaurant' ? 'restaurant' : 'grocery'}>
      <BagScreen />
    </BusinessModulesProvider>);
    expect(screen.queryByText('Substitution preference')).not.toBeOnTheScreen();
    expect(preference).not.toHaveBeenCalled();
    expect(save).not.toHaveBeenCalled();
  });

  it('mounts the real bag entry only in groceries and loads only when opened', async () => {
    await renderScreen(<BusinessModulesProvider modules={['kitchen']} industry="grocery"><BagScreen /></BusinessModulesProvider>);
    const user = userEvent.setup();
    const trigger = await screen.findByRole('button', { name: 'Substitution preference for Apples' });
    expect(preference).not.toHaveBeenCalled();
    await user.press(trigger);
    expect(await screen.findByText(/Saving a preference does not change this bag/)).toBeOnTheScreen();
    expect(preference).toHaveBeenCalledWith(props.cartId, props.lineId);
  });

  it('filters costlier variants, explicitly saves the chosen SKU, and revokes using the server revision', async () => {
    save.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(consent)
      .mockResolvedValueOnce({ ...consent, version: 2, substitute_variant_id: null });
    await renderScreen(<GroceryPreference {...props} />);
    const user = userEvent.setup();
    await user.press(screen.getByRole('button', { name: 'Substitution preference for Apples' }));
    const other = await screen.findByRole('button', { name: 'Other pack · $4.25' });
    expect(screen.queryByText(/Costlier pack/)).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Allow this substitute' })).toBeDisabled();
    await user.press(other);
    await user.press(screen.getByRole('button', { name: 'Allow this substitute' }));
    expect(await screen.findByText(/Couldn’t confirm the preference/)).toBeOnTheScreen();
    await user.press(screen.getByRole('button', { name: 'Allow this substitute' }));
    expect(await screen.findByText('Saved alternative: Other pack')).toBeOnTheScreen();
    const expected = { line_id: props.lineId, allow_substitution: true, substitute_variant_id: 'variant_alternative',
      expected_version: 0, request_id: 'preference-request-12345' };
    expect(save.mock.calls.slice(0, 2)).toEqual([[props.cartId, expected], [props.cartId, expected]]);
    await user.press(screen.getByRole('button', { name: 'Remove preference' }));
    expect(await screen.findByText('Substitution preference removed.')).toBeOnTheScreen();
    expect(save.mock.calls[2]?.[1]).toEqual(expect.objectContaining({ line_id: props.lineId, allow_substitution: false, expected_version: 1, request_id: 'preference-revoke-12345' }));
    expect(save.mock.calls[2]?.[1]).not.toHaveProperty('substitute_variant_id');
  });

  it('lets the shopper revoke a stale preference but cannot reapprove it for a changed quantity', async () => {
    preference.mockResolvedValue(consent);
    await renderScreen(<GroceryPreference {...props} quantity={3} />);
    fireEvent.press(screen.getByRole('button', { name: 'Substitution preference for Apples' }));
    expect(await screen.findByText(/This line changed/)).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Allow this substitute' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Remove preference' })).not.toBeDisabled();
  });
});
