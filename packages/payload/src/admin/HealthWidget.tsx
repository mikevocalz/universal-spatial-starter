// Only the public provider status DTO reaches the client; environment reads stay server-side.
import type { WidgetServerProps } from 'payload';
import { notificationProviderHealth } from './notification-health.ts';
import { providerHealth } from './providers.ts';
import { HealthTable } from './HealthTable.tsx';

export async function HealthWidget(_props: WidgetServerProps) {
  // Notification channels are Medusa's settings, so Medusa is asked (3 s at most).
  return <HealthTable rows={[...providerHealth(process.env), ...(await notificationProviderHealth(process.env))]} />;
}
