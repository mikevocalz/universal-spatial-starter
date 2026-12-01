import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthEndpoint, sessionMiddleware } from 'better-auth/api';
import { z } from 'zod';
import { exchangeSquareCode, newSquareState, squareAuthorizationURL, squareStateDigest, type SquareOAuthConfig, type SquareToken } from './oauth.ts';

type MerchantActor = { userId: string; organizationId: string };
type PendingGrant = MerchantActor & { digest: string; expiresAt: Date };

/** Requires tenant isolation, atomic one-use consumption, expiration,
 * encrypted token storage and merchant/organization uniqueness.
 * No in-memory production adapter is provided. */
export interface SquareConnectionStore {
  begin(grant: PendingGrant): Promise<void>;
  consume(grant: MerchantActor & { digest: string; now: Date }): Promise<boolean>;
  save(actor: MerchantActor, environment: SquareOAuthConfig['environment'], token: SquareToken): Promise<void>;
  status(actor: MerchantActor, environment: SquareOAuthConfig['environment']): Promise<{ connected: boolean; merchantId?: string }>;
}

export type SquarePluginOptions = {
  config: SquareOAuthConfig;
  store: SquareConnectionStore;
  /** Consult current server-side organization membership and permission. */
  canManageMerchant(actor: MerchantActor): Promise<boolean>;
};

const org = z.object({ organizationId: z.string().min(1).max(128) });
export function squareMerchant(options: SquarePluginOptions) {
  async function authorize(actor: MerchantActor) {
    if (!(await options.canManageMerchant(actor))) {
      throw new APIError('FORBIDDEN', { message: 'Merchant permission required' });
    }
  }
  return {
    id: 'square-merchant',
    endpoints: {
      squareConnect: createAuthEndpoint('/square/connect', {
        method: 'POST', body: org, use: [sessionMiddleware],
      }, async (ctx) => {
        const actor = { userId: String(ctx.context.session.user.id), organizationId: ctx.body.organizationId };
        await authorize(actor);
        const state = newSquareState();
        await options.store.begin({ ...actor, digest: squareStateDigest(state), expiresAt: new Date(Date.now() + 600_000) });
        return ctx.json({ authorizationURL: squareAuthorizationURL(options.config, state) });
      }),
      squareComplete: createAuthEndpoint('/square/complete', {
        method: 'POST', use: [sessionMiddleware],
        body: org.extend({ state: z.string().regex(/^[A-Za-z0-9_-]{43}$/), code: z.string().min(1).max(2048) }),
      }, async (ctx) => {
        const actor = { userId: String(ctx.context.session.user.id), organizationId: ctx.body.organizationId };
        await authorize(actor);
        if (!(await options.store.consume({ ...actor, digest: squareStateDigest(ctx.body.state), now: new Date() }))) {
          throw new APIError('BAD_REQUEST', { message: 'Invalid or expired Square authorization' });
        }
        try {
          const token = await exchangeSquareCode(options.config, ctx.body.code);
          await options.store.save(actor, options.config.environment, token);
        } catch {
          throw new APIError('INTERNAL_SERVER_ERROR', { message: 'Square connection failed; restart authorization' });
        }
        return ctx.json({ connected: true });
      }),
      squareStatus: createAuthEndpoint('/square/status', {
        method: 'GET', query: org, use: [sessionMiddleware],
      }, async (ctx) => {
        const actor = { userId: String(ctx.context.session.user.id), organizationId: ctx.query.organizationId };
        await authorize(actor);
        const status = await options.store.status(actor, options.config.environment);
        return ctx.json({ connected: status.connected, merchantId: status.merchantId });
      }),
    },
  } satisfies BetterAuthPlugin;
}
