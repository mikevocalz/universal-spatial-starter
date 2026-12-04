import type { StoreApi } from 'zustand/vanilla';
import type { SquarePosCartLine } from '@acme/commerce/square-pos';
import type { RegisterState } from '@acme/commerce/square-pos/register-store';
import { errorMessage, formatMoney } from '@acme/commerce/square-pos/copy';
import { Banner, Button, KeyValueList, TextField, useStore } from '@acme/ui';
import { Section, Text, View } from '@acme/ui/tw';
import { posCopy as copy } from './copy';
import { Amount, asDeduction, PanelHeading } from './parts';
import { usePosUi } from './ui-store';

type Register = StoreApi<RegisterState>;

function Line({ line, register, busy }: { line: SquarePosCartLine; register: Register; busy: boolean }) {
  const name = line.variant_title ? `${line.product_title}, ${line.variant_title}` : line.product_title;
  const setQuantity = (quantity: number) => void register.getState().setQuantity(line.id, quantity);
  return (
    <View role="listitem" className="gap-2 border-b border-border py-3">
      <View className="flex-row items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="font-sans text-base font-semibold text-text">{name}</Text>
          <Text className="font-sans text-sm tabular-nums text-text-muted">{formatMoney(line.unit_price)}</Text>
        </View>
        <Amount value={line.total} />
      </View>
      <View className="flex-row flex-wrap items-center gap-2">
        <Button title="−" aria-label={copy.cart.decrease(name)} variant="outline" size="md" disabled={busy} onPress={() => setQuantity(line.quantity - 1)} />
        <Text aria-label={copy.cart.quantity(line.quantity)} className="min-w-11 text-center font-sans text-base font-semibold tabular-nums text-text">
          {line.quantity}
        </Text>
        <Button title="+" aria-label={copy.cart.increase(name)} variant="outline" size="md" disabled={busy} onPress={() => setQuantity(line.quantity + 1)} />
        <Button title={copy.cart.remove} aria-label={copy.cart.removeLabel(name)} variant="ghost" destructive size="md" disabled={busy} onPress={() => setQuantity(0)} />
      </View>
    </View>
  );
}

function Extras({ register, busy }: { register: Register; busy: boolean }) {
  const promoCodes = useStore(register, (state) => state.cart?.promo_codes ?? []);
  const customerEmail = useStore(register, (state) => state.cart?.customer?.email ?? null);
  const promo = usePosUi((state) => state.promo);
  const email = usePosUi((state) => state.email);
  const set = usePosUi((state) => state.set);

  const apply = async () => {
    if (!promo.trim()) return;
    if (await register.getState().applyPromotion(promo)) set('promo', '');
  };
  const saveEmail = async () => {
    if (!email.trim()) return;
    if (await register.getState().setCustomerEmail(email)) set('email', '');
  };

  return (
    <View className="gap-3">
      {promoCodes.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          {promoCodes.map((code) => (
            <Button
              key={code}
              title={copy.cart.promoApplied(code)}
              aria-label={copy.cart.promoRemove(code)}
              variant="outline"
              size="md"
              disabled={busy}
              onPress={() => void register.getState().removePromotion(code)}
            />
          ))}
        </View>
      ) : null}
      <View className="flex-row items-end gap-2">
        <View className="min-w-0 flex-1">
          <TextField
            label={copy.cart.promoLabel}
            value={promo}
            onChangeText={(value) => set('promo', value)}
            autoCapitalize="characters"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => void apply()}
          />
        </View>
        <Button title={copy.cart.promoApply} variant="outline" size="md" disabled={busy || !promo.trim()} onPress={() => void apply()} />
      </View>
      {customerEmail ? <Text className="font-sans text-sm text-text-muted">{copy.cart.emailSaved(customerEmail)}</Text> : null}
      <View className="flex-row items-end gap-2">
        <View className="min-w-0 flex-1">
          <TextField
            label={copy.cart.emailLabel}
            hint={copy.cart.emailHint}
            value={email}
            onChangeText={(value) => set('email', value)}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            onSubmitEditing={() => void saveEmail()}
          />
        </View>
        <Button title={copy.cart.emailSave} variant="outline" size="md" disabled={busy || !email.trim()} onPress={() => void saveEmail()} />
      </View>
    </View>
  );
}

/** The cart Medusa priced. Every total here is Medusa's; the screen adds nothing up. */
export function CartPanel({ register }: { register: Register }) {
  const cart = useStore(register, (state) => state.cart);
  const busy = useStore(register, (state) => state.cartBusy);
  const error = useStore(register, (state) => state.cartError);
  const set = usePosUi((state) => state.set);
  const lines = cart?.lines ?? [];

  return (
    <Section aria-labelledby="pos-cart" className="gap-4">
      <PanelHeading id="pos-cart">{copy.cart.heading}</PanelHeading>
      {busy ? (
        <Text role="status" className="font-sans text-sm text-text-muted">
          {copy.cart.updating}
        </Text>
      ) : null}
      {error ? <Banner tone="danger" live="alert" title={errorMessage(error.code)} /> : null}
      {lines.length === 0 ? (
        <Text className="font-sans text-base text-text-muted">{copy.cart.empty}</Text>
      ) : (
        <View role="list" className="border-t border-border">
          {lines.map((line) => (
            <Line key={line.id} line={line} register={register} busy={busy} />
          ))}
        </View>
      )}
      {cart && lines.length > 0 ? (
        <>
          <Extras register={register} busy={busy} />
          <KeyValueList
            columns={1}
            items={[
              { key: 'subtotal', label: copy.cart.subtotal, value: <Amount value={cart.subtotal} /> },
              { key: 'discount', label: copy.cart.discount, value: <Amount value={asDeduction(cart.discount_total)} /> },
              { key: 'tax', label: copy.cart.tax, value: <Amount value={cart.tax_total} /> },
            ]}
          />
          <View className="flex-row items-baseline justify-between gap-3 border-t border-structure pt-3">
            <Text className="font-sans text-lg font-semibold text-text">{copy.cart.total}</Text>
            <Amount value={cart.total} strong />
          </View>
          <Button title={copy.cart.charge(formatMoney(cart.total))} size="lg" fullWidth disabled={busy} onPress={() => set('sheetOpen', true)} />
        </>
      ) : null}
    </Section>
  );
}
