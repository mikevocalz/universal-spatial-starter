import type { StoreApi } from 'zustand/vanilla';
import type { SquarePosTender } from '@acme/commerce/square-pos';
import type { RegisterState } from '@acme/commerce/square-pos/register-store';
import { formatMoney, parseMinor, TENDER_LABEL, tenderReason } from '@acme/commerce/square-pos/copy';
import { BottomSheet, Button, OptionPicker, TextField, useStore } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { posCopy as copy } from './copy';
import { usePosUi } from './ui-store';

type Register = StoreApi<RegisterState>;

/**
 * Every way to pay the server knows about, from `tenderOptions('native')`.
 * The ones this device, register or role cannot take stay listed, disabled,
 * with the shared reason. Card and gift card need the Web Payments SDK, so on
 * a phone or tablet they read "Not available on this device".
 */
export function TenderSheet({ register }: { register: Register }) {
  const open = usePosUi((state) => state.sheetOpen);
  const tender = usePosUi((state) => state.tender);
  const tendered = usePosUi((state) => state.tendered);
  const deviceId = usePosUi((state) => state.deviceId);
  const errors = usePosUi((state) => state.errors);
  const ui = usePosUi.getState;
  const cart = useStore(register, (state) => state.cart);
  const devices = useStore(register, (state) => state.devices);
  // tenderOptions reads these; subscribing re-renders the sheet when any of them changes.
  useStore(register, (state) => state.capabilities);
  useStore(register, (state) => state.session);
  useStore(register, (state) => state.me);
  const options = register.getState().tenderOptions('native');
  const enabled = options.filter((option) => option.enabled);
  // With one way to pay available, it is chosen already.
  const chosen = options.find((option) => option.type === tender && option.enabled) ?? (enabled.length === 1 ? (enabled[0] ?? null) : null);
  const device = deviceId ?? (devices.length === 1 ? (devices[0]?.id ?? null) : null);

  const pay = (tenders: SquarePosTender[]) => {
    ui().resetTender();
    void register.getState().pay(tenders);
  };

  const submit = () => {
    if (!cart || !chosen) return ui().setError('tender', copy.tender.chooseFirst);
    if (chosen.type === 'cash') {
      const amount = parseMinor(tendered, cart.currency);
      if (amount === null) return ui().setError('tendered', copy.tender.amountInvalid);
      return pay([{ type: 'cash', amount_tendered_minor: amount }]);
    }
    if (chosen.type === 'terminal') {
      if (!device) return ui().setError('tender', copy.tender.deviceQuestion);
      return pay([{ type: 'terminal', device_id: device }]);
    }
    if (chosen.type === 'mobile_payments_sdk') return pay([{ type: 'mobile_payments_sdk' }]);
  };

  const submitTitle =
    chosen?.type === 'cash' ? copy.tender.cashSubmit : chosen?.type === 'terminal' ? copy.tender.terminalSubmit : copy.tender.readerSubmit;

  return (
    <BottomSheet open={open} onClose={() => ui().set('sheetOpen', false)} title={copy.tender.title} closeLabel={copy.tender.close}>
      <View className="gap-4">
        {cart ? <Text className="font-sans text-xl font-semibold tabular-nums text-text">{copy.tender.total(formatMoney(cart.total))}</Text> : null}
        <OptionPicker
          label={copy.tender.question}
          value={chosen?.type}
          error={errors.tender}
          onValueChange={(value) => {
            const picked = options.find((option) => option.type === value && option.enabled);
            if (!picked) return;
            ui().set('tender', picked.type);
            ui().setError('tender', undefined);
          }}
          options={options.map((option) => ({
            value: option.type,
            label: TENDER_LABEL[option.type],
            disabled: !option.enabled,
            description: option.block ? tenderReason(option.block, option.missingScopes) : undefined,
          }))}
        />
        {chosen?.type === 'cash' ? (
          <TextField
            label={copy.tender.cashLabel}
            hint={copy.tender.cashHint}
            value={tendered}
            error={errors.tendered}
            onChangeText={(value) => {
              ui().set('tendered', value);
              ui().setError('tendered', undefined);
            }}
            keyboardType="decimal-pad"
            returnKeyType="done"
            onSubmitEditing={submit}
          />
        ) : null}
        {chosen?.type === 'terminal' && devices.length > 1 ? (
          <OptionPicker
            label={copy.tender.deviceQuestion}
            value={device ?? undefined}
            onValueChange={(value) => ui().set('deviceId', value)}
            options={devices.map((item) => ({ value: item.id, label: item.name ?? copy.tender.deviceUnnamed(item.id), description: item.status ?? undefined }))}
          />
        ) : null}
        {chosen ? <Button title={submitTitle} size="lg" fullWidth onPress={submit} /> : null}
      </View>
    </BottomSheet>
  );
}
