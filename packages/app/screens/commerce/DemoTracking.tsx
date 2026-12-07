'use client';
'use no memo';
import { useEffect } from 'react';
import { Button, ErrorMessage, Switch, TextField, useInstanceStore, useStore } from '@acme/ui';
import { Link } from '@acme/ui/html';
import { Text, View } from '@acme/ui/tw';
import { contentOrigin } from '../../content/origin';
import { PanelBlock } from './parts';

type Status = { smsAvailable: boolean; verified: boolean; pending: boolean; stages: { label: string; done: boolean }[] };
const path = (receipt: string) => contentOrigin() + '/api/demo-orders/' + encodeURIComponent(receipt);
function useDemoStatus(receipt: string, poll: boolean) {
  const local = useInstanceStore(() => ({ status: null as Status | null, error: '', refresh: 0 }));
  const state = useStore(local);
  useEffect(() => {
    let live = true;
    async function load() {
      try {
        const res = await fetch(path(receipt), { cache: 'no-store' });
        if (!res.ok) throw new Error();
        const status = (await res.json()) as Status;
        if (live) local.setState({ status, error: '' });
      } catch {
        if (live) local.setState({ error: 'Could not load delivery updates.' });
      }
    }
    void load();
    const timer = poll ? setInterval(() => void load(), 30000) : null;
    return () => {
      live = false;
      if (timer) clearInterval(timer);
    };
  }, [local, receipt, poll, state.refresh]);
  return { ...state, reload: () => local.setState((s) => ({ refresh: s.refresh + 1 })) };
}

export function DemoSms({ receipt, onReady }: { receipt: string; onReady: (ready: boolean) => void }) {
  const { status, reload, error: loadError } = useDemoStatus(receipt, false);
  const local = useInstanceStore(() => ({ open: false, codeSent: false, phone: '', code: '', busy: false, error: '', notice: '' }));
  const { open, codeSent, phone, code, busy, error, notice } = useStore(local);
  useEffect(() => {
    onReady(!status?.smsAvailable || status.verified || !(open || status.pending || codeSent));
  }, [status, open, codeSent, onReady]);
  async function submit(intent: string, body: object) {
    if (local.getState().busy) return;
    local.setState({ busy: true, error: '', notice: '' });
    try {
      const res = await fetch(path(receipt), {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-atelier-demo': intent },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const error = (await res.json()) as { error?: string };
        throw new Error(error.error || 'Could not save your text preferences.');
      }
      local.setState({
        codeSent: intent === 'send-code',
        open: intent !== 'stop-texts',
        code: '',
        notice: res.status === 202 ? 'We couldn’t confirm the text went out. If the code arrives, enter it here, or turn off texts to continue.' : '',
      });
      reload();
    } catch (err) {
      local.setState({ error: err instanceof Error ? err.message : 'Try again.' });
    } finally {
      local.setState({ busy: false });
    }
  }
  if (!status?.smsAvailable)
    return <Text className="text-text-secondary">{loadError || 'Follow the simulated delivery on your order receipt.'}</Text>;
  return (
    <View className="gap-3">
      <Switch
        label="Text me real updates for this demo order"
        value={open || status.verified || status.pending}
        disabled={busy}
        onChange={(next) => {
          if (!next) void submit('stop-texts', {});
          else local.setState({ open: true });
        }}
      />
      {open || status.verified || status.pending ? (
        <>
          <Text className="font-sans text-base text-text-secondary">
            Optional. Atelier sends one verification code and up to three simulated delivery updates per demo order. Message and data rates may apply. Reply HELP for help or STOP to opt out.
          </Text>
          <View className="flex-row flex-wrap gap-x-4 gap-y-2">
            <Link href={contentOrigin() + '/legal/privacy'} className="text-sm text-accent underline">Privacy policy</Link>
            <Link href={contentOrigin() + '/legal/terms'} className="text-sm text-accent underline">SMS terms</Link>
            <Link href={contentOrigin() + '/legal/terms#policy-contact'} className="text-sm text-accent underline">Contact Atelier</Link>
          </View>
          {status.verified ? (
            <Text accessibilityLiveRegion="polite">Your number is verified for this order.</Text>
          ) : status.pending || codeSent ? (
            <>
              <TextField
                label="Six-digit verification code"
                value={code}
                keyboardType="number-pad"
                maxLength={6}
                onChangeText={(code: string) => local.setState({ code })}
              />
              <Button
                title="Verify number"
                loading={busy}
                disabled={busy || code.length !== 6}
                onPress={() => void submit('verify-code', { code })}
              />
            </>
          ) : (
            <>
              <TextField
                label="US mobile number"
                value={phone}
                keyboardType="phone-pad"
                autoComplete="tel"
                onChangeText={(phone: string) => local.setState({ phone })}
              />
              <Button
                title="Send verification code"
                loading={busy}
                disabled={busy || !phone.trim()}
                onPress={() => void submit('send-code', { phone, consent: true })}
              />
            </>
          )}
        </>
      ) : null}
      {notice ? <Text accessibilityLiveRegion="polite" className="text-text-secondary">{notice}</Text> : null}
      <ErrorMessage message={error || undefined} />
    </View>
  );
}

export function DemoTracking({ receipt }: { receipt: string }) {
  const { status, error, reload } = useDemoStatus(receipt.replace(/^order-/, ''), true);
  return (
    <PanelBlock
      id="demo-tracking"
      heading="Demo delivery"
      body="Your order is processed now, on its way after five minutes and delivered after ten. Nothing ships."
    >
      {status?.stages.map((stage) => (
        <Text key={stage.label} className="font-sans text-base text-text">
          {stage.label} · {stage.done ? 'Complete' : 'Upcoming'}
        </Text>
      ))}
      {error ? <Button title="Refresh tracking" variant="outline" onPress={reload} /> : null}
    </PanelBlock>
  );
}
