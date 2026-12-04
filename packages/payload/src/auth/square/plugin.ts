import type { BetterAuthPlugin } from 'better-auth';
import { APIError, createAuthEndpoint, sensitiveSessionMiddleware } from 'better-auth/api';
import { z } from 'zod';
import { validateSquareURL } from './oauth.ts';
import { createSquareMerchantService, SquareAccessError, SquareGrantError, type SquareHealthDiagnostics, type SquareServiceOptions } from './service.ts';

export type SquarePluginOptions = SquareServiceOptions & {
  /** Fixed first-party merchant settings page, never supplied by the browser. */
  returnURL: string;
  /** Host facts for GET /square/health: webhook setup and overall setting validity (never values). */
  diagnostics?: () => SquareHealthDiagnostics;
};
const org = z.object({ organizationId: z.string().min(1).max(128) });
const scopes = z.array(z.string().regex(/^[A-Z][A-Z0-9_]{1,79}$/)).max(50).optional();
const callbackQuery = z.object({
  state: z.string().max(2048).optional(),
  code: z.string().min(1).max(2048).optional(),
  error: z.string().max(100).optional(),
  error_description: z.string().max(2048).optional(),
});
type SessionShape = { user: { id: string | number }; session: { id: string | number } };
function identity(session: SessionShape) {
  return { userId: String(session.user.id), sessionId: String(session.session.id) };
}
async function safe<T>(run: () => Promise<T>): Promise<T> {
  try { return await run(); }
  catch (error) {
    if (error instanceof SquareAccessError) throw new APIError('FORBIDDEN', { message: 'Square merchant permission required' });
    if (error instanceof SquareGrantError) throw new APIError('BAD_REQUEST', { message: 'Invalid or expired Square authorization' });
    throw new APIError('BAD_REQUEST', { message: 'Square operation could not be completed; check the connection and retry' });
  }
}

/** Merchant delegation only. Does not create/link a Better Auth login or expose
 * credentials. The host supplies durable storage and current tenant permission. */
export function squareMerchant(options: SquarePluginOptions) {
  const service = createSquareMerchantService(options);
  const destination = validateSquareURL(options.returnURL, options.config.environment);
  if (destination.search || destination.origin !== new URL(options.config.redirectUri).origin) {
    throw new Error('Square return URL must be a fixed same-origin page without query parameters');
  }
  function returnURL(result: 'connected' | 'denied' | 'failed') {
    const url = new URL(destination);
    url.searchParams.set('square', result);
    return url.toString();
  }
  return {
    id: 'square-merchant',
    rateLimit: [
      { pathMatcher: (path) => ['/square/connect', '/square/callback', '/square/refresh', '/square/disconnect'].includes(path), window: 60, max: 10 },
      { pathMatcher: (path) => ['/square/status', '/square/locations', '/square/merchant', '/square/health'].includes(path), window: 60, max: 30 },
    ],
    endpoints: {
      squareConnect: createAuthEndpoint('/square/connect', {
        method: 'POST', body: org.extend({ scopes }), use: [sensitiveSessionMiddleware],
      }, async (ctx) => {
        const actor = { ...identity(ctx.context.session), organizationId: ctx.body.organizationId };
        return ctx.json(await safe(() => service.begin(actor, ctx.body.scopes)));
      }),
      squareCallback: createAuthEndpoint('/square/callback', {
        // Square sends a top-level GET to the pre-registered URL. The state,
        // session binding and one-use grant authorize this protocol callback.
        method: 'GET', query: callbackQuery, use: [sensitiveSessionMiddleware],
      }, async (ctx) => {
        let outcome: 'connected' | 'denied' | 'failed' = 'failed';
        try {
          if (!ctx.query.state) throw new SquareGrantError();
          const grant = await service.consumeCallback(identity(ctx.context.session), ctx.query.state);
          if (ctx.query.error === 'access_denied') outcome = 'denied';
          else if (!ctx.query.error && ctx.query.code) {
            await service.complete(grant, ctx.query.code);
            outcome = 'connected';
          }
        } catch { /* No code, state, provider errors or credentials in the redirect. */ }
        ctx.setHeader('Cache-Control', 'no-store');
        ctx.setHeader('Referrer-Policy', 'no-referrer');
        throw ctx.redirect(returnURL(outcome));
      }),
      squareStatus: createAuthEndpoint('/square/status', {
        method: 'GET', query: org, use: [sensitiveSessionMiddleware],
      }, async (ctx) => {
        const actor = { ...identity(ctx.context.session), organizationId: ctx.query.organizationId };
        ctx.setHeader('Cache-Control', 'no-store');
        return ctx.json(await safe(() => service.status(actor)));
      }),
      squareLocations: createAuthEndpoint('/square/locations', {
        method: 'GET', query: org, use: [sensitiveSessionMiddleware],
      }, async (ctx) => {
        const actor = { ...identity(ctx.context.session), organizationId: ctx.query.organizationId };
        ctx.setHeader('Cache-Control', 'no-store');
        return ctx.json(await safe(() => service.locations(actor)));
      }),
      squareMerchantProfile: createAuthEndpoint('/square/merchant', {
        method: 'GET', query: org, use: [sensitiveSessionMiddleware],
      }, async (ctx) => {
        const actor = { ...identity(ctx.context.session), organizationId: ctx.query.organizationId };
        ctx.setHeader('Cache-Control', 'no-store');
        return ctx.json(await safe(() => service.merchant(actor)));
      }),
      squareHealth: createAuthEndpoint('/square/health', {
        method: 'GET', query: org, use: [sensitiveSessionMiddleware],
      }, async (ctx) => {
        const actor = { ...identity(ctx.context.session), organizationId: ctx.query.organizationId };
        ctx.setHeader('Cache-Control', 'no-store');
        const diagnostics = options.diagnostics?.() ?? { webhookConfigured: false, configurationValid: false };
        return ctx.json(await safe(() => service.organizationHealth(actor, diagnostics)));
      }),
      squareRefresh: createAuthEndpoint('/square/refresh', {
        method: 'POST', body: org, use: [sensitiveSessionMiddleware],
      }, async (ctx) => {
        const actor = { ...identity(ctx.context.session), organizationId: ctx.body.organizationId };
        return ctx.json(await safe(() => service.refresh(actor)));
      }),
      squareDisconnect: createAuthEndpoint('/square/disconnect', {
        method: 'POST', body: org, use: [sensitiveSessionMiddleware],
      }, async (ctx) => {
        const actor = { ...identity(ctx.context.session), organizationId: ctx.body.organizationId };
        return ctx.json(await safe(() => service.disconnect(actor)));
      }),
    },
  } satisfies BetterAuthPlugin;
}
