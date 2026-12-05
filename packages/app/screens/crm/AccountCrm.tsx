'use client';
import { useEffect } from 'react';
import { Link } from 'solito/link';
import { ErrorMessage, Switch } from '@acme/ui';
import { Text, View } from '@acme/ui/tw';
import { crmCopy, marketingCopy } from '../../copy/crm';
import { fetchMe, setMarketingChoice } from '../../crm/api';
import { opensCrm } from '../../crm/model';
import { CONSENT_CHANNELS, type Communication, type ConsentChannel } from '../../crm/types';
import { entryPath } from '../../navigation/registry';
import { ActionButton, AuthSection, LiveStatus } from '../account/parts';
import { useFields } from '../inbox/local-state';
import { formatWhen } from '../inbox/parts';

type Me = { id: string; role: string | undefined; communication: Communication };
type Fields = { me: Me | undefined; failed: boolean; saving: boolean; error: string | undefined; attempt: number };

const ROW =
  'min-h-14 justify-center gap-0.5 rounded-media border border-border bg-surface-raised px-4 py-3 hover:bg-surface-sunken in-focus-visible:outline-2 in-focus-visible:-outline-offset-2 in-focus-visible:outline-focus';

/** Staff: the way in to customer records. */
function CustomersRow() {
  return (
    <Link href={entryPath('crm-customers')}>
      <View className={ROW}>
        <Text className="font-sans text-base font-semibold text-text">{crmCopy.accountRow}</Text>
        <Text className="font-sans text-sm text-text-muted">{crmCopy.accountRowNote}</Text>
      </View>
    </Link>
  );
}

/**
 * The customer's marketing choices (Payload `users.communication`). Only the
 * customer can change them; Payload stamps and audits each change. Every
 * switch shows what the server answered: a refused save leaves it as it was.
 */
function MarketingChoices({ me, saving, error, change }: { me: Me; saving: boolean; error: string | undefined; change: (channel: ConsentChannel, value: boolean) => void }) {
  const { communication } = me;
  return (
    <AuthSection id="account-marketing" heading={marketingCopy.heading} body={marketingCopy.body}>
      <View className="gap-4">
        {CONSENT_CHANNELS.map((channel) => (
          <Switch key={channel} label={marketingCopy[channel]} value={communication[channel]} disabled={saving} onChange={(next) => change(channel, next)} />
        ))}
      </View>
      {communication.consentUpdatedAt ? <Text className="font-sans text-sm text-text-muted">{marketingCopy.updated(formatWhen(communication.consentUpdatedAt))}</Text> : null}
      <LiveStatus>
        <ErrorMessage message={error} />
      </LiveStatus>
    </AuthSection>
  );
}

/**
 * Account, signed in: a customer's marketing choices, or for staff a link to
 * customer records. Reads `users/me` once; shows nothing until it answers.
 */
export function AccountCrmSection() {
  const [{ me, failed, saving, error, attempt }, set] = useFields<Fields>(() => ({ me: undefined, failed: false, saving: false, error: undefined, attempt: 0 }));
  useEffect(() => {
    let live = true;
    fetchMe()
      .then((found) => {
        if (!live) return;
        set('me', found);
        set('failed', false);
      })
      .catch(() => live && set('failed', true));
    return () => {
      live = false;
    };
  }, [attempt, set]);

  const change = async (channel: ConsentChannel, value: boolean) => {
    if (me === undefined) return;
    set('saving', true);
    set('error', undefined);
    try {
      const communication = await setMarketingChoice(me.id, channel, value);
      set('me', { ...me, communication });
    } catch {
      set('error', marketingCopy.saveFailed);
    } finally {
      set('saving', false);
    }
  };

  if (failed) {
    return (
      <AuthSection id="account-marketing" heading={marketingCopy.heading}>
        <Text className="font-sans text-base text-text">{marketingCopy.unavailable}</Text>
        <View className="self-start">
          <ActionButton look="secondary" title={marketingCopy.retry} onPress={() => set('attempt', (n) => n + 1)} />
        </View>
      </AuthSection>
    );
  }
  if (me === undefined) return null;
  if (opensCrm(me.role)) return <CustomersRow />;
  if (me.role !== 'customer') return null;
  return <MarketingChoices me={me} saving={saving} error={error} change={(channel, next) => void change(channel, next)} />;
}
