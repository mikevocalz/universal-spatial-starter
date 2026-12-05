'use client';
import { useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'next/navigation';
import { Badge, Banner, Button, Card, Checkbox, ErrorMessage, Heading, KeyValueList, LinkButton, LoadingSkeleton, Timestamp } from '@acme/ui';
import type { ConfirmDestructive as ConfirmDestructiveType } from '@acme/ui/ConfirmDestructive';
import { View, Text } from '@acme/ui/tw';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import {
  createSquareSettingsApi, hasSquareGrant, initialSquareSettings, isSquareScopeLocked, RENEWAL_LABEL, renewalKind, scopeRows,
  squareSettingsActions, STATUS_LABEL, type SelectionMemory, type SquareSnapshot,
} from '@acme/payload/square/settings';

interface DisconnectDialogState {
  Component?: typeof ConfirmDestructiveType;
  loading: boolean;
  error?: string;
}

const storageKey = 'square-selected-business';
const memory: SelectionMemory = {
  read() {
    try { return sessionStorage.getItem(storageKey) ?? ''; } catch { return ''; }
  },
  write(id) {
    try { sessionStorage.setItem(storageKey, id); } catch { /* optional UI preference */ }
  },
};

const STATUS_TONE: Record<SquareSnapshot['connection']['status'], 'success' | 'danger' | 'neutral' | 'info'> = {
  valid: 'success', not_connected: 'neutral', disconnected: 'neutral', unknown: 'info',
  expired: 'danger', revoked: 'danger', reauthorization_required: 'danger',
};

export function SquareSettings() {
  const params = useSearchParams();
  const outcome = params.get('square');
  const store = useInstanceStore(initialSquareSettings);
  const actions = useMemo(() => squareSettingsActions(store, createSquareSettingsApi(), memory), [store]);
  const { access, selected, snapshot, scopes, error, busy, confirm } = useStore(store);
  const dialogStore = useInstanceStore<DisconnectDialogState>(() => ({ loading: false }));
  const { Component: ConfirmDestructive, loading: dialogLoading, error: dialogError } = useStore(dialogStore);
  const disconnectOpener = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    void actions.load(abort.signal);
    return () => abort.abort();
  }, [actions]);

  const current = snapshot?.id === selected ? snapshot.value : undefined;
  const org = access?.organizations.find((item) => item.id === selected);
  const hasGrant = current !== undefined && hasSquareGrant(current.connection);
  const locked = busy || confirm || dialogLoading || !current;
  const renewal = current?.renewal;
  const rows = scopeRows(access?.allowedScopes ?? [], current);
  const at = (iso: string | null | undefined, label: string, key: string) => iso ? [{ key, label, value: <Timestamp at={new Date(iso)} format="both" /> }] : [];

  async function connect() {
    const destination = await actions.connect();
    if (destination) window.location.assign(destination);
  }

  async function openDisconnect() {
    const before = store.getState();
    if (before.busy || before.confirm || dialogStore.getState().loading ||
        before.snapshot?.id !== before.selected || !hasSquareGrant(before.snapshot.value.connection)) return;

    // Keep the trigger focused while loading so both modal vessels can restore it.
    disconnectOpener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialogStore.getState().Component) {
      dialogStore.setState({ loading: true, error: undefined });
      try {
        // The dialog, compact sheet, typed field and optional Select are not
        // needed to render settings or to load the account entry card.
        const { ConfirmDestructive: Component } = await import('@acme/ui/ConfirmDestructive');
        dialogStore.setState({ Component, loading: false });
      } catch {
        dialogStore.setState({ loading: false, error: 'Couldn’t open the confirmation. Reload this page and try again.' });
        return;
      }
    }

    const after = store.getState();
    if (after.selected === before.selected && !after.busy &&
        after.snapshot?.id === after.selected && hasSquareGrant(after.snapshot.value.connection)) {
      actions.setConfirm(true);
    }
  }

  function closeDisconnect() {
    actions.setConfirm(false);
    const opener = disconnectOpener.current;
    disconnectOpener.current = null;
    // The desktop dialog and compact sheet finish closing in their own effects.
    requestAnimationFrame(() => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    });
  }

  return (
    <View className="mx-auto w-full max-w-3xl gap-5 p-4 md:p-8">
      <View className="gap-1">
        <Heading>Square</Heading>
        <Text className="text-text-muted">Sandbox only. Connect a business you manage, not your personal login. Access tokens stay on the server.</Text>
      </View>
      <LinkButton title="Back to account" href="/account" />
      {outcome === 'connected' ? <Banner tone="success" title="Square authorization returned" description="Check the connection below." /> : null}
      {outcome === 'denied' || outcome === 'failed' ? <Banner tone="danger" title="Authorization was not completed" description="Nothing changed. You can try again." /> : null}
      <ErrorMessage message={error} />
      {!access && !error ? <View accessibilityLabel="Checking business permissions"><LoadingSkeleton variant="card" count={2} /></View> : null}
      {access && !access.organizations.length ? (
        <Banner tone="neutral" title="No business to manage" description="Square is managed by a business owner or admin. Ask your business administrator to add you." />
      ) : null}
      {org ? <>
        {access && access.organizations.length > 1 ? (
          <Card surface="page">
            <Heading level={2} size="title">Business</Heading>
            <View className="flex-row flex-wrap gap-2">
              {access.organizations.map((item) => (
                <Button key={item.id} title={item.name} variant={selected === item.id ? 'solid' : 'outline'}
                  disabled={busy || confirm || dialogLoading || selected === item.id} onPress={() => void actions.choose(item.id)} />
              ))}
            </View>
          </Card>
        ) : null}

        <Card surface="page">
          <View className="flex-row flex-wrap items-center justify-between gap-2">
            <Heading level={2} size="title">Connection</Heading>
            {current ? <Badge label={STATUS_LABEL[current.connection.status]} tone={STATUS_TONE[current.connection.status]} /> : null}
          </View>
          {!current ? <View accessibilityLabel="Checking connection"><LoadingSkeleton variant="line" count={3} /></View> : (
            <KeyValueList items={[
              { key: 'business', label: 'Business', value: current.merchant?.businessName ?? org.name },
              ...(current.connection.merchantId ? [{ key: 'merchant', label: 'Square merchant ID', value: <Text selectable>{current.connection.merchantId}</Text> }] : []),
              { key: 'renewal', label: 'Token renewal', value: RENEWAL_LABEL[renewalKind(current)] },
              ...at(current.connection.expiresAt, 'Token expires', 'expires'),
              ...at(renewal?.lastRenewedAt, 'Last renewed', 'renewed'),
              ...at(renewal?.nextDueAt, 'Next renewal due', 'due'),
              ...at(renewal?.lastFailureAt, 'Last renewal failure', 'failure'),
              ...at(current.checkedAt, 'Checked', 'checked'),
            ]} />
          )}
          {current?.detailsUnavailable ? <Text className="text-text-muted">Square did not return the merchant details. Check the connection to try again.</Text> : null}
          <View className="flex-row flex-wrap gap-3">
            <Button title="Check connection" variant="outline" disabled={busy || confirm || dialogLoading} onPress={() => void actions.check()} />
            {hasGrant ? <Button title="Renew now" variant="outline" disabled={locked} onPress={() => void actions.renew()} /> : null}
          </View>
        </Card>

        {current?.locations ? (
          <Card surface="page">
            <Heading level={2} size="title">Locations</Heading>
            {current.locations.length ? (
              <KeyValueList columns={1} items={current.locations.map((location) => ({
                key: location.id,
                label: location.name ?? 'Unnamed location',
                value: <Text selectable>{[location.id, location.status].filter(Boolean).join(', ')}</Text>,
              }))} />
            ) : <Text className="text-text-muted">Square returned no locations for this business.</Text>}
            <Text className="text-text-muted">Map each location to a stock location in Medusa Admin, under Square sync.</Text>
          </Card>
        ) : null}

        {current ? (
          <Card surface="page">
            <Heading level={2} size="title">Webhooks</Heading>
            <KeyValueList items={[
              { key: 'configured', label: 'Signature verification', value: current.webhook.configured ? 'Set up on this server' : 'Not set up. Revocations from Square are not received.' },
              { key: 'delivery', label: 'Last verified delivery', value: current.webhook.lastVerifiedDeliveryAt ? <Timestamp at={new Date(current.webhook.lastVerifiedDeliveryAt)} format="both" /> : 'None received yet' },
              ...at(current.webhook.lastRevocationAt, 'Last revocation from Square', 'revocation'),
            ]} />
          </Card>
        ) : null}

        {current ? (
          <Card surface="page">
            <Heading level={2} size="title">Server configuration</Heading>
            {current.configurationValid
              ? <Text className="text-text-muted">Square settings valid on this server. Values are never shown here.</Text>
              : <Banner tone="danger" title="Square settings need attention" description="One or more Square settings on this server are missing or invalid. Ask whoever runs the server to check the Square setup." />}
          </Card>
        ) : null}

        <Card surface="page">
          <Heading level={2} size="title">Permissions</Heading>
          <Text className="text-text-muted">Granted permissions stay granted when you reconnect. To remove one, disconnect and connect again.</Text>
          <View className="gap-3">
            {rows.map((row) => (
              <Checkbox key={row.scope} label={row.granted ? `${row.scope} (granted)` : row.scope}
                checked={scopes.includes(row.scope)} disabled={locked || isSquareScopeLocked(current?.connection, row.scope)}
                onChange={(checked: boolean) => actions.toggleScope(row.scope, checked)} />
            ))}
          </View>
          <View className="flex-row flex-wrap gap-3">
            <Button title={hasGrant ? 'Reconnect with these permissions' : 'Connect Square'} disabled={locked} onPress={() => void connect()} />
            {hasGrant ? <Button title="Disconnect" variant="outline" disabled={busy} onPress={() => void openDisconnect()} /> : null}
          </View>
          {dialogLoading ? <Text role="status" className="text-text-muted">Opening confirmation…</Text> : null}
          <ErrorMessage message={dialogError} />
        </Card>

        {confirm && ConfirmDestructive ? (
          <ConfirmDestructive open title={'Disconnect ' + org.name + '?'}
            consequences={['Revoke the business grant with Square.', 'Remove stored credentials and stop automatic renewal.', 'Stop Square sync and POS sales for this business.']}
            confirmText="DISCONNECT" confirmLabel="Disconnect Square" onClose={closeDisconnect} onConfirm={() => actions.disconnect()} />
        ) : null}
      </> : null}
    </View>
  );
}
