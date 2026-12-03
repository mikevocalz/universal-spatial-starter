'use client';
import { Link } from 'solito/link';
import { useRouter } from 'solito/navigation';
import { PremiumGate } from '@acme/entitlements/react';
import { useInstanceStore, useStore } from '@acme/ui';
import { Pressable, Text, View } from '@acme/ui/tw';
import { exportsCopy as copy } from '../copy/exports';
import { entryPath } from '../navigation/registry';
import { ActionButton, LiveStatus } from '../screens/account/parts';
import type { ExportFailure, ExportResolution, ExportResult } from './client';
import { saveExport } from './save';
import { LINK_TEXT } from '@acme/ui/control-look';

type Status = { readonly kind: 'idle' } | { readonly kind: 'working'; readonly resolution: ExportResolution } | { readonly kind: 'saved' } | { readonly kind: 'cancelled' } | { readonly kind: 'failed'; readonly failure: ExportFailure | 'save' };

/**
 * Standard and high-resolution downloads of a design. The standard one is
 * open to every signed-in customer; the high-resolution button sits in a
 * PremiumGate for `hires-export`, and the server checks the entitlement
 * again before it renders anything (packages/payload/src/exports).
 */
export function ExportPanel({ run, disabled = false, note }: { run: (resolution: ExportResolution) => Promise<ExportResult>; disabled?: boolean; note?: string }) {
  const router = useRouter();
  const store = useInstanceStore<{ status: Status }>(() => ({ status: { kind: 'idle' } }));
  const status = useStore(store, (s) => s.status);
  const busy = status.kind === 'working';

  const start = async (resolution: ExportResolution) => {
    if (store.getState().status.kind === 'working' || disabled) return;
    store.setState({ status: { kind: 'working', resolution } });
    let result: ExportResult;
    try {
      result = await run(resolution);
    } catch {
      return store.setState({ status: { kind: 'failed', failure: 'offline' } });
    }
    if (!result.ok) return store.setState({ status: { kind: 'failed', failure: result.failure } });
    try {
      const kept = await saveExport(result.bytes, result.fileName);
      store.setState({ status: { kind: kept ? 'saved' : 'cancelled' } });
    } catch {
      store.setState({ status: { kind: 'failed', failure: 'save' } });
    }
  };

  return (
    <View className="gap-4">
      {note ? <Text className="font-sans text-sm text-text-muted">{note}</Text> : null}
      <View className="gap-2">
        <ActionButton look="secondary" title={busy && status.resolution === 'standard' ? copy.working : copy.standard} loading={busy && status.resolution === 'standard'} disabled={disabled || busy} onPress={() => void start('standard')} />
        <Text className="font-sans text-sm text-text-muted">{copy.standardHint}</Text>
      </View>
      <PremiumGate
        entitlement="studio_plus"
        feature="hires-export"
        onOpenPlans={() => router.push(entryPath('account-membership-plans'))}
        pending={<Text className="font-sans text-sm text-text-muted">{copy.checking}</Text>}
        locked={({ verifying, openPaywall }) => (
          <Pressable role="button" onPress={verifying ? undefined : openPaywall} aria-disabled={verifying} className="min-h-11 justify-center self-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <Text className={`font-sans text-sm font-semibold ${LINK_TEXT}`}>{verifying ? copy.checking : copy.highLocked}</Text>
          </Pressable>
        )}
      >
        <View className="gap-2">
          <ActionButton look="secondary" title={busy && status.resolution === 'high' ? copy.working : copy.high} loading={busy && status.resolution === 'high'} disabled={disabled || busy} onPress={() => void start('high')} />
          <Text className="font-sans text-sm text-text-muted">{copy.highHint}</Text>
        </View>
      </PremiumGate>
      <LiveStatus>
        {status.kind === 'saved' ? <Text className="font-sans text-sm text-text">{copy.saved}</Text> : null}
        {status.kind === 'cancelled' ? <Text className="font-sans text-sm text-text-muted">{copy.cancelled}</Text> : null}
        {status.kind === 'failed' ? (
          <View className="flex-row flex-wrap items-center gap-3">
            <Text className="font-sans text-sm text-danger">{copy.failed[status.failure]}</Text>
            {status.failure === 'signed-out' ? (
              <Link href={entryPath('sign-in')}>
                <Text className={`font-sans text-sm font-semibold ${LINK_TEXT}`}>{copy.signIn}</Text>
              </Link>
            ) : null}
          </View>
        ) : null}
      </LiveStatus>
    </View>
  );
}
