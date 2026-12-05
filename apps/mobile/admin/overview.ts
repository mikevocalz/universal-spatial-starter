export type AdminOverview = Readonly<{ bookedConsultations: number | null; failedWebhookEvents: number }>;

export function parseAdminOverview(body: unknown, principalId: string): AdminOverview | null {
  if (!body || typeof body !== 'object') return null;
  const row = body as Record<string, unknown>;
  const { bookedConsultations, failedWebhookEvents } = row;
  if (principalId === '' || row.principalId !== principalId ||
      (bookedConsultations !== null && (typeof bookedConsultations !== 'number' || !Number.isSafeInteger(bookedConsultations) || bookedConsultations < 0)) ||
      typeof failedWebhookEvents !== 'number' || !Number.isSafeInteger(failedWebhookEvents) || failedWebhookEvents < 0) return null;
  return { bookedConsultations, failedWebhookEvents };
}
