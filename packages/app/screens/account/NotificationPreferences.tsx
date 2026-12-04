'use client';
import { useEffect } from 'react';
import type { NotificationPreferenceChange, NotificationPreferences as Preferences } from '@acme/auth';
import { ErrorMessage, Switch, useInstanceStore, useStore } from '@acme/ui';
import { P, Text, View } from '@acme/ui/tw';
import { notificationPreferencesCopy as copy } from '../../copy/notifications';
import { commerceSession } from '../../storefront/commerce-session';
import { ActionButton, AuthSection, LiveStatus } from './parts';

type Load = { kind: 'loading' } | { kind: 'ready'; preferences: Preferences } | { kind: 'unavailable' };
type State = { load: Load; saving: boolean; error: string | undefined; version: number };

/**
 * The signed-in customer's order update choices, read from and written to
 * Medusa (GET/POST /store/identity/notification-preferences). Every switch
 * shows what Medusa answered, never a guess: a refused save puts it back.
 */
function usePreferences() {
  const store = useInstanceStore<State>(() => ({ load: { kind: 'loading' }, saving: false, error: undefined, version: 0 }));
  const state = useStore(store);
  useEffect(() => {
    let live = true;
    void commerceSession()
      .notificationPreferences()
      .then((result) => {
        if (live) store.setState({ load: result.ok ? { kind: 'ready', preferences: result.data } : { kind: 'unavailable' } });
      });
    return () => {
      live = false;
    };
  }, [store, state.version]);
  const change = async (next: NotificationPreferenceChange) => {
    store.setState({ saving: true, error: undefined });
    const result = await commerceSession().notificationPreferences(next);
    store.setState(result.ok ? { saving: false, load: { kind: 'ready', preferences: result.data } } : { saving: false, error: copy.saveFailed });
  };
  const retry = () => store.setState((s) => ({ load: { kind: 'loading' }, version: s.version + 1 }));
  return { ...state, change, retry };
}

function SmsNote({ sms }: { sms: Preferences['sms'] }) {
  if (sms.stopped) return <Text className="font-sans text-sm text-text">{copy.smsStopped}</Text>;
  if (!sms.verified) return <Text className="font-sans text-sm text-text-muted">{copy.smsNeedsPhone}</Text>;
  return (
    <View className="gap-1">
      {sms.enabled && sms.phone ? <Text className="font-sans text-sm text-text-muted">{copy.smsTo(sms.phone)}</Text> : null}
      <Text className="font-sans text-sm text-text-muted">{copy.smsTerms}</Text>
    </View>
  );
}

/** Account: email, push and text message switches. Render only while signed in. */
export function NotificationPreferencesSection() {
  const { load, saving, error, change, retry } = usePreferences();
  return (
    <AuthSection id="account-order-updates" heading={copy.heading} body={copy.body}>
      {load.kind === 'loading' ? (
        <P className="my-0 font-sans text-base text-text-muted">{copy.loading}</P>
      ) : load.kind === 'unavailable' ? (
        <View className="gap-3">
          <Text className="font-sans text-base text-text">{copy.unavailable}</Text>
          <View className="self-start">
            <ActionButton look="secondary" title={copy.retry} onPress={retry} />
          </View>
        </View>
      ) : (
        <View className="gap-4">
          <Switch label={copy.email} value={load.preferences.email} disabled={saving} onChange={(next) => void change({ email: next })} />
          <Switch label={copy.push} value={load.preferences.push} disabled={saving} onChange={(next) => void change({ push: next })} />
          <View className="gap-2">
            <Switch
              label={copy.sms}
              value={load.preferences.sms.enabled}
              disabled={saving || (!load.preferences.sms.enabled && (!load.preferences.sms.verified || load.preferences.sms.stopped))}
              onChange={(next) => void change({ sms: next })}
            />
            <SmsNote sms={load.preferences.sms} />
          </View>
        </View>
      )}
      <LiveStatus>
        <ErrorMessage message={error} />
      </LiveStatus>
    </AuthSection>
  );
}

/**
 * Checkout: the text-message opt-in, shown only when it can be turned on
 * (a verified number that has not replied STOP). Turning it on records
 * consent for this account, so it covers this order and later ones.
 */
export default function CheckoutSmsOptIn() {
  const { load, saving, error, change } = usePreferences();
  if (load.kind !== 'ready') return null;
  const { sms } = load.preferences;
  if (!sms.verified || sms.stopped) return null;
  return (
    <View className="gap-2">
      <Switch label={copy.checkoutSms} value={sms.enabled} disabled={saving} onChange={(next) => void change({ sms: next })} />
      <Text className="font-sans text-sm text-text-muted">{sms.enabled && sms.phone ? `${copy.smsTo(sms.phone)} ${copy.smsTerms}` : copy.smsTerms}</Text>
      <ErrorMessage message={error} />
    </View>
  );
}
