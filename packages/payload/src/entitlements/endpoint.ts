// `GET /payload-api/entitlements/me`, exactly as the client contract
// (packages/entitlements/src/contract.ts) describes it. Mounted on the
// `entitlements` collection as `/me`: a root endpoint at that path would lose
// to the collection's own `/:id` route. Answers from the server's projections
// only; the client's RevenueCat SDK state is a hint the client shows while
// this loads.
import type { Endpoint } from 'payload';
import { readUserId } from '../access/roles.ts';
import { entitlementsOf } from './read.ts';
import { PRIVATE_HEADERS, unauthenticated } from './require.ts';

export const entitlementsMeEndpoint: Endpoint = {
  path: '/me',
  method: 'get',
  handler: async (req) => {
    const userId = readUserId(req.user);
    if (userId === undefined) return unauthenticated();
    const now = Date.now();
    const entitlements = await entitlementsOf(req, userId, now);
    return Response.json({ userId: String(userId), checkedAt: new Date(now).toISOString(), entitlements }, { headers: PRIVATE_HEADERS });
  },
};
