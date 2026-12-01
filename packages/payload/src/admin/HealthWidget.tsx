// Admin dashboard widget "Health": each provider's configuration as this
// server sees it, with "not configured" said outright, and a link to the
// provider's own dashboard when the values to build one are set.
import type { WidgetServerProps } from 'payload';
import { Section, Paragraph, Link, View, Table, TableHeader, TableBody, TableRow, TableHeaderCell, TableCell } from '@acme/ui/html/host';
import { providerHealth } from './providers.ts';

const LABEL = { configured: 'Configured', unconfigured: 'Not configured', invalid: 'Misconfigured' } as const;

export function HealthWidget(_props: WidgetServerProps) {
  const rows = providerHealth(process.env);
  return (
    <Section className="acme-admin" aria-label="Health">
      <View className="acme-table-wrap"><Table aria-label="Provider health">
        <TableHeader>
          <TableRow>
            <TableHeaderCell scope="col">Provider</TableHeaderCell>
            <TableHeaderCell scope="col">State</TableHeaderCell>
            <TableHeaderCell scope="col">Detail</TableHeaderCell>
            <TableHeaderCell scope="col">Dashboard</TableHeaderCell>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.provider}>
              <TableCell>{row.label}</TableCell>
              <TableCell>{LABEL[row.status]}</TableCell>
              <TableCell>{row.detail}</TableCell>
              <TableCell>
                {row.dashboardUrl === null ? (
                  `Set ${row.linkNeeds.join(', ')}`
                ) : (
                  <Link href={row.dashboardUrl} target="_blank" rel="noopener noreferrer">
                    Open
                  </Link>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table></View>
    </Section>
  );
}
