'use client';
import { useEffect } from 'react';
import { useAuth, useConfig } from '@payloadcms/ui';
import { Button, Heading, Link, List, ListItem, Paragraph, Section, Select, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, Text, View } from '@acme/ui/html/host';
import { useInstanceStore, useStore } from '@acme/ui/use-instance-store';
import { COMMERCE_ANALYTICS_ROLES, type CommerceAnalytics, type Period } from './commerce-analytics-report.ts';
import { readUserId, userHasRole } from '../access/roles.ts';
import { isReportView, maxSavedReports, readSavedReports, reportCsv, reportKey, reportStorageKey, reportViews, type ReportView, type SavedReport } from './commerce-analytics-views.ts';

const labels: Record<Period, string> = { today: 'Today', '7d': 'Last 7 days', '30d': 'Last 30 days' };
const periods = ['today', '7d', '30d'] as const;
const refreshMs = 60_000;

const dateLabel = (value: string, time = false) =>
  new Intl.DateTimeFormat(undefined, time ? { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' }
    : { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(value));
const paymentLabel = (value: string | null) => {
  if (value === 'captured') return 'Captured';
  return value ? value[0]!.toUpperCase() + value.slice(1).replaceAll('_', ' ') : 'Not available';
};

export function CommerceAnalyticsView() {
  const { config } = useConfig();
  const { user } = useAuth();
  const viewer = readUserId(user);
  if (viewer === undefined || !userHasRole(user, COMMERCE_ANALYTICS_ROLES)) {
    return <Section className="acme-admin atelier-analytics" aria-label="Commerce analytics">
      <Heading>Commerce analytics</Heading><Paragraph role="status">Sign in with store analytics access to view reports.</Paragraph>
    </Section>;
  }
  const storageKey = reportStorageKey(viewer, config.routes.admin);
  // Switching accounts remounts the data view; an earlier session's requests,
  // report data, and local presets never follow a newly authenticated viewer.
  return <AnalyticsWorkspace key={storageKey ?? 'viewer:' + String(viewer)} storageKey={storageKey} />;
}

function AnalyticsWorkspace({ storageKey }: { storageKey: string | undefined }) {
  const { config } = useConfig();
  const store = useInstanceStore<{ period: Period; live: boolean; revision: number; error: boolean; data?: CommerceAnalytics; view: ReportView; saved: SavedReport[]; saveStatus: string }>(
    () => ({ period: '7d', live: false, revision: 0, error: false, view: 'overview', saved: [], saveStatus: '' }),
  );
  const { period, live, revision, error, data, view, saved, saveStatus } = useStore(store);
  useEffect(() => {
    if (!storageKey) return;
    try { store.setState({ saved: readSavedReports(window.localStorage.getItem(storageKey)) }); }
    catch { store.setState({ saveStatus: 'Browser storage is unavailable.' }); }
  }, [storageKey, store]);

  const persist = (next: SavedReport[], message: string) => {
    if (!storageKey) return;
    try {
      // Persist only enum values. Never store rows, totals, customer data or free-form names.
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      store.setState({ saved: next, saveStatus: message });
    } catch { store.setState({ saveStatus: 'Browser storage is unavailable.' }); }
  };
  const applyView = (preset: SavedReport) => {
    if (preset.period === period) store.setState({ view: preset.view });
    else store.setState({ period: preset.period, view: preset.view, live: false, data: undefined, error: false });
  };
  const currentKey = reportKey({ period, view });
  const alreadySaved = saved.some(entry => reportKey(entry) === currentKey);
  useEffect(() => {
    const controller = new AbortController();
    let pending = false;
    const run = async () => {
      if (pending || controller.signal.aborted) return;
      pending = true;
      try {
        const res = await fetch(config.routes.api + '/admin-workspace/analytics?' + new URLSearchParams({ period }),
          { credentials: 'same-origin', cache: 'no-store', signal: controller.signal });
        if (!res.ok) throw new Error('Analytics unavailable');
        const report = await res.json() as CommerceAnalytics;
        if (!controller.signal.aborted) store.setState({ data: report, error: false });
      } catch {
        if (!controller.signal.aborted) store.setState({ data: undefined, error: true });
      } finally {
        pending = false;
      }
    };
    void run();
    const timer = live && period === 'today' ? setInterval(() => {
      if (document.visibilityState === 'visible') void run();
    }, refreshMs) : undefined;
    return () => { controller.abort(); if (timer !== undefined) clearInterval(timer); };
  }, [config.routes.api, live, period, revision, store]);

  const report = data?.state === 'ready' ? data : undefined;
  const max = Math.max(1, ...(report?.days.map(day => day.orders) ?? []));
  return <Section className="acme-admin atelier-analytics" aria-label="Commerce analytics">
    <Link href={config.routes.admin}>Studio workspace</Link>
    <View className="atelier-analytics-title">
      <Heading>Commerce analytics</Heading>
      <Paragraph>Medusa orders by date and payment status. Demo checkout is not included.</Paragraph>
    </View>
    <View className="atelier-analytics-controls" role="group" aria-label="Report period and refresh">
      {periods.map(choice => <Button key={choice} type="button" aria-pressed={period === choice}
        onPress={() => { if (choice !== period) store.setState({ period: choice, live: false, data: undefined, error: false }); }}>
        {labels[choice]}
      </Button>)}
      {period === 'today' && <Button type="button" aria-pressed={live} onPress={() => store.setState({ live: !live })}>Live updates</Button>}
      <Button type="button" onPress={() => store.setState(s => ({ revision: s.revision + 1, data: undefined, error: false }))}>Refresh</Button>
    </View>
    <View className="atelier-analytics-builder" role="group" aria-label="Report view builder">
      <Select className="acme-control" aria-label="Report view" value={view}
        options={Object.entries(reportViews).map(([value, label]) => ({ value, label }))}
        onValueChange={value => { if (isReportView(value)) store.setState({ view: value }); }} />
      <Button type="button" disabled={!storageKey || alreadySaved || saved.length >= maxSavedReports}
        onPress={() => persist([...saved, { period, view }], 'Report view saved.')}>Save view</Button>
      {report && report.window.period === period && <Link
        download={`atelier-${view === 'overview' ? 'daily' : view}-${period}.csv`}
        href={'data:text/csv;charset=utf-8,' + encodeURIComponent(reportCsv(report, view))}>
        {view === 'overview' ? 'Download daily CSV' : 'Download CSV'}
      </Link>}
    </View>
    {storageKey && <Paragraph className="atelier-analytics-timestamp">Saved views remember filters on this browser for your staff account. They do not store results.</Paragraph>}
    {saveStatus && <Paragraph role="status">{saveStatus}</Paragraph>}
    {saved.length > 0 && <List className="atelier-analytics-saved" aria-label="Saved analytics views">
      {saved.map(entry => {
        const key = reportKey(entry);
        const label = reportViews[entry.view] + ' · ' + labels[entry.period];
        return <ListItem key={key}>
          <Button type="button" aria-pressed={key === currentKey} onPress={() => applyView(entry)}>{label}</Button>
          <Button type="button" aria-label={'Remove ' + label} onPress={() => persist(saved.filter(item => reportKey(item) !== key), 'Saved view removed.')}>Remove</Button>
        </ListItem>;
      })}
    </List>}
    {error ? <Paragraph className="atelier-analytics-notice" role="alert">Analytics could not load. Refresh to try again.</Paragraph>
    : !data ? <Paragraph className="atelier-analytics-notice" role="status">Loading the report…</Paragraph>
    : data.state === 'not-configured' ? <Paragraph className="atelier-analytics-notice" role="status">No Medusa order data is available for this report.</Paragraph>
    : data.state === 'too-many' ? <Paragraph className="atelier-analytics-notice" role="status">This period exceeds the 200-order report limit. Choose a shorter period.</Paragraph>
    : data.state === 'unavailable' ? <Paragraph className="atelier-analytics-notice" role="status">The source did not return a complete report. No partial totals are shown.</Paragraph>
    : null}
    {report && <>
      <Paragraph className="atelier-analytics-timestamp">Times shown in UTC. As of {dateLabel(report.window.until, true)}.</Paragraph>
      {report.orders === 0 ? <Paragraph className="atelier-analytics-notice">No orders in this period.</Paragraph> : <>
        {view === 'overview' && <List className="atelier-analytics-metrics" aria-label="Order totals">
          <ListItem><Text>Orders placed</Text><Text>{report.orders}</Text></ListItem>
          <ListItem><Text>Fully captured</Text><Text>{report.captured}</Text></ListItem>
          <ListItem><Text>Canceled</Text><Text>{report.canceled}</Text></ListItem>
        </List>}
        {(view === 'overview' || view === 'captured') && <Section className="atelier-analytics-panel" aria-label="Captured order totals">
          <Heading level={3}>Captured order totals</Heading>
          <Paragraph>Order totals by currency, not net revenue, refunds, or payouts.</Paragraph>
          {report.capturedByCurrency.length === 0 ? <Paragraph>No captured order amounts to report.</Paragraph>
            : <List className="atelier-analytics-rows">{report.capturedByCurrency.map(amount => <ListItem key={amount.currency}>
              <Text>{amount.currency} · {amount.orders} {amount.orders === 1 ? 'order' : 'orders'}</Text>
              <Text>{new Intl.NumberFormat(undefined, { style: 'currency', currency: amount.currency, currencyDisplay: 'code' }).format(amount.total)}</Text>
            </ListItem>)}</List>}
          {report.missingCapturedAmounts > 0 && <Paragraph className="atelier-analytics-notice">Some captured orders have no reportable amount. Those amounts are not included.</Paragraph>}
        </Section>}
        {(view === 'overview' || view === 'trend' || view === 'daily') && <Section className="atelier-analytics-panel" aria-label="Order volume">
          <Heading level={3}>Orders by day</Heading>
          {view === 'daily' ? <Table aria-label="Daily order volume">
            <TableHeader><TableRow><TableHeaderCell scope="col">Date (UTC)</TableHeaderCell><TableHeaderCell scope="col">Placed</TableHeaderCell><TableHeaderCell scope="col">Captured</TableHeaderCell></TableRow></TableHeader>
            <TableBody>{report.days.map(day => <TableRow key={day.date}>
              <TableCell>{dateLabel(day.date)}</TableCell><TableCell>{day.orders}</TableCell><TableCell>{day.captured}</TableCell>
            </TableRow>)}</TableBody>
          </Table> : <List className="atelier-analytics-trend">{report.days.map(day => <ListItem key={day.date}>
            <Text>{dateLabel(day.date)}</Text>
            <View aria-hidden className="atelier-analytics-track"><View style={{ inlineSize: (day.orders / max * 100) + '%' }} /></View>
            <Text>{day.orders} placed · {day.captured} captured</Text>
          </ListItem>)}</List>}
        </Section>}
        {(view === 'overview' || view === 'recent') && <Section className="atelier-analytics-panel" aria-label="Recent order activity">
          <Heading level={3}>Recent orders</Heading>
          <List className="atelier-analytics-rows">{report.recent.map(order => <ListItem key={order.reference}>
            <Text>{order.reference}</Text><Text>{dateLabel(order.date, true)}</Text><Text>{paymentLabel(order.payment)}</Text>
          </ListItem>)}</List>
          <Link href={config.routes.admin + '/orders'}>Open Orders</Link>
        </Section>}
      </>}
    </>}
  </Section>;
}
