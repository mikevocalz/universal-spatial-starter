// Admin dashboard widget "Overview": webhook-event counts by provider and
// status, the latest failed events and the latest audit rows. Every figure is
// a count of rows in this database; nothing is estimated.
import type { WidgetServerProps } from 'payload';
import { Section, Paragraph, Heading, View, Table, TableHeader, TableBody, TableRow, TableHeaderCell, TableCell } from '@acme/ui/html/host';
import { loadOverview } from './overview.ts';
import { WEBHOOK_PROVIDERS, WEBHOOK_STATUSES } from '../webhooks/types.ts';


export async function OverviewWidget({ req }: WidgetServerProps) {
  const overview = await loadOverview(req);
  if (!overview.permitted) return <Paragraph>Webhook and audit logs are visible to admin and ops roles.</Paragraph>;
  return (
    <Section className="acme-admin" aria-label="Overview">
      <Heading level={3}>Webhook events</Heading>
      <View className="acme-table-wrap"><Table aria-label="Webhook events">
        <TableHeader>
          <TableRow>
            <TableHeaderCell scope="col">Provider</TableHeaderCell>
            {WEBHOOK_STATUSES.map((status) => (
              <TableHeaderCell scope="col" key={status}>
                {status}
              </TableHeaderCell>
            ))}
            <TableHeaderCell scope="col">Last received</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {WEBHOOK_PROVIDERS.map((provider) => (
            <TableRow key={provider}>
              <TableCell>{provider}</TableCell>
              {WEBHOOK_STATUSES.map((status) => (
                <TableCell key={status}>
                  {overview.counts[provider][status]}
                </TableCell>
              ))}
              <TableCell>{overview.lastReceived[provider] ?? 'never'}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table></View>
      {overview.misroutedStripeEvents > 0 ? (
        <Paragraph className="acme-warning" role="alert">
          {overview.misroutedStripeEvents} payment events reached /payload-api/auth/stripe/webhook. That endpoint should receive customer.* events only; payment
          events belong to Medusa&apos;s endpoint (docs/billing/webhooks.md).
        </Paragraph>
      ) : null}
      <Heading level={3}>Failed events</Heading>
      {overview.failed.length === 0 ? (
        <Paragraph>None.</Paragraph>
      ) : (
        <View className="acme-table-wrap"><Table aria-label="Failed events">
          <TableHeader>
            <TableRow>
              <TableHeaderCell scope="col">Provider</TableHeaderCell>
              <TableHeaderCell scope="col">Type</TableHeaderCell>
              <TableHeaderCell scope="col">Attempts</TableHeaderCell>
              <TableHeaderCell scope="col">Last error</TableHeaderCell>
              <TableHeaderCell scope="col">Received</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.failed.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.provider}</TableCell>
                <TableCell>{row.type}</TableCell>
                <TableCell>{row.attempts}</TableCell>
                <TableCell>{row.lastError ?? ''}</TableCell>
                <TableCell>{row.receivedAt}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table></View>
      )}
      <Heading level={3}>Audit log</Heading>
      {overview.audit.length === 0 ? (
        <Paragraph>No entries yet.</Paragraph>
      ) : (
        <View className="acme-table-wrap"><Table aria-label="Audit log">
          <TableHeader>
            <TableRow>
              <TableHeaderCell scope="col">When</TableHeaderCell>
              <TableHeaderCell scope="col">Action</TableHeaderCell>
              <TableHeaderCell scope="col">Actor</TableHeaderCell>
              <TableHeaderCell scope="col">Subject</TableHeaderCell>
            </TableRow>
          </TableHeader>
          <TableBody>
            {overview.audit.map((row) => (
              <TableRow key={row.id}>
                <TableCell>{row.createdAt}</TableCell>
                <TableCell>{row.action}</TableCell>
                <TableCell>{row.actorType}</TableCell>
                <TableCell>{row.subject}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table></View>
      )}
    </Section>
  );
}
