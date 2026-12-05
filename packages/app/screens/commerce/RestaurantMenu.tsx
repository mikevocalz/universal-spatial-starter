'use client';

import { useEffect, useState } from 'react';
import { Button, Card, Checkbox, ErrorMessage, TextField } from '@acme/ui';
import { FixedSemanticSelect } from '@acme/ui/FixedSemanticSelect';
import { H1, H2, H3, P, Section, Text, View } from '@acme/ui/tw';
import {
  isScheduledPickupMode, menuChoice, minorToAmount, pickupDelays, pickupTimeLabel, readRestaurantContext, restaurantContext, RESTAURANT_MODES, toggleModifier,
  type MenuItem, type RestaurantContext, type RestaurantLocation, type RestaurantMenu as Menu,
} from '@acme/commerce/storefront/restaurant';
import type { StoreProductWithContent } from '@acme/commerce/storefront/types';
import { entryPath } from '../../navigation/registry';
import { bagStore, commerceClient, useBag } from '../../storefront/bag';
import { QuantityStepper } from '../../storefront/QuantityStepper';
import { amountText } from './parts';
import { ActionLink } from './surface';
import { CatalogSection } from './CatalogSection';

type LoadedMenu = { menu: Menu; products: StoreProductWithContent[] };
type Load<T> = { status: 'loading' | 'error' | 'disabled' } | { status: 'ready'; data: T };

