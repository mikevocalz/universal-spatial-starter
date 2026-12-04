'use client';
import { cartCredits } from '@acme/commerce/storefront/credit';
import type { StoreCart } from '@acme/commerce/storefront/types';
import { Button, TextField, useInstanceStore, useStore } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { auth } from '../../account/auth-client';
import { checkoutStore, useCheckout } from '../../storefront/checkout';
import { checkoutCopy } from '../../storefront/copy/checkout';
import { Amount, ChangeLink, PanelBlock } from './parts';

/**
 * A gift card by its code, or the signed-in customer's store credit. Medusa
 * works out how much it covers and shows it as a credit line; the balance is
 * only spent when the order is placed.
 */
export default function GiftCardBlock({ cart }: { cart: StoreCart }) {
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
