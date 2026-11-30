// Admin dashboard widget "Overview": webhook-event counts by provider and
// status, the latest failed events and the latest audit rows. Every figure is
// a count of rows in this database; nothing is estimated.
import type { WidgetServerProps } from 'payload';
import { loadOverview } from './overview.ts';
import { WEBHOOK_PROVIDERS, WEBHOOK_STATUSES } from '../webhooks/types.ts';

const cell = { padding: '4px 8px', borderBottom: '1px solid var(--theme-elevation-150)', textAlign: 'left' as const };

export async function OverviewWidget({ req }: WidgetServerProps) {
  const overview = await loadOverview(req);
  if (!overview.permitted) return <p>Webhook and audit logs are visible to admin and ops roles.</p>;
  return (
    <section aria-label="Overview">
      <h3>Webhook events</h3>
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr>
            <th style={cell}>Provider</th>
            {WEBHOOK_STATUSES.map((status) => (
              <th key={status} style={cell}>
                {status}
              </th>
            ))}
            <th style={cell}>Last received</th>
          </tr>
        </thead>
        <tbody>
          {WEBHOOK_PROVIDERS.map((provider) => (
            <tr key={provider}>
              <td style={cell}>{provider}</td>
              {WEBHOOK_STATUSES.map((status) => (
                <td key={status} style={cell}>
                  {overview.counts[provider][status]}
                </td>
              ))}
              <td style={cell}>{overview.lastReceived[provider] ?? 'never'}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {overview.misroutedStripeEvents > 0 ? (
        <p role="alert">
          {overview.misroutedStripeEvents} payment events reached /payload-api/auth/stripe/webhook. That endpoint should receive customer.* events only; payment
          events belong to Medusa&apos;s endpoint (docs/billing/webhooks.md).
        </p>
      ) : null}
      <h3>Failed events</h3>
      {overview.failed.length === 0 ? (
        <p>None.</p>
      ) : (
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={cell}>Provider</th>
              <th style={cell}>Type</th>
              <th style={cell}>Attempts</th>
              <th style={cell}>Last error</th>
              <th style={cell}>Received</th>
            </tr>
          </thead>
          <tbody>
            {overview.failed.map((row) => (
              <tr key={row.id}>
                <td style={cell}>{row.provider}</td>
                <td style={cell}>{row.type}</td>
                <td style={cell}>{row.attempts}</td>
                <td style={cell}>{row.lastError ?? ''}</td>
                <td style={cell}>{row.receivedAt}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h3>Audit log</h3>
      {overview.audit.length === 0 ? (
        <p>No entries yet.</p>
      ) : (
        <table style={{ borderCollapse: 'collapse', width: '100%' }}>
          <thead>
            <tr>
              <th style={cell}>When</th>
              <th style={cell}>Action</th>
              <th style={cell}>Actor</th>
              <th style={cell}>Subject</th>
            </tr>
          </thead>
          <tbody>
            {overview.audit.map((row) => (
              <tr key={row.id}>
                <td style={cell}>{row.createdAt}</td>
                <td style={cell}>{row.action}</td>
                <td style={cell}>{row.actorType}</td>
                <td style={cell}>{row.subject}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
