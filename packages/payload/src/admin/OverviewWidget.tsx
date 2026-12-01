// Authorized server read; only serializable, viewer-scoped rows reach the client.
import type { WidgetServerProps } from 'payload';
import { Paragraph } from '@acme/ui/html/host';
import { loadOverview } from './overview.ts';
import { OverviewTables } from './OverviewTables.tsx';

export async function OverviewWidget({ req }: WidgetServerProps) {
  const overview = await loadOverview(req);
  if (!overview.permitted) return <Paragraph>Webhook and audit logs are visible to admin and ops roles.</Paragraph>;
  return <OverviewTables overview={overview} />;
}
