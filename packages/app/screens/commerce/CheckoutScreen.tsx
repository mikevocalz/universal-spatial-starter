'use client';
import { useEffect, useRef } from 'react';
import { useRouter } from 'solito/navigation';
import { STRIPE_PROVIDER_ID, isWhiteGlove, type CheckoutStep } from '@acme/commerce/storefront/checkout-store';
import type { DeliverySlot, StoreCart, StoreShippingOption } from '@acme/commerce/storefront/types';
import { ErrorMessage, TextField, useInstanceStore, useStore } from '@acme/ui';
import { Pressable, Text, View } from '@acme/ui/tw';
import { entryPath } from '../../navigation/registry';
import { bagStore, useBag } from '../../storefront/bag';
import { checkoutStore, useCheckout } from '../../storefront/checkout';
import { stripePublishableKey } from '../../storefront/commerce-env';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { addressProblems, toStoreAddress, type AddressForm } from './address';
import { Amount, Block, CommercePage, LinesSkeleton, PressAction, StateBlock, SummaryRow, formatDate } from './parts';
import { PaymentForm } from './payment-form';

/** Medusa's built-in test provider; the server refuses it outside local development (apps/medusa/src/api/system-payment-guard.ts). */
const SYSTEM_PROVIDER_ID = 'pp_system_default';

/**
 * One page, four blocks in the order a shopper answers them (Baymard's
 * checkout research: guest checkout first, the order summary always in view,
 * one open step at a time): contact and address, delivery with a white-glove
 * window, a promotion code, payment. Each block sends its choice to Medusa and
 * the summary shows the cart Medusa answers with.
 */
export function CheckoutScreen() {
  const cart = useBag((s) => s.cart);
  const status = useBag((s) => s.status);
  // A new visit starts at the address. Run before the first paint, so a step
  // left at `done` by the last order never shows.
  useInstanceStore(() => {
    if (checkoutStore.getState().step === 'done') checkoutStore.getState().reset();
    return {};
  });
  const step = useCheckout((s) => s.step);

  // `idle` is before the device's cart id is read: not yet "empty".
  if (!cart && (status === 'idle' || status === 'loading')) {
    return (
      <CommercePage title={checkoutCopy.title}>
        <LinesSkeleton label={checkoutCopy.title} />
      </CommercePage>
    );
  }
  if (!cart || (cart.items ?? []).length === 0) {
    return (
      <CommercePage title={checkoutCopy.title}>
        <StateBlock id="checkout-empty" heading={checkoutCopy.emptyHeading} body={checkoutCopy.emptyBody} action={checkoutCopy.emptyAction} href={entryPath('shop')} />
      </CommercePage>
    );
  }
  return (
    <CommercePage title={checkoutCopy.title} wide>
      <View className="gap-10 lg:flex-row-reverse lg:items-start">
        <Summary cart={cart} />
        <View className="gap-8 lg:basis-7/12">
          <AddressBlock step={step} cart={cart} />
          <DeliveryBlock step={step} cart={cart} />
          <PromoBlock cart={cart} />
          <PaymentBlock step={step} />
          <StepError />
        </View>
      </View>
    </CommercePage>
  );
}

function Summary({ cart }: { cart: StoreCart }) {
  const c = cart.currency_code;
  const shipped = (cart.shipping_methods ?? []).length > 0;
  return (
    <View className="gap-3 bg-surface-raised p-6 lg:sticky lg:top-6 lg:flex-1">
      <Block id="checkout-summary" heading={checkoutCopy.summaryHeading}>
        {(cart.items ?? []).map((item) => (
          <View key={item.id} className="flex-row items-baseline justify-between gap-4">
            <Text className="min-w-0 flex-1 font-sans text-base text-text">
              {item.product_title ?? item.title}
              {item.variant_title ? `, ${item.variant_title}` : ''} × {item.quantity}
            </Text>
            <Amount amount={item.total} currency={c} />
          </View>
        ))}
        <View className="border-t border-border pt-2">
          <SummaryRow label={checkoutCopy.subtotal} amount={cart.item_subtotal} currency={c} />
          {cart.discount_total ? <SummaryRow label={checkoutCopy.discount} amount={cart.discount_total} currency={c} negative /> : null}
          {shipped ? <SummaryRow label={checkoutCopy.delivery} amount={cart.shipping_total} currency={c} /> : <SummaryRow label={checkoutCopy.delivery} note={checkoutCopy.deliveryPending} />}
          <SummaryRow label={checkoutCopy.tax} amount={cart.tax_total} currency={c} />
          <View className="border-t border-border pt-2">
            <SummaryRow label={checkoutCopy.total} amount={cart.total} currency={c} strong />
          </View>
        </View>
      </Block>
    </View>
  );
}

