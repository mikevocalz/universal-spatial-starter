'use client';
import { useEffect, useRef } from 'react';
import { useRouter } from 'solito/navigation';
import { cartCredits } from '@acme/commerce/storefront/client';
import { STRIPE_PROVIDER_ID, isCurbside, isPickup, isWhiteGlove, type CheckoutStep } from '@acme/commerce/storefront/checkout-store';
import type { DeliverySlot, StoreCart, StoreShippingOption } from '@acme/commerce/storefront/types';
import { Button, ErrorMessage, OptionPicker, TextField, useInstanceStore, useStore } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { entryPath } from '../../navigation/registry';
import { bagStore, useBag } from '../../storefront/bag';
import { checkoutStore, useCheckout } from '../../storefront/checkout';
import { stripePublishableKey } from '../../storefront/commerce-env';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { addressProblems, toStoreAddress, type AddressForm } from './address';
import { Amount, Block, ChangeLink, LineThumbnail, PanelBlock, PressAction, SummaryAside, SummaryRow, amountText, formatDate, materialName } from './parts';
import { CommercePage, LinesSkeleton, StateBlock } from './surface';
import { PaymentForm } from './payment-form';

/** Medusa's built-in test provider; the server refuses it outside local development (apps/medusa/src/api/system-payment-guard.ts). */
const SYSTEM_PROVIDER_ID = 'pp_system_default';

/**
 * One page, four blocks in the order a shopper answers them (Baymard's
 * checkout research: guest checkout first, the order summary always in view,
 * one open step at a time): contact and address, delivery with a white-glove
 * window, a promotion code, payment. Each block sends its choice to Medusa and
 * the summary shows the cart Medusa answers with.
 *
 * Layout: each step a rounded
 * card with one solid action while it is open and a Change link once it is
 * done; the summary card sits beside the steps from 1024 px and above them on
 * phones.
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
      <View className="gap-8 lg:flex-row-reverse lg:items-start lg:gap-12">
        <Summary cart={cart} />
        <View className="min-w-0 gap-6 lg:flex-1">
          <AddressBlock step={step} cart={cart} />
          <DeliveryBlock step={step} cart={cart} />
          <PromoBlock cart={cart} />
          <GiftCardBlock cart={cart} />
          <PaymentBlock step={step} cart={cart} />
          <StepError />
        </View>
      </View>
    </CommercePage>
  );
}

/**
 * Below 1024 px the summary opens on its total, with the lines one tap away,
 * so the first address field is on the first screen; from 1024 px it sits
 * beside the steps with every line showing.
 */
function Summary({ cart }: { cart: StoreCart }) {
  const c = cart.currency_code;
  const shipped = (cart.shipping_methods ?? []).length > 0;
  const addressed = cart.shipping_address != null;
  const view = useInstanceStore(() => ({ open: false }));
  const open = useStore(view, (s) => s.open);
  const pieces = (cart.items ?? []).reduce((n, item) => n + item.quantity, 0);
  return (
    <SummaryAside labelledBy="checkout-summary-heading">
      <Block id="checkout-summary" heading={checkoutCopy.summaryHeading} flush aside={<Amount amount={cart.total} currency={c} className="text-lg font-semibold lg:hidden" />}>
        <View className="lg:hidden">
          <ChangeLink label={open ? checkoutCopy.summaryHide : checkoutCopy.summaryShow(pieces)} onPress={() => view.setState({ open: !open })} />
        </View>
        <View role="list" className={`gap-3 ${open ? '' : 'hidden lg:flex'}`}>
          {(cart.items ?? []).map((item) => (
            <View role="listitem" key={item.id} className="flex-row items-center gap-3">
              <LineThumbnail handle={item.product_handle} variantTitle={item.variant_title} alt="" size="sm" />
              <Text className="min-w-0 flex-1 font-sans text-base text-text">
                {item.product_title ?? item.title}
                {item.variant_title ? `, ${materialName(item.variant_title)}` : ''} × {item.quantity}
              </Text>
              <Amount amount={item.total} currency={c} />
            </View>
          ))}
        </View>
        <View className={`border-t border-border pt-3 ${open ? '' : 'hidden lg:flex'}`}>
          <SummaryRow label={checkoutCopy.subtotal} amount={cart.item_subtotal} currency={c} />
          {cart.discount_total ? <SummaryRow label={checkoutCopy.discount} amount={cart.discount_total} currency={c} negative /> : null}
          {!shipped ? (
            <SummaryRow label={checkoutCopy.delivery} note={checkoutCopy.deliveryPending} />
          ) : cart.shipping_total === 0 ? (
            <SummaryRow label={checkoutCopy.delivery} note={checkoutCopy.free} />
          ) : (
            <SummaryRow label={checkoutCopy.delivery} amount={cart.shipping_total} currency={c} />
          )}
          {addressed ? <SummaryRow label={checkoutCopy.tax} amount={cart.tax_total} currency={c} /> : <SummaryRow label={checkoutCopy.tax} note={checkoutCopy.taxPending} />}
          {creditTotal(cart) ? <SummaryRow label={checkoutCopy.credit} amount={creditTotal(cart)} currency={c} negative /> : null}
        </View>
        <View className={`border-t border-border pt-3 ${open ? '' : 'hidden lg:flex'}`}>
          <SummaryRow label={checkoutCopy.total} amount={cart.total} currency={c} strong />
        </View>
      </Block>
    </SummaryAside>
  );
}

