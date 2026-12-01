// Only the public provider status DTO reaches the client; environment reads stay server-side.
import type { WidgetServerProps } from 'payload';
import { providerHealth } from './providers.ts';
import { HealthTable } from './HealthTable.tsx';

export function HealthWidget(_props: WidgetServerProps) {
  return <HealthTable rows={providerHealth(process.env)} />;
}