const EditLink = ({ to }: { to: Exclude<CheckoutStep, 'done'> }) => (
  <Pressable role="button" onPress={() => checkoutStore.getState().edit(to)} className="min-h-11 justify-center px-1 focus-visible:outline-2 focus-visible:outline-focus">
    <Text className="font-sans text-base text-text underline">{checkoutCopy.edit}</Text>
  </Pressable>
);

/** Each field with its autofill purpose (WCAG 1.3.5): `autoComplete` on web and Android, `textContentType` on iOS. */
const FIELDS: readonly { key: keyof AddressForm; label: string; type?: 'email' | 'zip' | 'phone'; autoComplete: string; textContentType: string }[] = [
  { key: 'email', label: checkoutCopy.email, type: 'email', autoComplete: 'email', textContentType: 'emailAddress' },
  { key: 'firstName', label: checkoutCopy.firstName, autoComplete: 'given-name', textContentType: 'givenName' },
  { key: 'lastName', label: checkoutCopy.lastName, autoComplete: 'family-name', textContentType: 'familyName' },
  { key: 'address1', label: checkoutCopy.address1, autoComplete: 'address-line1', textContentType: 'streetAddressLine1' },
  { key: 'address2', label: checkoutCopy.address2, autoComplete: 'address-line2', textContentType: 'streetAddressLine2' },
  { key: 'city', label: checkoutCopy.city, autoComplete: 'address-level2', textContentType: 'addressCity' },
  { key: 'state', label: checkoutCopy.state, autoComplete: 'address-level1', textContentType: 'addressState' },
  { key: 'postcode', label: checkoutCopy.postcode, type: 'zip', autoComplete: 'postal-code', textContentType: 'postalCode' },
  { key: 'phone', label: checkoutCopy.phone, type: 'phone', autoComplete: 'tel', textContentType: 'telephoneNumber' },
];

