import type { StoreApi } from 'zustand/vanilla';
import type { SquarePosRegisterSession } from '@acme/commerce/square-pos';
import type { RegisterState } from '@acme/commerce/square-pos/register-store';
import { capability } from '@acme/commerce/square-pos/tenders';
import { errorMessage, parseMinor } from '@acme/commerce/square-pos/copy';
import { Banner, Button, KeyValueList, TextField, useStore } from '@acme/ui';
import { Section, Text, View } from '@acme/ui/tw';
import { posCopy as copy } from './copy';
import { Amount, PanelHeading, storeCurrency } from './parts';
import { usePosUi } from './ui-store';

type Register = StoreApi<RegisterState>;

const when = (iso: string) => new Date(iso).toLocaleString();

function OpenForm({ register }: { register: Register }) {
  const draft = usePosUi((state) => state.floatDraft);
  const error = usePosUi((state) => state.errors.float);
  const ui = usePosUi.getState;

  const open = async () => {
    const currency = storeCurrency(register.getState());
    if (!currency) return ui().setError('float', copy.register.noCurrency);
    const amount = parseMinor(draft, currency);
    if (amount === null) return ui().setError('float', copy.tender.amountInvalid);
    ui().setError('float', undefined);
    if (await register.getState().openRegister(amount)) ui().set('floatDraft', '');
  };

  return (
    <View className="gap-3">
      <Banner tone="info" title={copy.register.closedTitle} description={copy.register.closedDescription} />
      <TextField
        label={copy.register.floatLabel}
        surface="raised"
        value={draft}
        error={error}
        onChangeText={(value) => ui().set('floatDraft', value)}
        keyboardType="decimal-pad"
        returnKeyType="done"
        onSubmitEditing={() => void open()}
      />
      <Button title={copy.register.open} size="lg" fullWidth onPress={() => void open()} />
    </View>
  );
}

function SessionSummary({ session }: { session: SquarePosRegisterSession }) {
  return (
    <KeyValueList
      columns={1}
      items={[
        { key: 'opened', label: copy.register.openedAt, value: <Text className="font-sans text-base text-text">{when(session.opened_at)}</Text> },
        { key: 'float', label: copy.register.float, value: <Amount value={session.opening_float} /> },
        { key: 'sales', label: copy.register.cashSales, value: <Amount value={session.cash_sales} /> },
        { key: 'refunds', label: copy.register.cashRefunds, value: <Amount value={session.cash_refunds} /> },
        { key: 'in', label: copy.register.paidIn, value: <Amount value={session.paid_in} /> },
        { key: 'out', label: copy.register.paidOut, value: <Amount value={session.paid_out} /> },
        { key: 'expected', label: copy.register.expected, value: <Amount value={session.expected_cash} strong /> },
      ]}
    />
  );
}

function CloseForm({ register, session }: { register: Register; session: SquarePosRegisterSession }) {
  const counted = usePosUi((state) => state.countedDraft);
  const note = usePosUi((state) => state.closeNote);
  const error = usePosUi((state) => state.errors.counted);
  const ui = usePosUi.getState;

  const close = async () => {
    const amount = parseMinor(counted, session.opening_float.currency);
    if (amount === null) return ui().setError('counted', copy.tender.amountInvalid);
    ui().setError('counted', undefined);
    if (await register.getState().closeRegister(amount, note)) {
      ui().set('countedDraft', '');
      ui().set('closeNote', '');
    }
  };

  return (
    <View className="gap-3">
      <TextField
        label={copy.register.countedLabel}
        surface="raised"
        value={counted}
        error={error}
        onChangeText={(value) => ui().set('countedDraft', value)}
        keyboardType="decimal-pad"
        returnKeyType="next"
      />
      <TextField label={copy.register.noteLabel} hint={copy.register.noteHint} surface="raised" value={note} onChangeText={(value) => ui().set('closeNote', value)} />
      <Button title={copy.register.close} variant="outline" size="lg" fullWidth onPress={() => void close()} />
    </View>
  );
}

function ClosedSummary({ session }: { session: SquarePosRegisterSession }) {
  if (!session.counted_cash || !session.variance) return null;
  return (
    <View className="gap-2">
      <Banner tone="neutral" title={copy.register.closedSummaryTitle} description={copy.register.varianceHint} />
      <KeyValueList
        columns={1}
        items={[
          { key: 'expected', label: copy.register.expected, value: <Amount value={session.expected_cash} /> },
          { key: 'counted', label: copy.register.counted, value: <Amount value={session.counted_cash} /> },
          { key: 'variance', label: copy.register.variance, value: <Amount value={session.variance} strong /> },
        ]}
      />
    </View>
  );
}

/** One cash drawer from opening float to counted close. Expected cash and variance come from the server. */
export function RegisterPanel({ register }: { register: Register }) {
  const registerId = useStore(register, (state) => state.registerId);
  const session = useStore(register, (state) => state.session);
  const error = useStore(register, (state) => state.error);
  const enabled = useStore(register, (state) => capability(state.capabilities, 'register_sessions')?.enabled ?? false);
  const allowed = useStore(register, (state) => state.me?.permissions.includes('register_open_close') ?? false);
  const draft = usePosUi((state) => state.registerDraft);
  const set = usePosUi((state) => state.set);
  const open = session?.status === 'open';

  return (
    <Section aria-labelledby="pos-register" className="gap-4">
      <PanelHeading id="pos-register">{copy.register.heading}</PanelHeading>
      <View className="flex-row items-end gap-2">
        <View className="min-w-0 flex-1">
          <TextField
            label={copy.register.idLabel}
            hint={copy.register.idHint}
            value={draft}
            onChangeText={(value) => set('registerDraft', value)}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
        <Button
          title={copy.register.useRegister}
          variant="outline"
          size="md"
          disabled={!draft.trim() || draft.trim() === registerId}
          onPress={() => void register.getState().selectRegister(draft.trim())}
        />
      </View>
      {error ? <Banner tone="danger" live="alert" title={errorMessage(error.code)} /> : null}
      {!enabled ? <Banner tone="neutral" title={copy.register.notEnabled} /> : null}
      {enabled && !allowed ? <Banner tone="neutral" title={copy.register.noPermission} /> : null}
      {enabled && session && !open ? <ClosedSummary session={session} /> : null}
      {enabled && allowed && !open ? <OpenForm register={register} /> : null}
      {enabled && session && open ? (
        <>
          <Banner tone="success" title={copy.register.openTitle} />
          <SessionSummary session={session} />
          {allowed ? <CloseForm register={register} session={session} /> : null}
        </>
      ) : null}
    </Section>
  );
}
