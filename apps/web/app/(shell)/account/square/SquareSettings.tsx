'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Button, Card, Checkbox, Heading, LinkButton, ErrorMessage } from '@acme/ui';
import { ConfirmDestructive } from '@acme/ui/ConfirmDestructive';
import { View, Text } from '@acme/ui/tw';
import { changeConnection, getOrganizations, getSnapshot, startConnection, type SquareOrganizations, type SquareSnapshot } from './api';

const labels: Record<SquareSnapshot['status']['status'], string> = {
  not_connected: 'Not connected', valid: 'Connected', expired: 'Expired', revoked: 'Revoked',
  disconnected: 'Disconnected', unknown: 'Status unavailable', reauthorization_required: 'Reconnect required',
};
const basicScope = 'MERCHANT_PROFILE_READ';
const storageKey = 'square-selected-business';
function message(error: unknown) {
  return error instanceof Error ? error.message : 'Square could not complete the request.';
}

export function SquareAccountEntry() {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    void getOrganizations(abort.signal).then((result) => {
      if (!abort.signal.aborted) setVisible(result.organizations.length > 0);
    }).catch(() => {});
    return () => abort.abort();
  }, []);
  return visible ? (
    <View className="mx-auto w-full max-w-3xl gap-2 px-4 pb-6">
      <Card surface="page">
        <Heading level={2} size="title">Business integrations</Heading>
        <Text className="text-text-muted">Manage your Square Sandbox merchant connection.</Text>
        <LinkButton title="Square settings" href="/account/square" />
      </Card>
    </View>
  ) : null;
}