function AddressBlock({ step, cart }: { step: CheckoutStep; cart: StoreCart }) {
  const a = cart.shipping_address;
  const form = useInstanceStore<{ values: AddressForm; problems: Partial<Record<keyof AddressForm, string>> }>(() => ({
    values: {
      email: cart.email ?? '',
      firstName: a?.first_name ?? '',
      lastName: a?.last_name ?? '',
      address1: a?.address_1 ?? '',
      address2: a?.address_2 ?? '',
      city: a?.city ?? '',
      state: (a?.province ?? '').replace(/^us-/i, '').toUpperCase(),
      postcode: a?.postal_code ?? '',
      phone: a?.phone ?? '',
    },
    problems: {},
  }));
  const values = useStore(form, (s) => s.values);
  const problems = useStore(form, (s) => s.problems);
  const busy = useCheckout((s) => s.busy);
  const fields = useRef<Partial<Record<keyof AddressForm, { focus: () => void } | null>>>({});

  if (step !== 'address') {
    return (
      <Block id="checkout-address" heading={checkoutCopy.contactHeading} aside={<EditLink to="address" />}>
        <Text className="font-sans text-base text-text-muted">
          {cart.email} · {a?.first_name} {a?.last_name}, {a?.address_1}, {a?.city} {(a?.province ?? '').replace(/^us-/i, '').toUpperCase()} {a?.postal_code}
        </Text>
      </Block>
    );
  }
  const submit = async () => {
    const found = addressProblems(values);
    form.setState({ problems: found });
    const first = FIELDS.find((f) => found[f.key]);
    if (first) return fields.current[first.key]?.focus();
    await checkoutStore.getState().submitAddress(values.email, toStoreAddress(values));
  };
  return (
    <Block id="checkout-address" heading={checkoutCopy.contactHeading} body={checkoutCopy.contactBody}>
      <View className="gap-5">
        {FIELDS.map((f) => (
          <TextField
            key={f.key}
            ref={(handle: { focus: () => void } | null) => {
              fields.current[f.key] = handle;
            }}
            surface="raised"
            label={f.label}
            value={values[f.key]}
            onChangeText={(text: string) => form.setState((s) => ({ values: { ...s.values, [f.key]: text } }))}
            error={problems[f.key]}
            autoCapitalize={f.type === 'email' || f.key === 'state' ? (f.key === 'state' ? 'characters' : 'none') : 'words'}
            autoCorrect={false}
            autoComplete={f.autoComplete as never}
            textContentType={f.textContentType as never}
            {...(f.type === 'email' ? { keyboardType: 'email-address' } : {})}
            {...(f.type === 'zip' ? { keyboardType: 'number-pad', maxLength: 5 } : {})}
            {...(f.type === 'phone' ? { keyboardType: 'phone-pad' } : {})}
            {...(f.key === 'state' ? { maxLength: 2 } : {})}
          />
        ))}
        <Text className="font-sans text-sm text-text-muted">{checkoutCopy.usOnly}</Text>
        <PressAction label={checkoutCopy.continueToDelivery} busy={busy} onPress={() => void submit()} />
      </View>
    </Block>
  );
}

function DeliveryBlock({ step, cart }: { step: CheckoutStep; cart: StoreCart }) {
  const options = useCheckout((s) => s.options);
  const slots = useCheckout((s) => s.slots);
  const hold = useCheckout((s) => s.hold);
  const busy = useCheckout((s) => s.busy);
  const chosenId = cart.shipping_methods?.[0]?.shipping_option_id ?? null;
  const chosen = options.find((o) => o.id === chosenId) ?? null;

  if (step === 'address') return <Block id="checkout-delivery" heading={checkoutCopy.deliveryHeading} body={checkoutCopy.deliveryBody} />;
  if (step === 'payment') {
    return (
      <Block id="checkout-delivery" heading={checkoutCopy.deliveryHeading} aside={<EditLink to="delivery" />}>
        <Text className="font-sans text-base text-text-muted">
          {chosen?.name}
          {hold ? ` · ${checkoutCopy.slotHeld(`${formatDate(`${hold.date}T12:00:00Z`, true)}, ${hold.window}`)}` : ''}
        </Text>
      </Block>
    );
  }
  return (
    <Block id="checkout-delivery" heading={checkoutCopy.deliveryHeading} body={checkoutCopy.deliveryBody}>
      {options.length === 0 ? <Text className="font-sans text-base text-text">{checkoutCopy.noOptions}</Text> : null}
      <View role="radiogroup" aria-label={checkoutCopy.deliveryHeading} className="border-t border-border">
        {options.map((option) => (
          <OptionRow
            key={option.id}
            option={option}
            currency={cart.currency_code}
            selected={option.id === chosenId}
            disabled={busy || (isWhiteGlove(option) && slots?.available === false)}
            onPress={() => void checkoutStore.getState().chooseShipping(option.id)}
          />
        ))}
      </View>
      {slots && !slots.available ? <Text className="font-sans text-base text-text-muted">{checkoutCopy.whiteGloveUnavailable(slots.reason)}</Text> : null}
      {isWhiteGlove(chosen) && slots?.available ? <SlotPicker slots={slots.slots} minutes={slots.zone.hold_minutes} heldId={hold?.slot_id ?? slots.hold?.slot_id ?? null} /> : null}
    </Block>
  );
}

