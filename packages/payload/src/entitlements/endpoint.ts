// `GET /payload-api/entitlements/me`, exactly as the client contract
// (packages/entitlements/src/contract.ts) describes it. Mounted on the
// `entitlements` collection as `/me`: a root endpoint at that path would lose
// to the collection's own `/:id` route. Answers from the server's projections
// only; the client's RevenueCat SDK state is a hint the client shows while
// this loads.
import type { Endpoint } from 'payload';
import { readUserId } from '../access/roles.ts';
import { demoDb } from '../demo/db.ts';
import { effectiveOf, entitlementsOf } from './read.ts';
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

// The server chooses the account, entitlement, environment and duration. No
// card details or customer-supplied identifiers enter this endpoint.
export const demoEnrollment: Endpoint = {
  path: '/demo-enrollment',
  method: 'post',
  handler: async (req) => {
    if (process.env.ATELIER_DEMO_STORE !== 'true') return new Response(null, { status: 404 });
    const user = readUserId(req.user);
    if (user === undefined) return unauthenticated();
    if (req.headers.get('x-atelier-demo') !== 'studio-plus') return new Response(null, { status: 400 });
    const current = (await effectiveOf(req, user)).studio_plus;
    if (['active', 'cancelled_active_until', 'grace_period'].includes(current.state)) return new Response(null, { status: 204, headers: PRIVATE_HEADERS });
    await demoDb().query(`INSERT INTO payload.demo_memberships(user_id,ends_at) VALUES($1,now()+interval '1 year')
      ON CONFLICT(user_id) DO UPDATE SET ends_at=EXCLUDED.ends_at WHERE demo_memberships.ends_at<=now()`,[user]);
    return new Response(null, { status: 204, headers: PRIVATE_HEADERS });
  },
};
