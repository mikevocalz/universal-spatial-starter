'use client';
// Integrations > Square in the Payload admin. The same model and actions as
// the web account page (./settings.ts); the controls are the DOM host kit,
// so the view follows the admin's theme without Payload's own components.
import { useEffect, useMemo } from 'react';
import { Button, Checkbox, TextField } from '@acme/ui/admin/form-controls';
import { Header, Heading, List, ListItem, Paragraph, Section, Text } from '@acme/ui/html/host';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import {
  configProblems, createSquareSettingsApi, hasSquareGrant, initialSquareSettings, isSquareScopeLocked, RENEWAL_LABEL, renewalKind, scopeRows,
  squareSettingsActions, STATUS_LABEL, type SquareSettingsState,
} from './settings.ts';

type PanelState = SquareSettingsState & { typed: string; disconnectError: string | undefined };

const when = (iso: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));

export function SquareIntegrationPanel() {
  const store = useInstanceStore<PanelState>(() => ({ ...initialSquareSettings(), typed: '', disconnectError: undefined }));
  const actions = useMemo(() => squareSettingsActions(store, createSquareSettingsApi()), [store]);
  const { access, selected, snapshot, scopes, error, busy, confirm, typed, disconnectError } = useStore(store);

  useEffect(() => {
    const abort = new AbortController();
    void actions.load(abort.signal);
    return () => abort.abort();
  }, [actions]);

  const current = snapshot?.id === selected ? snapshot.value : undefined;
  const org = access?.organizations.find((item) => item.id === selected);
  const hasGrant = current !== undefined && hasSquareGrant(current.connection);
  const locked = busy || confirm || !current;
  const problems = current ? configProblems(current.configuration) : [];

  async function connect() {
    const destination = await actions.connect();
    if (destination) window.location.assign(destination);
  }
  async function disconnect() {
    store.setState({ disconnectError: undefined });
    try {
      await actions.disconnect();
      store.setState({ typed: '' });
    } catch (cause) {
      store.setState({ disconnectError: cause instanceof Error ? cause.message : 'Square could not complete the request. Try again.' });
    }
  }

  return (
    <Section className="acme-admin" aria-labelledby="square-integration-title">
      <Header>
        <Heading id="square-integration-title">Square</Heading>
        <Paragraph>Sandbox only. Connect a business you manage. Access tokens stay on the server.</Paragraph>
      </Header>
      {error ? <Paragraph role="alert">{error}</Paragraph> : null}
      {!access && !error ? <Paragraph role="status">Checking business permissions…</Paragraph> : null}
      {access && !access.organizations.length ? (
        <Paragraph>No business to manage. Square is managed by a business owner or admin; ask your business administrator to add you.</Paragraph>
      ) : null}

      {org ? <>
        {access && access.organizations.length > 1 ? (
          <Section aria-labelledby="square-business">
            <Heading level={3} id="square-business">Business</Heading>
            <List>
              {access.organizations.map((item) => (
                <ListItem key={item.id}>
                  <Button title={selected === item.id ? `${item.name} (selected)` : item.name} disabled={busy || confirm || selected === item.id}
                    onPress={() => void actions.choose(item.id)} />
                </ListItem>
              ))}
            </List>
          </Section>
        ) : null}

        <Section aria-labelledby="square-connection">
          <Heading level={3} id="square-connection">Connection</Heading>
          <Paragraph role="status">{current ? STATUS_LABEL[current.connection.status] : 'Checking connection…'}</Paragraph>
          {current ? (
            <List>
              <ListItem>Business: {current.merchant?.businessName ?? org.name}</ListItem>
              {current.connection.merchantId ? <ListItem>Square merchant ID: <Text>{current.connection.merchantId}</Text></ListItem> : null}
              <ListItem>Token renewal: {RENEWAL_LABEL[renewalKind(current)]}</ListItem>
              {current.connection.expiresAt ? <ListItem>Token expires: {when(current.connection.expiresAt)}</ListItem> : null}
              {current.renewal.lastRenewedAt ? <ListItem>Last renewed: {when(current.renewal.lastRenewedAt)}</ListItem> : null}
              {current.renewal.nextDueAt ? <ListItem>Next renewal due: {when(current.renewal.nextDueAt)}</ListItem> : null}
              {current.renewal.lastFailureAt ? <ListItem>Last renewal failure: {when(current.renewal.lastFailureAt)}</ListItem> : null}
              <ListItem>Checked: {when(current.checkedAt)}</ListItem>
            </List>
          ) : null}
          {current?.detailsUnavailable ? <Paragraph>Square did not return the merchant details. Check the connection to try again.</Paragraph> : null}
          <Button title="Check connection" disabled={busy || confirm} onPress={() => void actions.check()} />
          {hasGrant ? <Button title="Renew now" disabled={locked} loading={busy} onPress={() => void actions.renew()} /> : null}
        </Section>

        {current?.locations ? (
          <Section aria-labelledby="square-locations">
            <Heading level={3} id="square-locations">Locations</Heading>
            {current.locations.length ? (
              <List>
                {current.locations.map((location) => (
                  <ListItem key={location.id}>{location.name ?? 'Unnamed location'}: {[location.id, location.status].filter(Boolean).join(', ')}</ListItem>
                ))}
              </List>
            ) : <Paragraph>Square returned no locations for this business.</Paragraph>}
            <Paragraph>Map each location to a stock location in Medusa Admin, under Square sync.</Paragraph>
          </Section>
        ) : null}

        {current ? (
          <Section aria-labelledby="square-webhooks">
            <Heading level={3} id="square-webhooks">Webhooks</Heading>
            <List>
              <ListItem>Signature verification: {current.webhook.configured ? 'set up on this server' : 'not set up. Revocations from Square are not received.'}</ListItem>
              <ListItem>Last verified delivery: {current.webhook.lastVerifiedDeliveryAt ? when(current.webhook.lastVerifiedDeliveryAt) : 'none received yet'}</ListItem>
              {current.webhook.lastRevocationAt ? <ListItem>Last revocation from Square: {when(current.webhook.lastRevocationAt)}</ListItem> : null}
            </List>
          </Section>
        ) : null}

        {current ? (
          <Section aria-labelledby="square-configuration">
            <Heading level={3} id="square-configuration">Server configuration</Heading>
            {problems.length ? (
              <List aria-label="Settings that need attention">
                {problems.map((check) => <ListItem key={check.name}>{check.name}: {check.present ? 'invalid' : 'missing'}</ListItem>)}
              </List>
            ) : <Paragraph>All {current.configuration.length} Square settings are present and valid. Values are never shown here.</Paragraph>}
          </Section>
        ) : null}

        <Section aria-labelledby="square-permissions">
          <Heading level={3} id="square-permissions">Permissions</Heading>
          <Paragraph>Granted permissions stay granted when you reconnect. To remove one, disconnect and connect again.</Paragraph>
          {scopeRows(access?.allowedScopes ?? [], current).map((row) => (
            <Checkbox key={row.scope} label={row.granted ? `${row.scope} (granted)` : row.scope} checked={scopes.includes(row.scope)}
              disabled={locked || isSquareScopeLocked(current?.connection, row.scope)} onChange={(checked) => actions.toggleScope(row.scope, checked)} />
          ))}
          <Button title={hasGrant ? 'Reconnect with these permissions' : 'Connect Square'} disabled={locked} onPress={() => void connect()} />
          {hasGrant && !confirm ? <Button title="Disconnect" disabled={locked} onPress={() => actions.setConfirm(true)} /> : null}
        </Section>

        {confirm ? (
          <Section role="alertdialog" aria-labelledby="square-disconnect" aria-describedby="square-disconnect-effects">
            <Heading level={3} id="square-disconnect">Disconnect {org.name}?</Heading>
            <List id="square-disconnect-effects">
              <ListItem>Revoke the business grant with Square.</ListItem>
              <ListItem>Remove stored credentials and stop automatic renewal.</ListItem>
              <ListItem>Stop Square sync and POS sales for this business.</ListItem>
            </List>
            <TextField label="Type DISCONNECT to confirm" value={typed} autoFocus autoComplete="off" error={disconnectError}
              onChangeText={(value) => store.setState({ typed: value })} />
            <Button title="Disconnect Square" disabled={busy || typed !== 'DISCONNECT'} loading={busy} onPress={() => void disconnect()} />
            <Button title="Keep connected" disabled={busy} onPress={() => { store.setState({ typed: '', disconnectError: undefined }); actions.setConfirm(false); }} />
          </Section>
        ) : null}
      </> : null}
    </Section>
  );
}