function OptionRow({ option, currency, selected, disabled, onPress }: { option: StoreShippingOption; currency: string; selected: boolean; disabled: boolean; onPress: () => void }) {
  const description = (option.type as { description?: string } | undefined)?.description;
  return (
    <Pressable
      role="radio"
      aria-checked={selected}
      aria-disabled={disabled}
      onPress={disabled ? undefined : onPress}
      className={`min-h-14 gap-1 border-b px-1 py-3 focus-visible:outline-2 focus-visible:outline-focus ${selected ? 'border-b-2 border-accent-ink' : 'border-border'} ${disabled ? 'opacity-60' : ''}`}
    >
      <View className="flex-row items-baseline justify-between gap-4">
        <Text className={`font-sans text-base text-text ${selected ? 'font-semibold' : ''}`}>{option.name}</Text>
        {option.amount === 0 ? <Text className="font-sans text-base text-text">{checkoutCopy.free}</Text> : <Amount amount={option.amount} currency={currency} />}
      </View>
      {description ? <Text className="font-sans text-sm text-text-muted">{description}</Text> : null}
    </Pressable>
  );
}

function SlotPicker({ slots, minutes, heldId }: { slots: readonly DeliverySlot[]; minutes: number; heldId: string | null }) {
  const busy = useCheckout((s) => s.busy);
  const days = [...new Set(slots.map((s) => s.date))].slice(0, 10);
  return (
    <View className="gap-3">
      <Text className="font-display text-lg font-semibold text-text">{checkoutCopy.whiteGloveSlotsHeading}</Text>
      <Text className="font-sans text-base text-text-muted">{checkoutCopy.whiteGloveSlotsBody(minutes)}</Text>
      {days.map((date) => (
        <View key={date} role="radiogroup" aria-label={formatDate(`${date}T12:00:00Z`, true)} className="gap-2">
          <Text className="font-sans text-sm font-semibold text-text">{new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })}</Text>
          <View className="flex-row flex-wrap gap-2">
            {slots
              .filter((s) => s.date === date)
              .map((slot) => {
                const full = slot.remaining <= 0;
                const held = slot.id === heldId;
                return (
                  <Pressable
                    key={slot.id}
                    role="radio"
                    aria-checked={held}
                    aria-disabled={full || busy}
                    onPress={full || busy ? undefined : () => void checkoutStore.getState().holdSlot(slot.id)}
                    className={`min-h-12 min-w-28 justify-center border px-3 py-2 focus-visible:outline-2 focus-visible:outline-focus ${held ? 'border-2 border-accent-ink' : 'border-border'} ${full ? 'opacity-50' : ''}`}
                  >
                    <Text className={`font-sans text-base text-text ${held ? 'font-semibold' : ''}`}>{slot.window.label}</Text>
                    <Text className="font-sans text-sm text-text-muted">{full ? checkoutCopy.slotFull : checkoutCopy.slotRemaining(slot.remaining)}</Text>
                  </Pressable>
                );
              })}
          </View>
        </View>
      ))}
    </View>
  );
}

function PromoBlock({ cart }: { cart: StoreCart }) {
  const form = useInstanceStore(() => ({ code: '' }));
  const code = useStore(form, (s) => s.code);
  const busy = useBag((s) => s.busy);
  const error = useBag((s) => s.error);
  const applied = (cart.promotions ?? []).filter((p) => p.code && !p.is_automatic);
  // A new total needs a new payment session: the open one was for the old amount.
  const refreshPayment = () => {
    if (checkoutStore.getState().step === 'payment') checkoutStore.setState({ payment: null });
  };
  const apply = async () => {
    if (await bagStore.getState().applyPromotion(code)) {
      form.setState({ code: '' });
      refreshPayment();
    }
  };
  return (
    <Block id="checkout-promo" heading={checkoutCopy.promoHeading}>
      {applied.map((p) => (
        <View key={p.id} className="flex-row items-center justify-between gap-4">
          <Text className="font-sans text-base text-text">{checkoutCopy.promoApplied(p.code!)}</Text>
          <Pressable role="button" onPress={() => void bagStore.getState().removePromotion(p.code!).then((ok) => ok && refreshPayment())} className="min-h-11 justify-center px-1 focus-visible:outline-2 focus-visible:outline-focus">
            <Text className="font-sans text-base text-text underline">{checkoutCopy.promoRemove(p.code!)}</Text>
          </Pressable>
        </View>
      ))}
      <View className="gap-3 md:flex-row md:items-end">
        <View className="md:flex-1">
          <TextField
            surface="raised"
            label={checkoutCopy.promoLabel}
            value={code}
            onChangeText={(text: string) => form.setState({ code: text })}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => void apply()}
          />
        </View>
        <PressAction label={checkoutCopy.promoApply} look="secondary" busy={busy} disabled={code.trim() === ''} onPress={() => void apply()} />
      </View>
      <ErrorMessage message={error?.kind === 'refused' && code ? error.message : undefined} />
    </Block>
  );
}

