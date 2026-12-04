import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import type { StoreApi } from 'zustand/vanilla';
import type { KeyValueItem } from '@acme/ui';
import type { SquarePosCheckout } from '@acme/commerce/square-pos';
import type { RegisterState } from '@acme/commerce/square-pos/register-store';
import { errorMessage, formatMoney, TENDER_LABEL } from '@acme/commerce/square-pos/copy';
import { Banner, Button, KeyValueList, LoadingSkeleton, useStore } from '@acme/ui';
import { Section, Text, View } from '@acme/ui/tw';
import { posCopy as copy } from './copy';
import { mobilePayments } from './mobile-payments';
import { Amount, asDeduction, PanelHeading } from './parts';
import { usePosUi } from './ui-store';

type Register = StoreApi<RegisterState>;

const POLL_MS = 3000;

/**
 * While a Square Terminal checkout is open, asks Medusa every 3 seconds
 * whether Square saw it paid, one request at a time. Medusa reads the payment
 * back from Square before it answers `paid`; this only asks.
 */
function useTerminalPolling(register: Register, awaiting: boolean) {
  useEffect(() => {
    if (!awaiting) return;
    let inFlight = false;
    const timer = setInterval(() => {
      if (inFlight) return;
      inFlight = true;
      void register
        .getState()
        .verify()
        .finally(() => {
          inFlight = false;
        });
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [register, awaiting]);
}

function Awaiting({ register, checkout }: { register: Register; checkout: SquarePosCheckout | null }) {
  const error = useStore(register, (state) => state.saleError);
  return (
    <View className="gap-4">
      <Banner tone="info" title={copy.sale.awaitingTitle} description={copy.sale.awaitingDescription} />
      {checkout ? <Amount value={checkout.total} strong /> : null}
      {error ? <Banner tone="danger" live="alert" title={errorMessage(error.code)} /> : null}
      <View className="flex-row flex-wrap gap-3">
        <Button title={copy.sale.checkNow} variant="outline" size="lg" onPress={() => void register.getState().verify()} />
        <Button title={copy.sale.cancel} variant="outline" destructive size="lg" onPress={() => void register.getState().cancelAwaiting()} />
      </View>
    </View>
  );
}

function Failed({ register, checkout }: { register: Register; checkout: SquarePosCheckout | null }) {
  const error = useStore(register, (state) => state.saleError);
  const description = error ? errorMessage(error.code) : checkout?.status === 'canceled' ? copy.sale.canceledDescription : errorMessage('payment_declined');
  const backToCart = () => register.getState().backToCart();
  return (
    <View className="gap-4">
      <Banner tone="danger" live="alert" title={copy.sale.declinedTitle} description={description} />
      {checkout?.failure_code ? (
        <Text selectable className="font-sans text-sm text-text-muted">
          {copy.sale.squareCode(checkout.failure_code)}
        </Text>
      ) : null}
      <Button
        title={copy.sale.tryAnother}
        size="lg"
        fullWidth
        onPress={() => {
          backToCart();
          usePosUi.getState().set('sheetOpen', true);
        }}
      />
      <Button title={copy.sale.backToCart} variant="outline" size="lg" fullWidth onPress={backToCart} />
    </View>
  );
}

function paymentItems(checkout: SquarePosCheckout): KeyValueItem[] {
  return checkout.payments.flatMap((payment) => {
    const card = payment.card_brand && payment.last_4 ? ` (${copy.sale.cardLine(payment.card_brand, payment.last_4)})` : '';
    const items: KeyValueItem[] = [{ key: payment.square_payment_id, label: `${TENDER_LABEL[payment.tender_type]}${card}`, value: <Amount value={payment.amount} /> }];
    if (payment.amount_tendered) items.push({ key: `${payment.square_payment_id}-tendered`, label: copy.sale.tendered, value: <Amount value={payment.amount_tendered} /> });
    if (payment.change_due) items.push({ key: `${payment.square_payment_id}-change`, label: copy.sale.changeDue, value: <Amount value={payment.change_due} strong /> });
    return items;
  });
}

function Paid({ register, checkout }: { register: Register; checkout: SquarePosCheckout }) {
  const receipt = checkout.payments.find((payment) => payment.receipt_url)?.receipt_url ?? null;
  const [receiptFailed, setReceiptFailed] = useState(false);
  const openReceipt = async (url: string) => {
    setReceiptFailed(false);
    try {
      await Linking.openURL(url);
    } catch {
      setReceiptFailed(true);
    }
  };
  return (
    <View className="gap-4">
      <Banner tone="success" title={copy.sale.paidTitle} description={copy.sale.paidDescription(formatMoney(checkout.total))} />
      <KeyValueList columns={1} items={paymentItems(checkout)} />
      <KeyValueList
        columns={1}
        items={[
          { key: 'tax', label: copy.cart.tax, value: <Amount value={checkout.tax} /> },
          { key: 'discount', label: copy.cart.discount, value: <Amount value={asDeduction(checkout.discount)} /> },
          { key: 'total', label: copy.cart.total, value: <Amount value={checkout.total} strong /> },
          { key: 'order', label: copy.sale.order, value: <Text selectable className="font-sans text-base text-text">{checkout.medusa_order_id ?? copy.sale.orderPending}</Text> },
        ]}
      />
      {receiptFailed ? <Banner tone="danger" live="alert" title={copy.sale.receiptFailed} /> : null}
      {receipt ? <Button title={copy.sale.receipt} variant="outline" size="lg" fullWidth onPress={() => void openReceipt(receipt)} /> : null}
      <Button
        title={copy.sale.newSale}
        size="lg"
        fullWidth
        onPress={() => {
          register.getState().newSale();
          usePosUi.getState().resetTender();
        }}
      />
    </View>
  );
}

/** Everything after Charge: in flight, waiting for the Terminal, declined, or paid. */
export function SalePanel({ register }: { register: Register }) {
  const sale = useStore(register, (state) => state.sale);
  const checkout = useStore(register, (state) => state.checkout);
  // A Mobile Payments SDK attempt verifies itself when the SDK returns; every other awaiting checkout is a Terminal one.
  useTerminalPolling(register, sale === 'awaiting_payment' && (!!checkout?.terminal_checkout_id || mobilePayments === null));

  return (
    <Section aria-labelledby="pos-sale" className="gap-4">
      <PanelHeading id="pos-sale">{copy.tender.title}</PanelHeading>
      {sale === 'submitting' ? (
        <View role="status" aria-label={copy.sale.submitting} className="gap-3">
          <Text className="font-sans text-base text-text-muted">{copy.sale.submitting}</Text>
          <LoadingSkeleton count={2} />
        </View>
      ) : null}
      {sale === 'awaiting_payment' ? <Awaiting register={register} checkout={checkout} /> : null}
      {sale === 'failed' ? <Failed register={register} checkout={checkout} /> : null}
      {sale === 'paid' && checkout ? <Paid key={checkout.id} register={register} checkout={checkout} /> : null}
    </Section>
  );
}
