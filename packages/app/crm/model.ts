/**
 * Pure helpers for the CRM screens: the list query the server parses
 * (packages/payload/src/crm/endpoints.ts `parseFilters`), and how a
 * `users/me` answer becomes the customer's own marketing choices. No React
 * and no network, so `node --test` covers them.
 */
import { CONSENT_CHANNELS, CRM_ROLES, type Communication, type CustomerSegment } from './types.ts';

export interface CustomerFilters {
  /** Name or email. */
  readonly q: string;
  readonly segment: CustomerSegment | null;
  /** Only the customers assigned to the signed-in advisor. */
  readonly mine: boolean;
  readonly page: number;
}

export const NO_FILTERS: CustomerFilters = { q: '', segment: null, mine: false, page: 1 };

/** Longest search the server accepts. */
export const MAX_QUERY_LENGTH = 120;

/** The query string for `GET /users/crm`. Empty filters are left out. */
export function customerListQuery(filters: CustomerFilters): string {
  const query = new URLSearchParams();
  const q = filters.q.trim().slice(0, MAX_QUERY_LENGTH);
  if (q !== '') query.set('q', q);
  if (filters.segment !== null) query.set('segment', filters.segment);
  if (filters.mine) query.set('advisor', 'me');
  if (filters.page > 1) query.set('page', String(Math.floor(filters.page)));
  query.set('limit', '25');
  query.set('sort', 'name');
  return query.toString();
}

/** True for a role that opens the CRM screens. The server checks again. */
export function opensCrm(role: string | undefined): boolean {
  return role !== undefined && (CRM_ROLES as readonly string[]).includes(role);
}

/** The customer's marketing choices from a `users/me` user; every channel is off until they opt in. */
export function communicationOf(user: unknown): Communication {
  const group = typeof user === 'object' && user !== null && 'communication' in user ? user.communication : undefined;
  const read = (key: string): unknown => (typeof group === 'object' && group !== null && key in group ? Reflect.get(group, key) : undefined);
  const stamp = read('consentUpdatedAt');
  return {
    email: read('email') === true,
    sms: read('sms') === true,
    push: read('push') === true,
    consentUpdatedAt: typeof stamp === 'string' && stamp !== '' ? stamp : null,
  };
}

/** The channels a customer has opted in to, in a fixed order. */
export function optedIn(consent: Readonly<Record<(typeof CONSENT_CHANNELS)[number], boolean>>): (typeof CONSENT_CHANNELS)[number][] {
  return CONSENT_CHANNELS.filter((channel) => consent[channel]);
}
