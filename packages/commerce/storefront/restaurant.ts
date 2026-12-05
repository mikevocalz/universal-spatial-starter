import { CommerceError } from './errors.ts';

export const RESTAURANT_MODES = {
  dine_in: 'Dine in',
  takeout: 'Takeout',
  pickup: 'Pickup',
  curbside: 'Curbside',
  delivery: 'Delivery',
} as const;
type Mode = keyof typeof RESTAURANT_MODES;

export type RestaurantLocation = {
  id: string;
  name: string;
  fulfillment_modes: Mode[];
  accepting_orders: boolean;
};
export type MenuItem = {
  product_id: string;
  prep_minutes: number;
  sold_out_variant_ids: string[];
  modifier_groups: {
    id: string;
    name: string;
    min_select: number;
    max_select: number;
    modifiers: { id: string; name: string; price_minor: number; available: boolean }[];
  }[];
};
export type RestaurantMenu = { location: RestaurantLocation; currency_code: string; items: MenuItem[] };
export type RestaurantContext = { location_id: string; fulfillment_mode: Mode; handoff_detail?: string; scheduled_for?: string };
export type GroceryConsent = {
  line_id: string;
  original_variant_id: string;
  substitute_variant_id: string | null;
  location_id: string;
  currency_code: string;
  quantity: number;
  max_unit_minor: number;
  version: number;
};
export type GroceryConsentChange = {
  line_id: string;
  expected_version: number;
  request_id: string;
} & ({ allow_substitution: true; substitute_variant_id: string } | { allow_substitution: false });
export type MenuChoice = { variant_id: string; quantity: number; modifiers: string[]; note?: string };

/**
 * A modifier price from the menu (integer minor units) in Medusa's major
 * units, over the currency's own exponent: 350 is 3.50 USD but 350 JPY, which
 * has no minor unit. An unknown code falls back to two digits.
 */
export function minorToAmount(minor: number, currencyCode: string): number {
  let digits = 2;
  try {
    digits = new Intl.NumberFormat('en', { style: 'currency', currency: currencyCode.toUpperCase() }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    // Not an ISO 4217 code Intl knows; Medusa would not have priced in it.
  }
  return minor / 10 ** digits;
}

export function readRestaurantContext(metadata: unknown): RestaurantContext | null {
  if (!metadata || typeof metadata !== 'object' || !('restaurant' in metadata)) return null;
  const value = metadata.restaurant;
  if (!value || typeof value !== 'object' || !('location_id' in value) || typeof value.location_id !== 'string'
    || !('fulfillment_mode' in value) || typeof value.fulfillment_mode !== 'string' || !Object.hasOwn(RESTAURANT_MODES, value.fulfillment_mode)) return null;
  const detail = 'handoff_detail' in value && typeof value.handoff_detail === 'string' ? value.handoff_detail : undefined;
  const scheduled = 'scheduled_for' in value ? pickupDate(value.scheduled_for) : null;
  return {
    location_id: value.location_id, fulfillment_mode: value.fulfillment_mode as Mode,
    ...(detail ? { handoff_detail: detail } : {}), ...(scheduled ? { scheduled_for: scheduled.toISOString() } : {}),
  };
}

export const isScheduledPickupMode = (mode: string) => mode === 'pickup' || mode === 'takeout' || mode === 'curbside';
export const pickupDelays = [30, 60, 120] as const;
export const pickupDate = (value: unknown) => {
  if (typeof value !== 'string') return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) && date.toISOString() === value ? date : null;
};

export function pickupTimeLabel(value: string) {
  const date = pickupDate(value);
  return date ? new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' }).format(date) : null;
}