export default function RestaurantMenu() {
  const [locations, setLocations] = useState<Load<RestaurantLocation[]>>({ status: 'loading' });
  const [requested, setRequested] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  const cart = useBag((s) => s.cart);
  const saved = readRestaurantContext(cart?.metadata);

  useEffect(() => {
    let active = true;
    void commerceClient().then((api) => api.restaurant.locations()).then(
      (data) => { if (active) setLocations({ status: 'ready', data }); },
      (error: unknown) => {
        if (active) setLocations({ status: error instanceof Error && 'kind' in error && error.kind === 'not-found' ? 'disabled' : 'error' });
      },
    );
    return () => { active = false; };
  }, [reload]);

  if (locations.status === 'disabled') return <CatalogSection />;
  const choices = locations.status === 'ready' ? locations.data : [];
  const location = choices.find(({ id }) => id === (requested ?? saved?.location_id))
    ?? choices.find(({ accepting_orders }) => accepting_orders) ?? choices[0];
  return (
    <Section aria-labelledby="restaurant-menu" className="w-full max-w-content-wide gap-6 self-center px-4 pb-16 pt-8 md:px-10">
      <H1 id="restaurant-menu" className="my-0 font-display text-4xl font-bold text-text md:text-5xl">Menu</H1>
      {locations.status === 'loading' ? <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">Loading locations…</P> : null}
      {locations.status === 'error' ? (
        <View className="gap-3">
          <ErrorMessage message="Locations couldn’t be loaded." />
          <Button title="Try again" variant="outline" onPress={() => { setLocations({ status: 'loading' }); setReload(reload + 1); }} />
        </View>
      ) : null}
      {locations.status === 'ready' && !location ? <P className="my-0 text-text-muted">There are no ordering locations yet.</P> : null}
      {location ? (
        <>
          <FixedSemanticSelect label="Location" value={location.id} options={choices.map(({ id, name, accepting_orders }) => ({
            value: id, label: accepting_orders ? name : `${name} (closed)`,
          }))} onValueChange={setRequested} />
          <LocationMenu key={location.id} location={location} saved={saved?.location_id === location.id ? saved : null} />
        </>
      ) : null}
    </Section>
  );
}

function LocationMenu({ location, saved }: { location: RestaurantLocation; saved: RestaurantContext | null }) {
  const [response, setResponse] = useState<Load<LoadedMenu>>({ status: 'loading' });
  const [reload, setReload] = useState(0);
  const [mode, setMode] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [pickup, setPickup] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void commerceClient().then((api) => api.restaurant.menu(location.id)).then(
      (data) => { if (active) setResponse({ status: 'ready', data }); },
      () => { if (active) setResponse({ status: 'error' }); },
    );
    return () => { active = false; };
  }, [location.id, reload]);

  if (response.status === 'loading') return <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">Loading the menu…</P>;
  if (response.status === 'error') return (
    <View className="gap-3">
      <ErrorMessage message="The menu couldn’t be loaded." />
      <Button title="Try again" variant="outline" onPress={() => { setResponse({ status: 'loading' }); setReload(reload + 1); }} />
    </View>
  );
  if (response.status !== 'ready') return null;
  const { menu, products } = response.data;
  const modes = menu.location.fulfillment_modes;
  const fulfillment = (mode && modes.find((value) => value === mode)) || (saved && modes.includes(saved.fulfillment_mode) ? saved.fulfillment_mode : modes[0]);
  const handoff = detail ?? (saved?.fulfillment_mode === fulfillment ? saved?.handoff_detail : '') ?? '';
  const canSchedule = menu.location.accepting_orders && isScheduledPickupMode(fulfillment ?? '');
  const scheduled = canSchedule ? pickup ?? (saved?.fulfillment_mode === fulfillment ? saved?.scheduled_for : undefined) ?? '' : '';
  const scheduledLabel = scheduled ? pickupTimeLabel(scheduled) : null;
  const context = restaurantContext(menu.location, fulfillment ?? '', handoff, scheduled);
  const actionNeeded = !menu.location.accepting_orders
    ? 'This location isn’t taking orders right now.'
    : !fulfillment ? 'This location doesn’t offer an ordering option right now.'
    : !context ? (fulfillment === 'dine_in' ? 'Enter a table number before adding an item.' : 'Describe your car before adding an item.') : null;
  const byId = new Map(products.map((product) => [product.id, product]));
  const items = menu.items.flatMap((item) => {
    const product = byId.get(item.product_id);
    return product ? [{ item, product }] : [];
  });

  return (
    <>
      {modes.length > 0 && fulfillment ? (
        <FixedSemanticSelect label="How you’ll get your order" value={fulfillment} options={modes.map((value) => ({
          value, label: RESTAURANT_MODES[value],
        }))} onValueChange={(value) => { setMode(value); setDetail(null); setPickup(null); }} />
      ) : null}
      {fulfillment === 'dine_in' || fulfillment === 'curbside' ? (
        <TextField label={fulfillment === 'dine_in' ? 'Table number' : 'Car description'} value={handoff} maxLength={140} onChangeText={setDetail} />
      ) : null}
      {canSchedule ? (
        <FixedSemanticSelect label="Pickup time" value={scheduledLabel ? 'scheduled' : 'asap'} options={[
          { value: 'asap', label: 'As soon as possible' },
          ...(scheduledLabel ? [{ value: 'scheduled', label: scheduledLabel }] : []),
          ...pickupDelays.map((minutes) => ({ value: String(minutes), label: `In ${minutes} minutes` })),
        ]} onValueChange={(value) => {
          if (value === 'asap') setPickup('');
          else if (pickupDelays.some((delay) => String(delay) === value)) setPickup(new Date(Date.now() + Number(value) * 60_000).toISOString());
        }} />
      ) : null}
      {scheduledLabel ? <P className="my-0 text-text-muted">Pickup requested for {scheduledLabel}. This applies to the bag when you add an item.</P> : null}
      {actionNeeded ? <P accessibilityLiveRegion="polite" className="my-0 text-text-muted">{actionNeeded}</P> : null}
      <H2 className="my-0 font-display text-2xl font-semibold text-text">Menu items</H2>
      {items.length === 0 ? <P className="my-0 text-text-muted">There aren’t any menu items at this location yet.</P> : null}
      <View className="gap-4">
        {items.map(({ item, product }) => <MenuCard key={item.product_id} item={item} product={product} context={context} currency={menu.currency_code} />)}
      </View>
    </>
  );
}

