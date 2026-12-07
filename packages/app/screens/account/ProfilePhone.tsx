'use client';
import { useEffect } from 'react';
import { ErrorMessage, TextField, useInstanceStore, useStore } from '@acme/ui';
import { P, View } from '@acme/ui/tw';
import { payloadTransport } from '../../account/auth-client';
import { ActionButton, LiveStatus } from './parts';

type State = { saved: string; value: string; ready: boolean; busy: boolean; error?: string | undefined; notice?: string | undefined };

async function requestPhone(signal: AbortSignal, value?: string): Promise<string> {
  const transport = payloadTransport();
  const write = value !== undefined;
  const response = await fetch(transport.baseUrl + '/payload-api/users/profile-phone', {
    method: write ? 'PATCH' : 'GET',
    credentials: transport.credentials,
    headers: { ...(await transport.headers?.()), ...(write ? { 'Content-Type': 'application/json' } : {}) },
    signal,
    ...(write ? { body: JSON.stringify({ profilePhone: value }) } : {}),
  });
  const body = await response.json() as { profilePhone?: unknown; error?: unknown };
  if (response.status === 400 && typeof body.error === 'string') throw new Error(body.error);
  if (!response.ok || (body.profilePhone !== null && typeof body.profilePhone !== 'string')) {
    throw new Error(write ? 'Couldn’t save your phone number. Try again.' : 'Couldn’t load your phone number.');
  }
  return body.profilePhone ?? '';
}

export function ProfilePhone() {
  const store = useInstanceStore<State>(() => ({ saved: '', value: '', ready: false, busy: false }));
  const { saved, value, ready, busy, error, notice } = useStore(store);
  useEffect(() => {
    const controller = new AbortController();
    void requestPhone(controller.signal).then(
        (phone) => { if (!controller.signal.aborted) store.setState({ saved: phone, value: phone, ready: true }); },
        () => { if (!controller.signal.aborted) store.setState({ error: 'Couldn’t load your phone number. Reload Profile to try again.' }); },
    );
    return () => controller.abort();
  }, [store]);
  const save = async () => {
    const state = store.getState();
    if (!state.ready || state.busy || state.value === state.saved) return;
    store.setState({ busy: true, error: undefined, notice: undefined });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const phone = await requestPhone(controller.signal, state.value);
      store.setState({ saved: phone, value: phone, notice: phone ? 'Phone number saved.' : 'Phone number removed.' });
    } catch (error) {
      store.setState({ error: error instanceof Error && error.constructor === Error ? error.message : 'Couldn’t save your phone number. Try again.' });
    } finally {
      clearTimeout(timer);
      store.setState({ busy: false });
    }
  };
  return (
    <View className="gap-3 border-t border-border pt-4">
      <TextField
        surface="raised"
        label="Phone number (optional)"
        value={value}
        onChangeText={(next) => store.setState({ value: next, error: undefined, notice: undefined })}
        hint="Private to your profile. Adding a number doesn’t sign you up for texts. Clear it to remove it."
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        maxLength={40}
        editable={ready && !busy}
        onSubmitEditing={() => void save()}
      />
      <ActionButton title="Save phone number" onPress={() => void save()} loading={busy} disabled={!ready || busy || saved === value} />
      <ErrorMessage message={error} />
      <LiveStatus>{notice ? <P className="my-0 font-sans text-sm text-text-muted">{notice}</P> : null}</LiveStatus>
    </View>
  );
}
