// Room projects over Payload's REST API (`/payload-api/room-projects`), as
// the signed-in person: the session cookie on web, the bearer header on
// native. The transport is the one the entitlements check uses
// (account/auth-client, `entitlementsTransport`).
import { fromPayload, toPayload, type RoomProject } from './room.ts';

export interface RoomsTransport {
  readonly baseUrl: string;
  readonly credentials: RequestCredentials;
  readonly headers?: () => Promise<Record<string, string>>;
}

/** Why a call failed, in the terms the screens act on. */
export type RoomsFailure = 'signed-out' | 'limit' | 'not-found' | 'invalid' | 'offline' | 'server';

export type RoomsResult<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: RoomsFailure; readonly message?: string };

const PATH = '/payload-api/room-projects';

async function call(transport: RoomsTransport, path: string, init: RequestInit = {}): Promise<RoomsResult<unknown>> {
  let response: Response;
  try {
    const headers = { accept: 'application/json', ...(init.body ? { 'content-type': 'application/json' } : {}), ...((await transport.headers?.()) ?? {}) };
    response = await fetch(`${transport.baseUrl.replace(/\/$/, '')}${PATH}${path}`, { ...init, credentials: transport.credentials, headers });
  } catch {
    return { ok: false, failure: 'offline' };
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok) return { ok: true, value: body };
  const data = typeof body === 'object' && body !== null ? (body as { errors?: { message?: string; data?: { error?: string } }[]; error?: string }) : {};
  const first = data.errors?.[0];
  if (response.status === 401) return { ok: false, failure: 'signed-out' };
  if (response.status === 403 && (first?.data?.error === 'entitlement_required' || data.error === 'entitlement_required')) return { ok: false, failure: 'limit' };
  if (response.status === 403) return { ok: false, failure: 'signed-out' };
  if (response.status === 404) return { ok: false, failure: 'not-found' };
  if (response.status === 400) return { ok: false, failure: 'invalid', message: first?.message };
  return { ok: false, failure: 'server' };
}

const map = <T, U>(result: RoomsResult<T>, fn: (value: T) => U | null): RoomsResult<U> => {
  if (!result.ok) return result;
  const value = fn(result.value);
  return value === null ? { ok: false, failure: 'server' } : { ok: true, value };
};

/** The signed-in person's rooms, newest change first. Access rules limit the list to their own. */
export async function listRooms(transport: RoomsTransport): Promise<RoomsResult<RoomProject[]>> {
  const result = await call(transport, '?depth=1&limit=50&sort=-updatedAt');
  return map(result, (body) => {
    const docs = (body as { docs?: unknown }).docs;
    return Array.isArray(docs) ? docs.map(fromPayload).filter((p): p is RoomProject => p !== null) : null;
  });
}

export async function getRoom(transport: RoomsTransport, id: string): Promise<RoomsResult<RoomProject>> {
  return map(await call(transport, `/${encodeURIComponent(id)}?depth=2`), fromPayload);
}

/** Creates or updates; answers the saved room as the server stored it. */
export async function saveRoom(transport: RoomsTransport, project: RoomProject): Promise<RoomsResult<RoomProject>> {
  const body = JSON.stringify(toPayload(project));
  const result = project.id
    ? await call(transport, `/${encodeURIComponent(project.id)}?depth=2`, { method: 'PATCH', body })
    : await call(transport, '?depth=2', { method: 'POST', body });
  return map(result, (value) => fromPayload((value as { doc?: unknown }).doc));
}

export async function deleteRoom(transport: RoomsTransport, id: string): Promise<RoomsResult<true>> {
  return map(await call(transport, `/${encodeURIComponent(id)}`, { method: 'DELETE' }), () => true as const);
}
