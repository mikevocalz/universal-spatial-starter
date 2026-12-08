'use client';
import { DataTable, type ColumnDef } from '@acme/ui/admin/table';
import { Section, Paragraph, Heading, View, Text } from '@acme/ui/html/host';
import { WEBHOOK_PROVIDERS, WEBHOOK_STATUSES, type WebhookStatus } from '../webhooks/types.ts';
import type { Overview, FailedEventRow, AuditRow } from './overview.ts';

type CountRow = Record<WebhookStatus, number> & { provider: string; lastReceived: string };
const countColumns: ColumnDef<CountRow>[] = [
  { accessorKey: 'provider', header: 'Provider' },
  ...WEBHOOK_STATUSES.map((status): ColumnDef<CountRow> => ({
    id: status, accessorFn: row => row[status], header: status[0]!.toUpperCase() + status.slice(1), meta: { align: 'end' },
  })),
  { accessorKey: 'lastReceived', header: 'Last received' },
];
const failedColumns: ColumnDef<FailedEventRow>[] = [
  { accessorKey: 'provider', header: 'Provider' },
  { accessorKey: 'type', header: 'Type' },
  { accessorKey: 'attempts', header: 'Attempts', meta: { align: 'end' } },
  { accessorKey: 'lastError', header: 'Last error', cell: ({ getValue }) => String(getValue() ?? '') },
  { accessorKey: 'receivedAt', header: 'Received' },
];
const auditColumns: ColumnDef<AuditRow>[] = [
  { accessorKey: 'createdAt', header: 'When' },
  { accessorKey: 'action', header: 'Action' },
  { accessorKey: 'actorType', header: 'Actor' },
  { accessorKey: 'subject', header: 'Subject' },
];

export function OverviewTables({ overview }: { overview: Extract<Overview, { permitted: true }> }) {
  const counts: CountRow[] = WEBHOOK_PROVIDERS.map(provider => ({
    provider, ...overview.counts[provider], lastReceived: overview.lastReceived[provider] ?? 'No events yet',
  }));
  const metrics = [
    { label: 'Total events', value: counts.reduce((sum, row) => WEBHOOK_STATUSES.reduce((n, status) => n + row[status], sum), 0) },
    { label: 'Processed', value: counts.reduce((sum, row) => sum + row.processed, 0) },
    { label: 'Failed', value: counts.reduce((sum, row) => sum + row.failed, 0) },
  ];
  return (
    <Section className="acme-admin atelier-dashboard" aria-label="Overview">
      <Heading className="atelier-dashboard-title">Operations overview</Heading>
      <View className="atelier-dashboard-metrics">
        {metrics.map(metric => <View className="atelier-dashboard-metric" key={metric.label}>
          <Text className="atelier-dashboard-label">{metric.label}</Text>
          <Text className="atelier-dashboard-number">{metric.value.toLocaleString('en-US')}</Text>
        </View>)}
      </View>
      <Heading level={3}>Webhook events</Heading>
      <DataTable data={counts} columns={countColumns} caption="Webhook events" getRowId={row => row.provider} />
      {overview.misroutedStripeEvents > 0 ? (
        <Paragraph className="acme-warning" role="alert">
          {overview.misroutedStripeEvents} payment events reached /payload-api/auth/stripe/webhook. That endpoint should receive customer.* events only; payment events belong to Medusa&apos;s endpoint (docs/billing/webhooks.md).
        </Paragraph>
      ) : null}
      <Heading level={3}>Failed events</Heading>
      <DataTable data={[...overview.failed]} columns={failedColumns} caption="Failed events" getRowId={row => String(row.id)} emptyText="No failed events." pageSize={10} />
      <Heading level={3}>Audit log</Heading>
      <DataTable data={[...overview.audit]} columns={auditColumns} caption="Audit log" getRowId={row => String(row.id)} emptyText="No entries yet." pageSize={10} />
    </Section>
  );
}