/** What gift cards and store credit take off the total, as Medusa's cart reports it. */
const creditTotal = (cart: StoreCart): number => Number((cart as { credit_line_total?: number | string | null }).credit_line_total ?? 0);

const EditLink = ({ to, heading }: { to: Exclude<CheckoutStep, 'done'>; heading: string }) => (
  <ChangeLink label={checkoutCopy.edit} accessibilityLabel={`${checkoutCopy.edit}: ${heading}`} onPress={() => checkoutStore.getState().edit(to)} />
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
      <PanelBlock id="checkout-address" heading={checkoutCopy.contactHeading} aside={<EditLink to="address" heading={checkoutCopy.contactHeading} />}>
        <View className="gap-1">
          <Text className="font-sans text-base text-text">{cart.email}</Text>
          <Text className="font-sans text-base text-text-muted">
            {a?.first_name} {a?.last_name}, {a?.address_1}, {a?.city} {(a?.province ?? '').replace(/^us-/i, '').toUpperCase()} {a?.postal_code}
          </Text>
        </View>
      </PanelBlock>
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
    <PanelBlock id="checkout-address" heading={checkoutCopy.contactHeading} body={checkoutCopy.contactBody}>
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
        <Button title={checkoutCopy.continueToDelivery} size="lg" fullWidth loading={busy} onPress={() => void submit()} />
      </View>
    </PanelBlock>
  );
}

function DeliveryBlock({ step, cart }: { step: CheckoutStep; cart: StoreCart }) {
  const options = useCheckout((s) => s.options);
  const slots = useCheckout((s) => s.slots);
  const hold = useCheckout((s) => s.hold);
  const busy = useCheckout((s) => s.busy);
  const method = cart.shipping_methods?.[0];
  const chosenId = method?.shipping_option_id ?? null;
  const savedCar = typeof (method?.data as { vehicle?: unknown } | undefined)?.vehicle === 'string' ? ((method!.data as { vehicle: string }).vehicle) : '';
  // Curbside waits for the car before Medusa hears about the choice.
  const curbside = useInstanceStore(() => ({ optionId: null as string | null, car: savedCar, problem: undefined as string | undefined }));
  const pendingId = useStore(curbside, (s) => s.optionId);
  const car = useStore(curbside, (s) => s.car);
  const carProblem = useStore(curbside, (s) => s.problem);
  const shownId = pendingId ?? chosenId;
  const chosen = options.find((o) => o.id === chosenId) ?? null;
  const shown = options.find((o) => o.id === shownId) ?? null;
  const choose = (id: string) => {
    const option = options.find((o) => o.id === id);
    if (isCurbside(option)) return curbside.setState({ optionId: id, problem: undefined });
    curbside.setState({ optionId: null });
    void checkoutStore.getState().chooseShipping(id);
  };
  const continueCurbside = () => {
    const vehicle = car.replace(/\s+/g, ' ').trim();
    if (vehicle.length < 3) return curbside.setState({ problem: checkoutCopy.curbsideCarMissing });
    curbside.setState({ problem: undefined });
    void checkoutStore.getState().chooseShipping(shown!.id, { vehicle });
  };

  if (step === 'address') return <PanelBlock id="checkout-delivery" heading={checkoutCopy.deliveryHeading} body={checkoutCopy.deliveryBody} />;
  if (step === 'payment') {
    return (
      <PanelBlock id="checkout-delivery" heading={checkoutCopy.deliveryHeading} aside={<EditLink to="delivery" heading={checkoutCopy.deliveryHeading} />}>
        <Text className="font-sans text-base text-text-muted">
          {chosen?.name}
          {hold ? ` · ${checkoutCopy.slotHeld(`${formatDate(`${hold.date}T12:00:00Z`, true)}, ${hold.window}`)}` : ''}
          {isCurbside(chosen) && savedCar ? ` · ${checkoutCopy.curbsideCar(savedCar)}` : ''}
        </Text>
      </PanelBlock>
    );
  }
  return (
    <PanelBlock id="checkout-delivery" heading={checkoutCopy.deliveryHeading} body={checkoutCopy.deliveryBody}>
      {options.length === 0 ? <Text className="font-sans text-base text-text">{checkoutCopy.noOptions}</Text> : null}
      {options.length > 0 ? (
        <OptionPicker
          label={checkoutCopy.deliveryOptionsLabel}
          layout="list"
          value={shownId ?? undefined}
          disabled={busy}
          onValueChange={choose}
          options={options.map((option: StoreShippingOption) => ({
            value: option.id,
            label: option.name,
            description: (option.type as { description?: string } | undefined)?.description ?? (isPickup(option) ? checkoutCopy.pickupNote : undefined),
            detail: option.amount === 0 ? checkoutCopy.free : amountText(option.amount, cart.currency_code),
            disabled: isWhiteGlove(option) && slots?.available === false,
          }))}
        />
      ) : null}
      {slots && !slots.available ? <Text className="font-sans text-base text-text-muted">{checkoutCopy.whiteGloveUnavailable(slots.reason)}</Text> : null}
      {isWhiteGlove(chosen) && slots?.available ? <SlotPicker slots={slots.slots} minutes={slots.zone.hold_minutes} heldId={hold?.slot_id ?? slots.hold?.slot_id ?? null} /> : null}
      {/* Back here through Change, the method Medusa already holds needs a way on: picking the chosen option again does nothing. */}
      {isCurbside(shown) ? (
        <View className="gap-4 border-t border-border pt-5">
          <TextField
            surface="raised"
            label={checkoutCopy.curbsideCarLabel}
            hint={checkoutCopy.curbsideCarHint}
            value={car}
            maxLength={80}
            onChangeText={(text: string) => curbside.setState({ car: text })}
            error={carProblem}
            autoCapitalize="sentences"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={continueCurbside}
          />
          <Button title={checkoutCopy.continueToPayment} size="lg" fullWidth loading={busy} onPress={continueCurbside} />
        </View>
      ) : chosen && !(isWhiteGlove(chosen) && !hold) ? (
        <Button title={checkoutCopy.continueToPayment} size="lg" fullWidth loading={busy} onPress={() => void checkoutStore.getState().chooseShipping(chosen.id)} />
      ) : null}
    </PanelBlock>
  );
}