/** Places the order and, once Medusa has it, opens the confirmation. */
function usePlaceOrder(): () => Promise<void> {
  const router = useRouter();
  return async () => {
    if (await checkoutStore.getState().place()) router.replace(entryPath('checkout-confirm'));
  };
}

function PaymentBlock({ step }: { step: CheckoutStep }) {
  const paid = useCheckout((s) => s.paid);
  const error = useCheckout((s) => s.error);
  const place = usePlaceOrder();
  const providers = useCheckout((s) => s.providers);
  const payment = useCheckout((s) => s.payment);
  const busy = useCheckout((s) => s.busy);
  const key = stripePublishableKey();
  const stripe = key !== '' && providers.includes(STRIPE_PROVIDER_ID);
  const test = !stripe && providers.includes(SYSTEM_PROVIDER_ID);
  const open = step === 'payment';

  useEffect(() => {
    if (open && stripe && payment?.providerId !== STRIPE_PROVIDER_ID) void checkoutStore.getState().startPayment(STRIPE_PROVIDER_ID);
  }, [open, stripe, payment?.providerId]);

  if (!open) return <Block id="checkout-payment" heading={checkoutCopy.paymentHeading} />;
  return (
    <Block id="checkout-payment" heading={checkoutCopy.paymentHeading} body={stripe ? checkoutCopy.paymentBody : undefined}>
      {paid ? (
        // Stripe has the payment; only placing the order is left to retry.
        <View className="gap-3">
          <Text className="font-sans text-base text-text">{checkoutCopy.paidNotPlaced}</Text>
          <PressAction label={busy ? checkoutCopy.placing : checkoutCopy.placeOrder} busy={busy} onPress={() => void place()} />
        </View>
      ) : stripe && payment?.clientSecret ? (
        <PaymentForm
          key={payment.clientSecret}
          clientSecret={payment.clientSecret}
          publishableKey={key}
          busy={busy}
          onConfirmed={async () => {
            checkoutStore.getState().markPaid();
            await place();
          }}
          onFailed={(message) => checkoutStore.getState().fail(message)}
        />
      ) : stripe && error && !busy ? (
        <PressAction label={checkoutCopy.retryPayment} onPress={() => void checkoutStore.getState().startPayment(STRIPE_PROVIDER_ID)} />
      ) : stripe ? (
        <Text className="font-sans text-base text-text-muted">{checkoutCopy.paymentLoading}</Text>
      ) : test ? (
        <View className="gap-3">
          <Text className="font-sans text-base text-text-muted">{checkoutCopy.testPaymentNote}</Text>
          <PressAction
            label={busy ? checkoutCopy.placing : checkoutCopy.testPayment}
            busy={busy}
            onPress={() => void (async () => (await checkoutStore.getState().startPayment(SYSTEM_PROVIDER_ID)) && place())()}
          />
        </View>
      ) : (
        <Text className="font-sans text-base text-text">{checkoutCopy.noPayment}</Text>
      )}
    </Block>
  );
}

/** Medusa's refusal when it is written for shoppers (a full slot, stock gone); its payment errors are not, so those get ours. */
function StepError() {
  const error = useCheckout((s) => s.error);
  if (!error) return null;
  const payment = /payment|authori[sz]/i.test(error.message) && !/slot/i.test(error.message);
  return <ErrorMessage message={error.kind !== 'refused' ? checkoutCopy.failed : payment ? checkoutCopy.paymentFailed : error.message} />;
}
