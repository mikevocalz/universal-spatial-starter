'use client';
import { useEffect } from 'react';
import { useAuth, useConfig } from '@payloadcms/ui';
import { Button, Heading, Link, List, ListItem, Paragraph, Section, Text, View } from '@acme/ui/html/host';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { readUserId, userHasRole } from '../access/roles.ts';
import type { PromotionKind, PromotionPage } from './staff-promotions.ts';

const label = { promotions: 'Promotions', campaigns: 'Campaigns' } as const;

export function StaffPromotionsView() {
  const { user } = useAuth();
  const id = readUserId(user);
  if (id === undefined || !userHasRole(user, ['ops', 'admin'])) {
    return <Section aria-label="Promotions"><Heading>Promotions</Heading><Paragraph>Sign in with promotion access.</Paragraph></Section>;
  }
  return <Promotions key={String(id)} />;
}

function Promotions() {
  const { config } = useConfig();
  const store = useInstanceStore<{ kind: PromotionKind; page: number; retry: number; data?: PromotionPage; failed: boolean }>(
    () => ({ kind: 'promotions', page: 1, retry: 0, failed: false }),
  );
  const { kind, page, retry, data, failed } = useStore(store);
  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({ kind, page: String(page) });
    void fetch(config.routes.api + '/admin-workspace/promotions?' + params, { signal: abort.signal, credentials: 'same-origin', cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error('Promotions unavailable');
        const result = await response.json() as PromotionPage;
        if (!abort.signal.aborted) store.setState({ data: result, failed: false });
      })
      .catch(() => { if (!abort.signal.aborted) store.setState({ failed: true }); });
    return () => abort.abort();
  }, [config.routes.api, kind, page, retry, store]);
  const ready = data?.state === 'ready';
  return <Section className="acme-admin atelier-analytics" aria-label="Promotions">
    <Link href={config.routes.admin}>Studio workspace</Link>
    <View className="atelier-analytics-title"><Heading>Promotions</Heading><Paragraph>Review discounts and their campaigns. Changes are made in Medusa Admin.</Paragraph></View>
    <View className="atelier-analytics-controls" role="group" aria-label="Promotion views">
      {(['promotions', 'campaigns'] as const).map(choice => <Button key={choice} type="button" aria-pressed={choice === kind}
        onPress={() => { if (choice !== kind) store.setState({ kind: choice, page: 1, data: undefined, failed: false }); }}>{label[choice]}</Button>)}
      <Button type="button" onPress={() => store.setState(s => ({ retry: s.retry + 1, data: undefined, failed: false }))}>Refresh</Button>
      {data?.manageUrl && <Link href={data.manageUrl} target="_blank" rel="noopener noreferrer">Manage {kind} in Medusa</Link>}
    </View>
    {failed ? <Paragraph className="atelier-analytics-notice" role="alert">Could not load {kind}. Refresh to try again.</Paragraph>
      : !data ? <Paragraph className="atelier-analytics-notice" role="status">Loading {kind}…</Paragraph>
      : data.state !== 'ready' ? <Paragraph className="atelier-analytics-notice" role="status">{label[kind]} could not be read from the store.</Paragraph>
      : !data.rows.length ? <Paragraph className="atelier-analytics-notice" role="status">No {kind} to show on this page.</Paragraph> : null}
    {ready && !!data.rows.length && <List className="atelier-analytics-rows" aria-label={label[kind]}>
      {data.rows.map(row => <ListItem key={row.id}><Text>{row.title}</Text><Text>{row.detail}</Text><Text>{row.status}</Text></ListItem>)}
    </List>}
    {(page > 1 || data?.hasNext) && <View className="atelier-analytics-controls" role="group" aria-label="Pages">
      <Button disabled={page === 1} onPress={() => store.setState({ page: page - 1, data: undefined, failed: false })}>Previous</Button>
      <Text>Page {page}</Text>
      <Button disabled={!data?.hasNext || page === 999} onPress={() => store.setState({ page: page + 1, data: undefined, failed: false })}>Next</Button>
    </View>}
  </Section>;
}
