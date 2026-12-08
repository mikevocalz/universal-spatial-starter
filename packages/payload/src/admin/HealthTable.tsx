'use client';
import { DataTable, type ColumnDef } from '@acme/ui/admin/table';
import { Heading, Link, Section } from '@acme/ui/html/host';
import type { ProviderHealth } from './providers.ts';

const LABEL = { configured: 'Configured', unconfigured: 'Not configured', invalid: 'Misconfigured', unknown: 'Can’t check', responding: 'Responding', unavailable: 'Unavailable' } as const;
const columns: ColumnDef<ProviderHealth>[] = [
  { accessorKey: 'label', header: 'Provider' },
  { accessorKey: 'status', header: 'State', cell: ({ row }) => LABEL[row.original.status] },
  { accessorKey: 'detail', header: 'Detail' },
  { id: 'dashboard', header: 'Dashboard', enableSorting: false, cell: ({ row }) => {
    const provider = row.original;
    return provider.dashboardUrl === null ? (provider.linkNeeds.length ? 'Set ' + provider.linkNeeds.join(', ') : '—') :
      <Link href={provider.dashboardUrl} target="_blank" rel="noopener noreferrer">Open {provider.label}</Link>;
  } },
];
export function HealthTable({ rows }: { rows: ProviderHealth[] }) {
  return <Section className="acme-admin atelier-dashboard" aria-label="Health">
    <Heading className="atelier-dashboard-title">Provider health</Heading>
    <DataTable data={rows} columns={columns} caption="Provider health" getRowId={row => row.provider} />
  </Section>;
}
