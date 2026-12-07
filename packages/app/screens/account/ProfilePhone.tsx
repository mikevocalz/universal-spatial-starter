'use client';
import { useEffect } from 'react';
import { ErrorMessage, TextField, useInstanceStore, useStore } from '@acme/ui';
import { P, View } from '@acme/ui/tw';
import { payloadTransport } from '../../account/auth-client';
import { profilePhoneCopy } from '../../copy/account-localized';
import type { WebLanguage } from '../../copy/web-language';
import { ActionButton, LiveStatus } from './parts';

type State = { saved: string; value: string; ready: boolean; busy: boolean; error?: 'invalid' | 'loadError' | 'saveError' | undefined; notice?: 'saved' | 'removed' | undefined };
class InvalidPhone extends Error {}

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
  if (response.status === 400 && typeof body.error === 'string') throw new InvalidPhone();
  if (!response.ok || (body.profilePhone !== null && typeof body.profilePhone !== 'string')) {
    throw new Error(write ? 'Couldn’t save your phone number. Try again.' : 'Couldn’t load your phone number.');
  }
  return body.profilePhone ?? '';
}

export function ProfilePhone({ language = 'en' }: { language?: WebLanguage } = {}) {
  const copy = profilePhoneCopy(language);
  const store = useInstanceStore<State>(() => ({ saved: '', value: '', ready: false, busy: false }));
  const { saved, value, ready, busy, error, notice } = useStore(store);
  useEffect(() => {
    const controller = new AbortController();
    void requestPhone(controller.signal).then(
        (phone) => { if (!controller.signal.aborted) store.setState({ saved: phone, value: phone, ready: true }); },
        () => { if (!controller.signal.aborted) store.setState({ error: 'loadError' }); },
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
      store.setState({ saved: phone, value: phone, notice: phone ? 'saved' : 'removed' });
    } catch (error) {
      store.setState({ error: error instanceof InvalidPhone ? 'invalid' : 'saveError' });
    } finally {
      clearTimeout(timer);
      store.setState({ busy: false });
    }
  };
  return (
    <View {...(language === 'es' ? { lang: language } : {})} className="gap-3 border-t border-border pt-4">
      <TextField
        surface="raised"
        label={copy.label}
        value={value}
        onChangeText={(next) => store.setState({ value: next, error: undefined, notice: undefined })}
        hint={copy.profileHint}
        keyboardType="phone-pad"
        textContentType="telephoneNumber"
        maxLength={40}
        editable={ready && !busy}
        onSubmitEditing={() => void save()}
      />
      <ActionButton title={copy.save} onPress={() => void save()} loading={busy} disabled={!ready || busy || saved === value} />
      <ErrorMessage message={error ? copy[error] : undefined} />
      <LiveStatus>{notice ? <P className="my-0 font-sans text-sm text-text-muted">{copy[notice]}</P> : null}</LiveStatus>
    </View>
  );
}
