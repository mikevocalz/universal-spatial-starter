import type { Endpoint, PayloadRequest } from 'payload';
import { readUserId } from '../access/roles.ts';
import { json, readBody } from '../inbox/http.ts';

import { parseProfilePhone, profilePhoneError } from './profile-phone-input.ts';

async function profilePhone(req: PayloadRequest, write: boolean): Promise<Response> {
  if (req.user == null || !('collection' in req.user) || req.user.collection !== 'users') return json({ error: 'Sign in to view your profile.' }, 401);
  const id = readUserId(req.user);
  if (id === undefined) return json({ error: 'Sign in to view your profile.' }, 401);
  // The field is not returned by regular Payload reads, even for staff.
  // This exception is bound to the authenticated account, not any supplied ID.
  const scope = { collection: 'users' as const, id, depth: 0, overrideAccess: true, req };
  if (!write) {
    const user = await req.payload.findByID({ ...scope, select: { profilePhone: true } });
    return json({ profilePhone: user.profilePhone ?? null });
  }
  if (!/^application\/json(?:;|$)/i.test(req.headers.get('content-type') ?? '')) return json({ error: 'JSON required.' }, 415);
  const body = await readBody(req);
  if (!body.ok) return body.response;
  if (Object.keys(body.value).length !== 1) return json({ error: profilePhoneError }, 400);
  const phone = parseProfilePhone(body.value.profilePhone);
  if (phone === undefined) return json({ error: profilePhoneError }, 400);
  const user = await req.payload.update({ ...scope, data: { profilePhone: phone }, select: { profilePhone: true } });
  return json({ profilePhone: user.profilePhone ?? null });
}

export const profilePhoneEndpoints: Endpoint[] = [
  { path: '/profile-phone', method: 'get', handler: (req) => profilePhone(req, false) },
  { path: '/profile-phone', method: 'patch', handler: (req) => profilePhone(req, true) },
];
