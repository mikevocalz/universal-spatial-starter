// Reads a subscriber back from RevenueCat's REST API v1
// (`GET https://api.revenuecat.com/v1/subscribers/{app_user_id}`), with the
// server's secret key. Read-only: this module never creates, grants or
// changes anything in RevenueCat.
import type { RcSubscriber } from '../entitlements/state.ts';

export const REVENUECAT_API = 'https://api.revenuecat.com/v1';

/** How long one read may take; the webhook answers 5xx and RevenueCat retries after this. */
export const FETCH_TIMEOUT_MS = 5_000;

export class RevenueCatApiError extends Error {
  override readonly name = 'RevenueCatApiError';
  readonly status: number | undefined;
  constructor(message: string, status?: number) {
    super(message);
    this.status = status;
  }
}

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

/**
 * The subscriber for `appUserId`. RevenueCat answers 200 with an empty
 * subscriber for an id it has never seen, so `null` is never returned for a
 * missing user; errors throw {@link RevenueCatApiError} with no body text.
 */
export async function fetchSubscriber(appUserId: string, secretApiKey: string, fetchImpl: FetchLike = fetch): Promise<RcSubscriber> {
  let response: Response;
  try {
    response = await fetchImpl(`${REVENUECAT_API}/subscribers/${encodeURIComponent(appUserId)}`, {
      method: 'GET',
      headers: { authorization: `Bearer ${secretApiKey}`, accept: 'application/json' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
  } catch {
    throw new RevenueCatApiError('RevenueCat did not answer.');
  }
  if (!response.ok) {
    await response.body?.cancel().catch(() => undefined);
    throw new RevenueCatApiError(`RevenueCat answered ${response.status}.`, response.status);
  }
  const body = (await response.json().catch(() => undefined)) as { subscriber?: unknown } | undefined;
  if (body === undefined || typeof body.subscriber !== 'object' || body.subscriber === null) throw new RevenueCatApiError('RevenueCat answered without a subscriber.');
  return body.subscriber as RcSubscriber;
}