function MenuCard({ item, product, context, currency }: { item: MenuItem; product: StoreProductWithContent; context: RestaurantContext | null; currency: string }) {
  const [requested, chooseVariant] = useState('');
  const [selected, setSelected] = useState<readonly string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [status, setStatus] = useState<{ kind: 'added' } | { kind: 'error'; message: string } | null>(null);
  const [adding, setAdding] = useState(false);
  const busy = useBag((s) => s.busy || s.status === 'idle' || s.status === 'loading');
  const variants = (product.variants ?? []).flatMap((variant) => {
    const amount = variant.calculated_price?.calculated_amount;
    const price = amountText(amount, currency);
    return price && !item.sold_out_variant_ids.includes(variant.id) ? [{ value: variant.id, label: `${variant.title} · ${price}` }] : [];
  });
  const variant = variants.some(({ value }) => value === requested) ? requested : variants[0]?.value ?? '';
  const choice = menuChoice(item, variants.map(({ value }) => value), variant, quantity, selected);
  async function add() {
    if (!context || !choice || busy || adding) return;
    setStatus(null);
    setAdding(true);
    try {
      const ok = await bagStore.getState().addMenuItem(context, choice);
      const error = bagStore.getState().error;
      setStatus(ok ? { kind: 'added' } : {
        kind: 'error', message: error?.kind === 'refused' ? error.message : 'The bag couldn’t confirm the change. Check your bag before trying again.',
      });
    } finally {
      setAdding(false);
    }
  }
  return (
    <Card size="md" className="gap-4">
      <H3 className="my-0 font-display text-xl font-semibold text-text">{product.title}</H3>
      {product.description ? <P className="my-0 text-text-muted">{product.description}</P> : null}
      {variants.length ? (
        <>
          {variants.length > 1
            ? <FixedSemanticSelect label={`${product.title} option`} value={variant} options={variants} onValueChange={chooseVariant} />
            : <Text className="text-text">{variants[0]?.label}</Text>}
          {item.modifier_groups.map((group) => {
            const selectedInGroup = group.modifiers.filter(({ id }) => selected.includes(id)).length;
            const range = group.min_select === group.max_select
              ? `Choose ${group.min_select}`
              : group.min_select ? `Choose ${group.min_select}–${group.max_select}` : `Choose up to ${group.max_select}`;
            return (
              <View key={group.id} role="group" aria-label={`${product.title}: ${group.name}`} className="gap-1">
                <Text className="font-semibold text-text">{group.name} · {range}</Text>
                {group.modifiers.map(({ id, name, price_minor, available }) => {
                  const price = price_minor ? amountText(minorToAmount(price_minor, currency), currency) : '';
                  return (
                    <Checkbox key={id} checked={selected.includes(id)}
                      disabled={!available || (!selected.includes(id) && group.max_select !== 1 && selectedInGroup >= group.max_select)}
                      label={`${name}${price ? ` (${price_minor > 0 ? '+' : ''}${price})` : ''}${available ? '' : ' (unavailable)'}`}
                      onChange={() => setSelected((current) => toggleModifier(item, current, id))} />
                  );
                })}
              </View>
            );
          })}
          <QuantityStepper label={product.title} quantity={quantity} max={8} onChange={setQuantity} />
          <Button title="Add to bag" aria-label={`Add ${product.title} to bag`} disabled={!context || !choice || busy} loading={adding} onPress={() => void add()} />
          {status?.kind === 'added' ? <View className="gap-2">
            <Text accessibilityLiveRegion="polite" className="text-text">Added to bag.</Text>
            <ActionLink href={entryPath('bag')} label="View bag" variant="outline" />
          </View> : null}
          {status?.kind === 'error' ? <ActionLink href={entryPath('bag')} label="View bag" variant="outline" /> : null}
          <ErrorMessage message={status?.kind === 'error' ? status.message : undefined} />
        </>
      ) : <Text className="text-text-muted">Not available to order at this location.</Text>}
    </Card>
  );
}
