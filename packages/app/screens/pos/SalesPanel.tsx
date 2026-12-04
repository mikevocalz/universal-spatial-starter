import { useEffect, useState } from 'react';
import type { StoreApi } from 'zustand/vanilla';
import type { SquarePosCheckout } from '@acme/commerce/square-pos';
import type { RegisterState } from '@acme/commerce/square-pos/register-store';
import { CHECKOUT_STATUS_LABEL, errorMessage, formatMoney, parseMinor, TENDER_LABEL } from '@acme/commerce/square-pos/copy';
import { Badge, Banner, Button, LoadingSkeleton, TextField, useStore } from '@acme/ui';
import { Section, Text, View } from '@acme/ui/tw';
import { posCopy as copy } from './copy';
import { PanelHeading } from './parts';
import { usePosSession } from './session-store';
import { usePosUi } from './ui-store';

type Register = StoreApi<RegisterState>;

const REFUNDABLE: ReadonlySet<SquarePosCheckout['status']> = new Set(['paid', 'completed', 'partially_refunded']);

function RefundForm({ register, checkout, onRefunded }: {
  register: Register; checkout: SquarePosCheckout; onRefunded: () => void;
}) {
  const amount = usePosUi((state) => state.refundAmount);
  const reason = usePosUi((state) => state.refundReason);
  const errors = usePosUi((state) => state.errors);
  const busy = usePosSession((state) => state.refundBusy);
  const failure = usePosSession((state) => state.refundError);
  const ui = usePosUi.getState;

  const send = async () => {
    const trimmed = amount.trim();
    const amountMinor = trimmed ? parseMinor(trimmed, checkout.total.currency) : undefined;
    ui().setError('refundAmount', amountMinor === null ? copy.tender.amountInvalid : undefined);
    ui().setError('refundReason', reason.trim() ? undefined : copy.sales.reasonRequired);
    if (amountMinor === null || !reason.trim()) return;
    const { session, registerId } = register.getState();
    const tookCash = checkout.payments.some((payment) => payment.tender_type === 'cash');
    const ok = await usePosSession.getState().refund(checkout.id, {
      amountMinor,
      reason: reason.trim(),
      ...(tookCash && session?.status === 'open' ? { registerId } : {}),
    });
    if (ok) {
      onRefunded();
      ui().set('refundFor', null);
      ui().set('refundAmount', '');
      ui().set('refundReason', '');
    }
  };

  return (
    <View className="gap-3 rounded-lg border border-border bg-surface-raised p-4">
      <Text className="font-sans text-base font-semibold text-text">{copy.sales.refundHeading}</Text>
      <TextField
        label={copy.sales.refundAmountLabel}
        hint={copy.sales.refundAmountHint}
        value={amount}
        error={errors.refundAmount}
        onChangeText={(value) => ui().set('refundAmount', value)}
        keyboardType="decimal-pad"
      />
      <TextField
        label={copy.sales.reasonLabel}
        hint={copy.sales.reasonHint}
        value={reason}
        error={errors.refundReason}
        onChangeText={(value) => ui().set('refundReason', value.slice(0, 192))}
      />
      {failure ? <Banner tone="danger" live="alert" title={errorMessage(failure.code)} /> : null}
      <View className="flex-row flex-wrap gap-3">
        <Button title={copy.sales.refundSubmit} variant="outline" destructive size="lg" loading={busy} disabled={busy} onPress={() => void send()} />
        <Button title={copy.sales.keep} variant="ghost" size="lg" disabled={busy} onPress={() => ui().set('refundFor', null)} />
      </View>
    </View>
  );
}

function SaleRow({ register, checkout, canRefund, onRefunded, onRefundStart }: {
  register: Register; checkout: SquarePosCheckout; canRefund: boolean;
  onRefunded: () => void; onRefundStart: () => void;
}) {
  const refundFor = usePosUi((state) => state.refundFor);
  const tenders = [...new Set(checkout.payments.map((payment) => TENDER_LABEL[payment.tender_type]))].join(', ');
  return (
    <View role="listitem" className="gap-3 border-b border-border py-3">
      <View className="flex-row flex-wrap items-start justify-between gap-3">
        <View className="min-w-0 flex-1 gap-0.5">
          <Text className="font-sans text-base font-semibold tabular-nums text-text">
            {copy.sales.saleLine(formatMoney(checkout.total), new Date(checkout.created_at).toLocaleString())}
          </Text>
          {tenders ? <Text className="font-sans text-sm text-text-muted">{tenders}</Text> : null}
          {checkout.refunded.amount > 0 ? (
            <Text className="font-sans text-sm tabular-nums text-text-muted">{copy.sales.refundedAmount(formatMoney(checkout.refunded))}</Text>
          ) : null}
        </View>
        <Badge label={CHECKOUT_STATUS_LABEL[checkout.status]} />
      </View>
      {canRefund && REFUNDABLE.has(checkout.status) && refundFor !== checkout.id ? (
        <View className="flex-row">
          <Button title={copy.sales.refund} variant="outline" size="md" onPress={() => {
            onRefundStart();
            usePosUi.getState().set('refundFor', checkout.id);
          }} />
        </View>
      ) : null}
      {refundFor === checkout.id ? <RefundForm register={register} checkout={checkout} onRefunded={onRefunded} /> : null}
    </View>
  );
}

/** The location's latest checkouts, newest first; refunds for staff whose POS role has `refund`. */
export function SalesPanel({ register }: { register: Register }) {
  const sales = usePosSession((state) => state.sales);
  const status = usePosSession((state) => state.salesStatus);
  const error = usePosSession((state) => state.salesError);
  const locationId = useStore(register, (state) => state.locationId);
  const canRefund = useStore(register, (state) => state.me?.permissions.includes('refund') ?? false);
  const [refundedAtLocation, setRefundedAtLocation] = useState<string | null>(null);

  useEffect(() => {
    if (locationId) void usePosSession.getState().loadSales();
  }, [locationId]);

  return (
    <Section aria-labelledby="pos-sales" className="gap-4">
      <View className="flex-row items-center justify-between gap-3">
        <PanelHeading id="pos-sales">{copy.sales.heading}</PanelHeading>
        <Button title={copy.sales.refresh} variant="outline" size="md" disabled={status === 'loading'} onPress={() => void usePosSession.getState().loadSales()} />
      </View>
      {locationId && refundedAtLocation === locationId ? (
        <Banner tone="success" live="status" title={copy.sales.refunded} />
      ) : null}
      {status === 'error' ? <Banner tone="danger" title={copy.sales.failed} description={errorMessage(error?.code ?? 'unknown')} /> : null}
      {status === 'loading' && sales.length === 0 ? (
        <View role="status" aria-label={copy.sales.loading}>
          <LoadingSkeleton count={4} />
        </View>
      ) : null}
      {status === 'ready' && sales.length === 0 ? <Text className="font-sans text-base text-text-muted">{copy.sales.empty}</Text> : null}
      {sales.length > 0 ? (
        <View role="list" className="border-t border-border">
          {sales.map((checkout) => (
            <SaleRow
              key={checkout.id}
              register={register}
              checkout={checkout}
              canRefund={canRefund}
              onRefunded={() => setRefundedAtLocation(locationId)}
              onRefundStart={() => setRefundedAtLocation(null)}
            />
          ))}
        </View>
      ) : null}
    </Section>
  );
}
