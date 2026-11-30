// `POST /payload-api/stripe/customer`: makes sure the signed-in user has a
// Stripe customer, and answers its id. With STRIPE_CREATE_CUSTOMER_ON_SIGN_UP
// off (the default) the storefront calls it once before checkout, then asks
// `/payload-api/auth/token` for a JWT that carries `stripe_customer_id`, which
// Medusa's Stripe provider reuses as the account holder (docs/adr/0015).
// Without it Medusa would create a second customer for the same person.
import type { Endpoint } from 'payload';
import { commitTransaction, initTransaction, killTransaction } from 'payload';
import { readUserId } from '../access/roles.ts';
import { writeAuditLog } from '../audit/log.ts';
import { lockKey } from '../webhooks/lock.ts';
import { scrubError } from '../webhooks/scrub.ts';
import { readStripeEnv } from './env.ts';
import { stripeClient } from './plugin.ts';

const PRIVATE = { 'Cache-Control': 'private, no-store' } as const;
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: PRIVATE });

export const stripeCustomerEndpoint: Endpoint = {
  path: '/stripe/customer',
  method: 'post',
  handler: async (req) => {
    const userId = readUserId(req.user);
    if (userId === undefined) return json({ errors: [{ message: 'Sign in first.' }] }, 401);
    const env = readStripeEnv(process.env);
    if (env.status !== 'configured') return json({ errors: [{ message: 'Stripe is not configured.' }], status: env.status }, 503);

    const owns = await initTransaction(req);
    try {
      // Two tabs checking out together create one customer, not two.
      await lockKey(req, `atelier:stripe-customer:${String(userId)}`);
      const user = await req.payload.findByID({ collection: 'users', id: userId, depth: 0, overrideAccess: true, req });
      if (typeof user.stripeCustomerId === 'string' && user.stripeCustomerId !== '') {
        if (owns) await commitTransaction(req);
        return json({ stripeCustomerId: user.stripeCustomerId, created: false });
      }
      const customer = await stripeClient(env).customers.create(
        {
          email: user.email,
          ...(typeof user.name === 'string' && user.name !== '' ? { name: user.name } : {}),
          // The same metadata the Better Auth plugin writes at sign-up.
          metadata: { userId: String(userId), customerType: 'user' },
        },
        // A retry after a lost response gets the same customer back (Stripe
        // keeps idempotency keys for 24 hours). `updatedAt` is in the key so
        // that, after `customer.deleted` unlinks the user, the next call makes
        // a new customer instead of replaying the deleted one.
        { idempotencyKey: `atelier-user-${String(userId)}-${String(user.updatedAt)}` },
      );
      await req.payload.update({ collection: 'users', id: userId, data: { stripeCustomerId: customer.id }, depth: 0, overrideAccess: true, req });
      await writeAuditLog(req, {
        action: 'stripe.customer.created',
        actorType: 'user',
        subjectType: 'users',
        subjectId: userId,
        before: { stripeCustomerId: null },
        after: { stripeCustomerId: customer.id },
      });
      if (owns) await commitTransaction(req);
      return json({ stripeCustomerId: customer.id, created: true });
    } catch (error) {
      if (owns) await killTransaction(req).catch(() => undefined);
      req.payload.logger.error({ err: new Error(scrubError(error)) }, 'stripe customer creation failed');
      return json({ errors: [{ message: 'Could not reach Stripe. Try again.' }] }, 502);
    }
  },
};
