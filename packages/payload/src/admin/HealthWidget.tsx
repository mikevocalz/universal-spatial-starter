// Admin dashboard widget "Health": each provider's configuration as this
// server sees it, with "not configured" said outright, and a link to the
// provider's own dashboard when the values to build one are set.
import type { WidgetServerProps } from 'payload';
import { providerHealth } from './providers.ts';

const cell = { padding: '4px 8px', borderBottom: '1px solid var(--theme-elevation-150)', textAlign: 'left' as const };
const LABEL = { configured: 'Configured', unconfigured: 'Not configured', invalid: 'Misconfigured' } as const;

export function HealthWidget(_props: WidgetServerProps) {
  const rows = providerHealth(process.env);
  return (
    <section aria-label="Health">
      <table style={{ borderCollapse: 'collapse', width: '100%' }}>
        <thead>
          <tr>
            <th style={cell}>Provider</th>
            <th style={cell}>State</th>
            <th style={cell}>Detail</th>
            <th style={cell}>Dashboard</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.provider}>
              <td style={cell}>{row.label}</td>
              <td style={cell}>{LABEL[row.status]}</td>
              <td style={cell}>{row.detail}</td>
              <td style={cell}>
                {row.dashboardUrl === null ? (
                  `Set ${row.linkNeeds.join(', ')}`
                ) : (
                  <a href={row.dashboardUrl} target="_blank" rel="noopener noreferrer">
                    Open
                  </a>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
