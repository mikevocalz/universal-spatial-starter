/**
 * Calls to the CRM endpoints under /payload-api (packages/payload/src/crm).
 * Same transport and errors as the Inbox (inbox/api.ts): web sends the
 * session cookie, native the bearer token, and a non-2xx answer throws an
 * InboxError with the server's message.
 */
import { payloadCall } from '../inbox/api';
import { communicationOf, customerListQuery, type CustomerFilters } from './model';
import type { Communication, ConsentChannel, CrmNote, CustomerList, CustomerRecord, NoteKind } from './types';

/** Customers in the signed-in staff member's scope, one page at a time. */
export const listCustomers = (filters: CustomerFilters) => payloadCall<CustomerList>('GET', `/users/crm?${customerListQuery(filters)}`);

/** One customer's record: profile, Medusa orders and returns, quotes, appointments, conversations and notes. */
export const fetchCustomer = (id: string) => payloadCall<CustomerRecord>('GET', `/users/${encodeURIComponent(id)}/crm`);

/** Adds a note to the customer's activity. Notes are append-only. */
export const addCustomerNote = (id: string, kind: NoteKind, body: string) =>
  payloadCall<{ note: CrmNote }>('POST', `/users/${encodeURIComponent(id)}/crm/notes`, { kind, body }).then((data) => data.note);

/** The signed-in person: id, role and, for a customer, their marketing choices. */
export async function fetchMe(): Promise<{ id: string; role: string | undefined; communication: Communication } | undefined> {
  const data = await payloadCall<{ user?: { id?: number | string; role?: string } | null }>('GET', '/users/me');
  const user = data.user;
  if (!user || user.id === undefined) return undefined;
  return { id: String(user.id), role: user.role, communication: communicationOf(user) };
}

/** Changes one marketing channel. Only the customer can; the server stamps and audits it. */
export async function setMarketingChoice(userId: string, channel: ConsentChannel, value: boolean): Promise<Communication> {
  const data = await payloadCall<{ doc?: unknown }>('PATCH', `/users/${encodeURIComponent(userId)}`, { communication: { [channel]: value } });
  return communicationOf(data.doc);
}
