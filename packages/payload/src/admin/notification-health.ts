// The Health rows for Medusa's transactional notification channels (Twilio
// SMS, Resend email, Expo push). Their settings live in Medusa's environment,
// not Payload's, so this asks Medusa: GET /admin/notifications/health
// (apps/medusa/src/api/admin/notifications/health/route.ts), with the same
// secret API key and HTTP Basic scheme as ../inbox/medusa-admin.ts. Medusa
// answers with states and variable names only, never values.
import { clean, type Env } from '../env.ts';
import type { ProviderHealth, ProviderStatus } from './providers.ts';

const TIMEOUT_MS = 3_000;

const ROWS = [
  { channel: 'sms', provider: 'twilio', label: 'Twilio (order and booking texts)', dashboardUrl: 'https://console.twilio.com/' },
  { channel: 'email', provider: 'resend', label: 'Resend (order and booking email)', dashboardUrl: 'https://resend.com/emails' },
  { channel: 'push', provider: 'expo-push', label: 'Expo push (order and booking alerts)', dashboardUrl: 'https://expo.dev/' },
] as const;

const STATES: readonly ProviderStatus[] = ['configured', 'unconfigured', 'invalid'];

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

type FetchLike = (url: string, init: { headers: Record<string, string>; signal: AbortSignal; redirect: 'error' }) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

function rows(status: ProviderStatus, detailFor: (channel: (typeof ROWS)[number]['channel']) => string): ProviderHealth[] {
  return ROWS.map((row) => ({ provider: row.provider, label: row.label, status, detail: detailFor(row.channel), dashboardUrl: row.dashboardUrl, linkNeeds: [] }));
}

/** One row per channel. Never throws: when Medusa cannot be asked, the rows say why. */
export async function notificationProviderHealth(env: Env, fetchImpl: FetchLike = fetch): Promise<ProviderHealth[]> {
  const backend = clean(env.MEDUSA_BACKEND_URL);
  const apiKey = clean(env.MEDUSA_ADMIN_API_KEY);
  if (backend === undefined || apiKey === undefined) {
    return rows('unknown', () => 'Set MEDUSA_BACKEND_URL and MEDUSA_ADMIN_API_KEY so Health can check Medusa.');
  }
  let origin: string;
  try {
    const url = new URL(backend);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('not http');
    origin = url.origin;
  } catch {
    return rows('unknown', () => 'MEDUSA_BACKEND_URL is not an http(s) URL.');
  }
  let body: unknown;
  try {
    const response = await fetchImpl(`${origin}/admin/notifications/health`, {
      headers: { authorization: `Basic ${apiKey}`, accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'error',
    });
    if (response.status === 401 || response.status === 403) return rows('unknown', () => `Medusa refused the check (${response.status}). Check MEDUSA_ADMIN_API_KEY.`);
    if (!response.ok) return rows('unknown', () => `Medusa answered ${response.status} to the check.`);
    body = await response.json();
  } catch {
    return rows('unknown', () => 'Medusa did not answer. Check MEDUSA_BACKEND_URL and that Medusa is running.');
  }
  const answer = record(body);
  const channels: readonly unknown[] = Array.isArray(answer?.channels) ? answer.channels : [];
  const off = answer?.dispatch !== true;
  return ROWS.map((row) => {
    const matches = channels.map(record).filter((entry) => entry?.channel === row.channel);
    const found = matches.length === 1 ? matches[0] : undefined;
    const status = STATES.find((state) => state === found?.status) ?? 'unknown';
    const said = typeof found?.detail === 'string' ? found.detail.slice(0, 200) : 'Medusa did not report this channel.';
    let detail = status === 'configured' && off ? `${said} Sending stays off until Medusa has BUSINESS_NOTIFICATION_DISPATCH_ENABLED=true.` : said;
    if (row.channel === 'email' && status === 'configured') {
      if (answer?.resendReceipts === 'observed') detail += ' A signed receipt matched a stored delivery. That does not verify delivery now.';
      if (answer?.resendReceipts === 'not_observed') detail += ' No signed receipt has matched a stored delivery yet.';
    }
    return { provider: row.provider, label: row.label, status, detail, dashboardUrl: row.dashboardUrl, linkNeeds: [] };
  });
}