export function SquareSettings() {
  const params = useSearchParams();
  const outcome = params.get('square');
  const [access, setAccess] = useState<SquareOrganizations>();
  const [selected, setSelected] = useState('');
  const [snapshot, setSnapshot] = useState<{ id: string; value: SquareSnapshot }>();
  const [scopes, setScopes] = useState<string[]>([basicScope]);
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const abort = new AbortController();
    void getOrganizations(abort.signal).then((result) => {
      if (abort.signal.aborted) return;
      setAccess(result);
      let previous = '';
      try { previous = sessionStorage.getItem(storageKey) ?? ''; } catch { /* optional UI preference */ }
      setSelected(result.organizations.some((org) => org.id === previous) ? previous : result.organizations[0]?.id ?? '');
    }).catch((cause: unknown) => { if (!abort.signal.aborted) setError(message(cause)); });
    return () => abort.abort();
  }, []);
  useEffect(() => {
    if (!selected) return;
    const abort = new AbortController();
    void getSnapshot(selected, abort.signal).then((value) => {
      if (abort.signal.aborted) return;
      setSnapshot({ id: selected, value });
      setScopes([basicScope, ...value.status.scopes.filter((scope) => scope !== basicScope)]);
    }).catch((cause: unknown) => { if (!abort.signal.aborted) setError(message(cause)); });
    return () => abort.abort();
  }, [selected, revision]);

  const current = snapshot?.id === selected ? snapshot.value : undefined;
  const org = access?.organizations.find((item) => item.id === selected);
  const allowed = access?.allowedScopes ?? [];
  const connected = current?.status.status === 'valid';
  const hasGrant = current !== undefined && !['not_connected', 'disconnected', 'revoked'].includes(current.status.status);
  const locked = busy || confirm || !current;
  function choose(id: string) {
    setError(undefined);
    setSnapshot(undefined);
    setSelected(id);
    try { sessionStorage.setItem(storageKey, id); } catch { /* optional UI preference */ }
  }
  async function connect() {
    if (!org || locked) return;
    setBusy(true); setError(undefined);
    try {
      const destination = await startConnection(org.id, scopes.filter((scope) => allowed.includes(scope)));
      window.location.assign(destination);
    } catch (cause) { setError(message(cause)); setBusy(false); }
  }
  async function mutate(action: 'refresh' | 'disconnect') {
    if (!org || busy) return;
    setBusy(true); setError(undefined);
    try {
      await changeConnection(action, org.id);
      setSnapshot(undefined);
      setRevision((value) => value + 1);
    } catch (cause) {
      if (action === 'disconnect') throw cause;
      setError(message(cause));
    } finally { setBusy(false); }
  }

  return (
    <View className="mx-auto w-full max-w-3xl gap-5 p-4 md:p-8">
      <Heading>Square merchant connection</Heading>
      <Text className="text-text-muted">Sandbox only. Connect an authorized business, not your personal login. Payment and merchant access tokens stay on the server.</Text>
      <LinkButton title="Back to account" href="/account" />
      {outcome === 'connected' ? <Text accessibilityLiveRegion="polite">Square authorization returned successfully. Check the connection below.</Text> : null}
      {outcome === 'denied' || outcome === 'failed' ? <Text accessibilityLiveRegion="polite">Authorization was not completed. You can try again.</Text> : null}
      <ErrorMessage message={error} />
      {!access && !error ? <Text accessibilityLiveRegion="polite">Checking business permissions…</Text> : null}
      {access && !access.organizations.length ? <Text>No businesses are assigned to you for Square management. Contact your business administrator.</Text> : null}
      {org ? <>
        <Card surface="page">
          <Heading level={2} size="title">Business</Heading>
          <View className="gap-2">
            {access?.organizations.map((item) => <Button key={item.id} title={item.name + (selected === item.id ? ' (selected)' : '')} variant={selected === item.id ? 'primary' : 'outline'} disabled={busy || confirm || selected === item.id} onPress={() => choose(item.id)} />)}
          </View>
        </Card>
        <Card surface="page">
          <Heading level={2} size="title">Connection</Heading>
          <Text accessibilityLiveRegion="polite">{current ? labels[current.status.status] : 'Checking connection…'}</Text>
          {current?.status.merchantId ? <Text>Merchant: {current.merchant?.business_name ?? current.status.merchantId}</Text> : null}
          {current?.status.expiresAt ? <Text>Token expiry: {new Date(current.status.expiresAt).toLocaleString()}</Text> : null}
          {current?.status.refreshedAt ? <Text>Last renewal: {new Date(current.status.refreshedAt).toLocaleString()}</Text> : null}
          {current?.status.scopes.length ? <Text>Granted permissions: {current.status.scopes.join(', ')}</Text> : null}
          {current?.detailsUnavailable ? <Text>Merchant details are temporarily unavailable. Refresh the connection to try again.</Text> : null}
          {current?.locations ? <View className="gap-2"><Heading level={3} size="title">Locations</Heading>
            {current.locations.length ? current.locations.map((location) => <Text key={location.id}>{location.name ?? location.id} {location.status ?? ''}</Text>) : <Text>No locations returned.</Text>}
          </View> : null}
          <Button title="Check connection" variant="outline" disabled={busy || confirm} onPress={() => { setError(undefined); setSnapshot(undefined); setRevision((value) => value + 1); }} />
        </Card>
        <Card surface="page">
          <Heading level={2} size="title">Requested permissions</Heading>
          <Text>Existing permissions remain granted on reconnect. Disconnect first to remove them.</Text>
          <View className="gap-3">
            {allowed.map((scope) => <Checkbox key={scope} label={scope} checked={scopes.includes(scope)} disabled={locked || scope === basicScope || (current?.status.scopes.includes(scope) ?? false)} onChange={(checked: boolean) => setScopes((previous) => checked ? [...new Set([...previous, scope])] : previous.filter((value) => value !== scope))} />)}
          </View>
          <View className="flex-row flex-wrap gap-3">
            <Button title={hasGrant ? 'Reconnect / change permissions' : 'Connect Square'} disabled={locked} onPress={() => void connect()} />
            {hasGrant ? <Button title="Renew now" variant="outline" disabled={locked} onPress={() => void mutate('refresh')} /> : null}
            {hasGrant || connected ? <Button title="Disconnect" variant="outline" disabled={locked} onPress={() => setConfirm(true)} /> : null}
          </View>
        </Card>
        <ConfirmDestructive open={confirm} title={'Disconnect ' + org.name + '?'} consequences={['Revoke the business grant with Square.', 'Remove stored credentials and stop automatic renewal.']} confirmText="DISCONNECT" confirmLabel="Disconnect Square" onClose={() => setConfirm(false)} onConfirm={() => mutate('disconnect')} />
      </> : null}
    </View>
  );
}