function SlotPicker({ slots, minutes, heldId }: { slots: readonly DeliverySlot[]; minutes: number; heldId: string | null }) {
  const busy = useCheckout((s) => s.busy);
  const days = [...new Set(slots.map((s) => s.date))].slice(0, 10);
  return (
    <View className="gap-5 border-t border-border pt-5">
      <View className="gap-1">
        <Text className="font-display text-lg font-semibold text-text">{checkoutCopy.whiteGloveSlotsHeading}</Text>
        <Text className="font-sans text-base text-text-muted">{checkoutCopy.whiteGloveSlotsBody(minutes)}</Text>
      </View>
      {days.map((date) => {
        const day = slots.filter((s) => s.date === date);
        return (
          <OptionPicker
            key={date}
            label={new Date(`${date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', timeZone: 'UTC' })}
            layout="cards"
            value={day.some((slot) => slot.id === heldId) ? (heldId ?? undefined) : undefined}
            disabled={busy}
            onValueChange={(id) => void checkoutStore.getState().holdSlot(id)}
            options={day.map((slot) => ({
              value: slot.id,
              label: slot.window.label,
              detail: slot.remaining <= 0 ? checkoutCopy.slotFull : checkoutCopy.slotRemaining(slot.remaining),
              disabled: slot.remaining <= 0,
            }))}
          />
        );
      })}
    </View>
  );
}

function PromoBlock({ cart }: { cart: StoreCart }) {
  const form = useInstanceStore(() => ({ code: '', open: false }));
  const code = useStore(form, (s) => s.code);
  const open = useStore(form, (s) => s.open);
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
    <PanelBlock id="checkout-promo" heading={checkoutCopy.promoHeading}>
      {applied.map((p) => (
        <View key={p.id} className="flex-row items-center justify-between gap-4">
          <Text className="font-sans text-base text-text">{checkoutCopy.promoApplied(p.code!)}</Text>
          <ChangeLink label={checkoutCopy.promoRemove(p.code!)} onPress={() => void bagStore.getState().removePromotion(p.code!).then((ok) => ok && refreshPayment())} />
        </View>
      ))}
      {applied.length === 0 ? (
        <View>
          <ChangeLink label={open ? checkoutCopy.promoClose : checkoutCopy.promoOpen} onPress={() => form.setState({ open: !open })} />
        </View>
      ) : null}
      {open ? (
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
        <Button title={checkoutCopy.promoApply} variant="outline" size="lg" loading={busy} disabled={code.trim() === ''} onPress={() => void apply()} />
      </View>
      ) : null}
      <ErrorMessage message={error?.kind === 'refused' && code ? error.message : undefined} />
    </PanelBlock>
  );
}

/**
 * A gift card by its code, or the signed-in customer's store credit. Medusa
 * works out how much it covers and shows it as a credit line; the balance is
 * only spent when the order is placed.
 */
function GiftCardBlock({ cart }: { cart: StoreCart }) {
  const form = useInstanceStore(() => ({ code: '', open: false }));
  const code = useStore(form, (s) => s.code);
  const open = useStore(form, (s) => s.open);
  const busy = useCheckout((s) => s.busy);
  // A guest bag also has a customer_id (Medusa files guests by email), so the session decides.
  const signedIn = auth().useSession().user != null;
  const applied = cartCredits(cart);
  // A refusal (an unknown code, a used-up card) shows under the steps, where StepError reads it out.
  const apply = async (withCode?: string) => {
    if (await checkoutStore.getState().applyCredit(withCode)) form.setState({ code: '', open: false });
  };
  return (
    <PanelBlock id="checkout-gift" heading={checkoutCopy.giftHeading}>
      {applied.map((credit) => (
        <View key={credit.id} className="flex-row flex-wrap items-center justify-between gap-4">
          <View className="flex-row items-center gap-3">
            <Text className="font-sans text-base text-text">{credit.kind === 'store_credit' ? checkoutCopy.storeCreditApplied : checkoutCopy.giftApplied(credit.last4)}</Text>
            <Amount amount={-credit.amount} currency={cart.currency_code} />
          </View>
          <ChangeLink
            label={credit.kind === 'store_credit' ? checkoutCopy.storeCreditRemove : checkoutCopy.giftRemove(credit.last4)}
            onPress={() => void checkoutStore.getState().removeCredit(credit.reference_id)}
          />
        </View>
      ))}
      <View className="flex-row flex-wrap gap-x-6 gap-y-2">
        <ChangeLink label={open ? checkoutCopy.giftClose : checkoutCopy.giftOpen} onPress={() => form.setState({ open: !open })} />
        {signedIn && !applied.some((c) => c.kind === 'store_credit') ? <ChangeLink label={checkoutCopy.useStoreCredit} onPress={() => void apply()} /> : null}
      </View>
      {open ? (
        <View className="gap-3 md:flex-row md:items-end">
          <View className="md:flex-1">
            <TextField
              surface="raised"
              label={checkoutCopy.giftLabel}
              hint={checkoutCopy.giftHint}
              value={code}
              onChangeText={(text: string) => form.setState({ code: text })}
              autoCapitalize="characters"
              autoCorrect={false}
              autoComplete={'off' as never}
              returnKeyType="done"
              onSubmitEditing={() => void apply(code)}
            />
          </View>
          <Button title={checkoutCopy.giftApply} variant="outline" size="lg" loading={busy} disabled={code.trim() === ''} onPress={() => void apply(code)} />
        </View>
      ) : null}
    </PanelBlock>
  );
}

/** Places the order and, once Medusa has it, opens the confirmation. */
function usePlaceOrder(): () => Promise<void> {
  const router = useRouter();
  return async () => {
    if (await checkoutStore.getState().place()) router.replace(entryPath('checkout-confirm'));
  };
}

function PaymentBlock({ step, cart }: { step: CheckoutStep; cart: StoreCart }) {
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
  // Credit that covers the whole bag leaves nothing to charge: Medusa places
  // the order without a payment session (core-flows validateCartPaymentsStep).
  const covered = creditTotal(cart) > 0 && Number(cart.total) <= 0;

  useEffect(() => {
    if (open && stripe && !covered && payment?.providerId !== STRIPE_PROVIDER_ID) void checkoutStore.getState().startPayment(STRIPE_PROVIDER_ID);
  }, [open, stripe, covered, payment?.providerId]);

  if (!open) return <PanelBlock id="checkout-payment" heading={checkoutCopy.paymentHeading} />;
  return (
    <PanelBlock id="checkout-payment" heading={checkoutCopy.paymentHeading} body={stripe && !covered ? checkoutCopy.paymentBody : undefined}>
      {covered ? (
        <View className="gap-3">
          <Text className="font-sans text-base text-text">{checkoutCopy.coveredNote}</Text>
          <PressAction label={busy ? checkoutCopy.placing : checkoutCopy.placeOrder} busy={busy} onPress={() => void place()} />
        </View>
      ) : paid ? (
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
    </PanelBlock>
  );
}

/** Medusa's refusal when it is written for shoppers (a full slot, stock gone); its payment errors are not, so those get ours. */
function StepError() {
  const error = useCheckout((s) => s.error);
  if (!error) return null;
  const payment = /payment|authori[sz]/i.test(error.message) && !/slot/i.test(error.message);
  return <ErrorMessage message={error.kind !== 'refused' ? checkoutCopy.failed : payment ? checkoutCopy.paymentFailed : error.message} />;
}
