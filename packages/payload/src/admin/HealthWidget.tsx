// Only the public provider status DTO reaches the client; environment reads stay server-side.
import type { WidgetServerProps } from 'payload';
import { catalogSearchHealth } from './catalog-search-health.ts';
import { notificationProviderHealth } from './notification-health.ts';
import { providerHealth } from './providers.ts';
import { HealthTable } from './HealthTable.tsx';

export async function HealthWidget(_props: WidgetServerProps) {
  const [notifications, search] = await Promise.all([
    notificationProviderHealth(process.env),
    catalogSearchHealth(process.env),
  ]);
  return <HealthTable rows={[...providerHealth(process.env), ...notifications, ...search]} />;
}