export function restaurantContext(location: RestaurantLocation | undefined, mode: string, detail: string, scheduledFor?: string): RestaurantContext | null {
  if (!location?.accepting_orders || !Object.hasOwn(RESTAURANT_MODES, mode) || !location.fulfillment_modes.includes(mode as Mode)) return null;
  const handoff = detail.replace(/[\u0000-\u001f\u007f]+/g, ' ').trim();
  if ((mode === 'dine_in' || mode === 'curbside') && (!handoff || handoff.length > 140)) return null;
  const scheduled = scheduledFor ? pickupDate(scheduledFor) : null;
  if (scheduledFor && (!scheduled || !isScheduledPickupMode(mode))) return null;
  return {
    location_id: location.id, fulfillment_mode: mode as Mode,
    ...(scheduled ? { scheduled_for: scheduled.toISOString() } : {}),
    ...((mode === 'dine_in' || mode === 'curbside') ? { handoff_detail: handoff } : {}),
  };
}

/** Only serialize a live, priced variant and the selections needed by Medusa. */
export function menuChoice(item: MenuItem, pricedVariantIds: readonly string[], variant: string, quantity: number, selections: readonly string[]): MenuChoice | null {
  if (!pricedVariantIds.includes(variant) || item.sold_out_variant_ids.includes(variant) || !Number.isInteger(quantity) || quantity < 1 || quantity > 8) return null;
  const selected = new Set(selections);
  if (selected.size !== selections.length) return null;
  const allowed = new Set<string>();
  for (const group of item.modifier_groups) {
    const choices = group.modifiers.filter((option) => option.available && selected.has(option.id));
    if (choices.length < group.min_select || choices.length > group.max_select) return null;
    choices.forEach((option) => allowed.add(option.id));
  }
  return allowed.size === selected.size ? { variant_id: variant, quantity, modifiers: Array.from(allowed) } : null;
}

export function toggleModifier(item: MenuItem, choices: readonly string[], id: string): string[] {
  const group = item.modifier_groups.find((entry) => entry.modifiers.some((modifier) => modifier.id === id && modifier.available));
  if (!group) return [...choices];
  if (choices.includes(id)) return choices.filter((choice) => choice !== id);
  const inGroup = (choice: string) => group.modifiers.some((option) => option.id === choice);
  if (group.max_select === 1) return [...choices.filter((choice) => !inGroup(choice)), id];
  if (choices.filter(inGroup).length >= group.max_select) return [...choices];
  return [...choices, id];
}

type MenuCart = { id: string; metadata?: unknown; items?: readonly { metadata?: unknown }[] | null };
type CartWriter<T extends MenuCart> = {
  retrieve(id: string): Promise<T>;
  setRestaurant(id: string, context: RestaurantContext): Promise<void>;
  addMenuItem(id: string, choice: MenuChoice): Promise<T>;
};

/** Do not move or discard another location's bag, or mix ordinary catalog lines with a restaurant order. */
export async function addToRestaurantCart<T extends MenuCart>(api: CartWriter<T>, cartId: string, context: RestaurantContext, item: MenuChoice): Promise<T> {
  const cart = await api.retrieve(cartId);
  const previous = readRestaurantContext(cart.metadata);
  if (cart.items?.length && (!previous || previous.location_id !== context.location_id
    || cart.items.some(({ metadata }) => !menuLineDetails(metadata)))) {
    throw new CommerceError('refused', 'Your bag already has items from another menu. Open your bag to check out or remove them first.');
  }
  if (!previous || previous.location_id !== context.location_id || previous.fulfillment_mode !== context.fulfillment_mode
    || previous.handoff_detail !== context.handoff_detail || previous.scheduled_for !== context.scheduled_for) await api.setRestaurant(cartId, context);
  return api.addMenuItem(cartId, item);
}

/** Only customer-facing names and the note; never trust metadata as a price source. */
export function menuLineDetails(metadata: unknown): { names: string[]; note: string } | null {
  if (!metadata || typeof metadata !== 'object' || !('restaurant' in metadata)) return null;
  const line = metadata.restaurant;
  if (!line || typeof line !== 'object' || !('v' in line) || line.v !== 1
    || !('modifiers' in line) || !Array.isArray(line.modifiers)) return null;
  return {
    names: line.modifiers.flatMap((value: unknown) => value && typeof value === 'object' && 'name' in value && typeof value.name === 'string' ? [value.name] : []),
    note: 'note' in line && typeof line.note === 'string' ? line.note : '',
  };
}
