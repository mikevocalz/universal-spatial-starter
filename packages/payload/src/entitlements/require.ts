// The server-side gate for premium APIs (packages/entitlements/src/contract.ts):
//
//   const denied = await requireEntitlement(req, 'studio_plus');
//   if (denied) return denied;
//
// Answers `null` when the signed-in user holds the entitlement, a 401
// `{ error: 'unauthenticated' }` without a session, and a 403
// `{ error: 'entitlement_required', entitlement }` otherwise. Feature flags
// and anything the client sends are never inputs: only the server's own
// entitlement rows are.
import type { PayloadRequest } from 'payload';
import { readUserId } from '../access/roles.ts';
import type { EntitlementId } from './plans.ts';
import { holdsEntitlement } from './read.ts';

export const PRIVATE_HEADERS = { 'Cache-Control': 'private, no-store' } as const;

export function entitlementRequired(entitlement: EntitlementId): Response {
  return Response.json({ error: 'entitlement_required', entitlement }, { status: 403, headers: PRIVATE_HEADERS });
}

export function unauthenticated(): Response {
  return Response.json({ error: 'unauthenticated' }, { status: 401, headers: PRIVATE_HEADERS });
}

export async function requireEntitlement(req: PayloadRequest, entitlement: EntitlementId): Promise<Response | null> {
  const userId = readUserId(req.user);
  if (userId === undefined) return unauthenticated();
  return (await holdsEntitlement(req, userId, entitlement)) ? null : entitlementRequired(entitlement);
}
