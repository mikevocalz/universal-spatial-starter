'use client';
import { useEffect } from 'react';
import type { Rewards } from '@acme/auth';
import { ErrorMessage, Switch, useInstanceStore, useStore } from '@acme/ui';
import { P, Text, View } from '@acme/ui/tw';
import { rewardsCopy as copy } from '../../copy/rewards';
import { commerceSession } from '../../storefront/commerce-session';
import { ActionButton, AuthSection, LiveStatus } from './parts';

type Load = { kind: 'loading' } | { kind: 'ready'; rewards: Rewards } | { kind: 'none' } | { kind: 'unavailable' };
type State = { load: Load; saving: boolean; confirmLeave: boolean; error: string | undefined; version: number };

/**
 * The signed-in customer's rewards at this store, read from Medusa
 * (GET /store/identity/loyalty). Every change is followed by a fresh read,
 * so the balance and history shown are always the ledger's.
 */
function useRewards() {
  const store = useInstanceStore<State>(() => ({ load: { kind: 'loading' }, saving: false, confirmLeave: false, error: undefined, version: 0 }));
  const state = useStore(store);
  useEffect(() => {
    let live = true;
    void commerceSession()
      .rewards()
      .then((result) => {
        if (!live) return;
        store.setState({ load: !result.ok ? { kind: 'unavailable' } : result.data === null ? { kind: 'none' } : { kind: 'ready', rewards: result.data } });
      });
    return () => {
      live = false;
    };
  }, [store, state.version]);
  const run = async (action: () => Promise<{ ok: boolean }>) => {
    store.setState({ saving: true, error: undefined });
    const result = await action();
    store.setState((s) => (result.ok ? { saving: false, confirmLeave: false, version: s.version + 1 } : { saving: false, error: copy.saveFailed }));
  };
  const retry = () => store.setState((s) => ({ load: { kind: 'loading' }, version: s.version + 1 }));
  const setConfirmLeave = (confirmLeave: boolean) => store.setState({ confirmLeave });
  return { ...state, run, retry, setConfirmLeave };
}

/** Account: points balance, tier, recent activity, joining and leaving, and the marketing opt-in. Render only while signed in. */
export function RewardsSection() {
  const { load, saving, confirmLeave, error, run, retry, setConfirmLeave } = useRewards();
  if (load.kind === 'none') return null;
  return (
    <AuthSection id="account-rewards" heading={copy.heading} body={copy.body}>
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
        <RewardsBody
          rewards={load.rewards}
          saving={saving}
          confirmLeave={confirmLeave}
          onJoin={() => void run(() => commerceSession().rewardsMembership(true))}
          onLeave={() => void run(() => commerceSession().rewardsMembership(false))}
          onConfirmLeave={setConfirmLeave}
          onMarketing={(next) => void run(() => commerceSession().marketingConsent(next))}
        />
      )}
      <LiveStatus>
        <ErrorMessage message={error} />
      </LiveStatus>
    </AuthSection>
  );
}

function RewardsBody({
  rewards,
  saving,
  confirmLeave,
  onJoin,
  onLeave,
  onConfirmLeave,
  onMarketing,
}: {
  rewards: Rewards;
  saving: boolean;
  confirmLeave: boolean;
  onJoin: () => void;
  onLeave: () => void;
  onConfirmLeave: (next: boolean) => void;
  onMarketing: (next: boolean) => void;
}) {
  const { account, program } = rewards;
  const member = account.membership.status === 'active';
  return (
    <View className="gap-4">
      {member ? (
        <View className="gap-1">
          <Text className="font-sans text-sm text-text-muted">{copy.balanceLabel}</Text>
          <Text className="font-sans text-2xl text-text">{copy.balance(account.balance)}</Text>
          {account.tier ? <Text className="font-sans text-sm text-text">{copy.tier(account.tier)}</Text> : null}
          {account.next_tier ? <Text className="font-sans text-sm text-text-muted">{copy.nextTier(account.next_tier.points_needed, account.next_tier.code)}</Text> : null}
          {account.expiring ? <Text className="font-sans text-sm text-text-muted">{copy.expiring(account.expiring.points, account.expiring.expires_at)}</Text> : null}
        </View>
      ) : (
        <View className="gap-3">
          <Text className="font-sans text-base text-text">
            {account.membership.status === 'cancelled' ? copy.rejoinBody : copy.joinBody(program.points_per_unit, program.currency_code)}
          </Text>
          <View className="self-start">
            <ActionButton title={copy.join} onPress={onJoin} loading={saving} disabled={saving} />
          </View>
        </View>
      )}
      {member ? (
        <View className="gap-2">
          <Text accessibilityRole="header" className="font-sans text-base text-text">
            {copy.historyHeading}
          </Text>
          {account.history.length === 0 ? (
            <Text className="font-sans text-sm text-text-muted">{copy.historyEmpty}</Text>
          ) : (
            account.history.slice(0, 10).map((entry) => (
              <View key={entry.id} className="flex-row justify-between gap-3">
                <Text className="flex-1 font-sans text-sm text-text">{copy.entry(entry)}</Text>
                <Text className="font-sans text-sm text-text-muted">{copy.entryDate(entry.occurred_at)}</Text>
              </View>
            ))
          )}
        </View>
      ) : null}
      <View className="gap-2">
        <Switch label={copy.marketing} value={rewards.marketing_consent === 'opted_in'} disabled={saving} onChange={onMarketing} />
        <Text className="font-sans text-sm text-text-muted">{copy.marketingNote}</Text>
      </View>
      {member ? (
        confirmLeave ? (
          <View className="gap-3">
            <Text className="font-sans text-base text-text">{copy.leaveConfirm(account.balance)}</Text>
            <View className="flex-row flex-wrap gap-3">
              <ActionButton look="secondary" title={copy.leaveKeep} onPress={() => onConfirmLeave(false)} disabled={saving} />
              <ActionButton look="secondary" title={copy.leaveConfirmAction} onPress={onLeave} loading={saving} disabled={saving} />
            </View>
          </View>
        ) : (
          <View className="self-start">
            <ActionButton look="secondary" title={copy.leave} onPress={() => onConfirmLeave(true)} disabled={saving} />
          </View>
        )
      ) : null}
    </View>
  );
}
