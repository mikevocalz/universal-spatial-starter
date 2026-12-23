import { createHash, timingSafeEqual } from 'node:crypto';
import { createAuthEndpoint, sensitiveSessionMiddleware } from 'better-auth/api';
import type { BetterAuthPlugin } from 'better-auth';
import pg from 'pg';
import { z } from 'zod';
import { createSquareOrganizationAuthorizer } from '../auth/square/authorization.ts';
import { createSquareTokenCipher } from '../auth/square/crypto.ts';
import { squareMerchant } from '../auth/square/plugin.ts';
import { createSquarePostgresStore } from '../auth/square/postgres.ts';
import { createSquareMerchantService } from '../auth/square/service.ts';
import { createSquareWebhookHandler } from '../auth/square/webhook.ts';
import type { SquareConfigCheck } from '../auth/square/public-types.ts';
import { reportError } from '../hooks.ts';
import { squareHostDatabase } from './database.ts';
import { checkSquareHostEnv, readSquareHostEnv, squareConfigurationValid, SQUARE_ACCESS_TOKEN_PATH, SQUARE_DEVICE_TOKEN_PATH, SQUARE_HEALTH_PATH, SQUARE_REFRESH_PATH, SQUARE_SCHEMA, SQUARE_WEBHOOK_PATH, type SquareHostConfig } from './env.ts';

const ownerRoles = ['owner', 'admin'] as const;
const userId = (value: string): number | null => {
  if (!/^[1-9][0-9]{0,9}$/.test(value)) return null;
  const id = Number(value);
  return id <= 2147483647 ? id : null; // Payload's serial IDs
};
function sameSecret(value: string, expected: string): boolean {
  const digest = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(digest(value), digest(expected));
}
const accessTokenRequest = z.object({
  organizationId: z.string().min(1).max(128),
  merchantId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
  scopes: z.array(z.string().regex(/^[A-Z_]{1,64}$/)).max(50),
}).strict();
const deviceTokenRequest = accessTokenRequest.omit({ scopes: true });
const privateHeaders = { 'Cache-Control': 'private, no-store, max-age=0', 'Referrer-Policy': 'no-referrer' };

export function createSquareHost(config: SquareHostConfig, pool: pg.Pool, configuration: SquareConfigCheck[] = []) {
  // pg emits connection loss on idle clients outside request handlers. Never
  // let that event terminate the host, and never report the raw DB error.
  const onIdleError = () => reportError('webhooks', new Error('Square database idle connection failed'), {});
  pool.on('error', onIdleError);
  const db = squareHostDatabase(pool);
  let readiness: Promise<void> | undefined;
  const ready = () => {
    readiness ??= (async () => {
      const result = await db.query(`SELECT current_user::text AS role, current_schema() AS schema,
        NOT (rolsuper OR rolcreaterole OR rolcreatedb OR rolbypassrls)
        AND NOT has_schema_privilege(current_user, 'square_private', 'CREATE')
        AND has_table_privilege(current_user, 'square_private.square_host_organization', 'SELECT')
        AND has_table_privilege(current_user, 'square_private.square_host_membership', 'SELECT')
        AND NOT has_table_privilege(current_user, 'square_private.square_host_organization', 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        AND NOT has_table_privilege(current_user, 'square_private.square_host_membership', 'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
        AS restricted FROM pg_roles WHERE rolname=current_user`);
      const row = result.rows[0];
      if (row?.role !== config.databaseRole || row?.schema !== SQUARE_SCHEMA || row?.restricted !== true) {
        throw new Error('Square host requires the restricted private-schema role');
      }
    })().catch((error: unknown) => {
      readiness = undefined; // recover after an operator completes migration
      throw error;
    });
    return readiness;
  };
  const store = createSquarePostgresStore(db, config.oauth, createSquareTokenCipher(config.keyring));
  const canManageMerchant = createSquareOrganizationAuthorizer({
    async lookupMembership(organizationId, actorId, tx) {
      const id = userId(actorId);
      if (id === null) return null;
      await ready();
      const executor = tx ?? db;
      const result = await executor.query<{ role: string }>(
        'SELECT role FROM square_private.square_host_membership WHERE organization_id=$1 AND user_id=$2',
        [organizationId, id],
      );
      return result.rows[0] ?? null;
    },
  });
  const options = {
    config: config.oauth, store, returnURL: config.returnURL, canManageMerchant,
    // A running host passed readSquareHostEnv, so the webhook URL and key are set.
    diagnostics: () => ({ webhookConfigured: Boolean(config.webhookURL && config.webhookKey),
      configurationValid: squareConfigurationValid(configuration) }),
    async onRefreshFailure(organizationId: string) {
      const result = await db.query(`INSERT INTO square_private.square_host_refresh_alert (namespace, organization_id, last_alert_day)
        VALUES ($1,$2,CURRENT_DATE) ON CONFLICT (namespace,organization_id)
        DO UPDATE SET last_alert_day=EXCLUDED.last_alert_day
        WHERE square_host_refresh_alert.last_alert_day < EXCLUDED.last_alert_day RETURNING organization_id`, [store.namespace, organizationId]);
      if (result.rows.length) reportError('webhooks', new Error('Square merchant renewal needs attention'), { organizationId });
    },
  };
  const service = createSquareMerchantService(options);
  const webhook = createSquareWebhookHandler({ store, notificationURL: config.webhookURL, signatureKey: config.webhookKey });
  // This host-only endpoint lists only organizations the current authenticated
  // user can manage; it does not accept an actor ID or role from the browser.
  const organizations = {
    id: 'square-host-organizations',
    endpoints: {
      squareOrganizations: createAuthEndpoint('/square/organizations', { method: 'GET', use: [sensitiveSessionMiddleware] }, async (ctx) => {
        await ready();
        const id = userId(String(ctx.context.session.user.id));
        ctx.setHeader('Cache-Control', 'no-store');
        if (id === null) return ctx.json({ organizations: [], allowedScopes: [] });
        const result = await db.query<{ id: string; name: string; role: string }>(
          'SELECT o.id, o.name, m.role FROM square_private.square_host_membership m JOIN square_private.square_host_organization o ON o.id=m.organization_id WHERE m.user_id=$1 AND m.role=ANY($2::text[]) ORDER BY o.name,o.id',
          [id, ownerRoles],
        );
        return ctx.json({ organizations: result.rows, allowedScopes: config.oauth.allowedScopes ?? ['MERCHANT_PROFILE_READ'] });
      }),
    },
  } satisfies BetterAuthPlugin;

  return {
    plugins: [squareMerchant(options), organizations],
    async handle(request: Request): Promise<Response> {
      const pathname = new URL(request.url).pathname;
      const method = pathname === SQUARE_HEALTH_PATH ? 'GET' : 'POST';
      if (request.method !== method) return new Response(null, { status: 405, headers: { ...privateHeaders, Allow: method } });
      try {
        if (pathname === SQUARE_HEALTH_PATH) {
          // Monitoring shares the scheduler's private bearer secret, so that
          // secret can also read these aggregate counts (never tenant identifiers).
          if (!sameSecret(request.headers.get('authorization') ?? '', 'Bearer ' + config.refreshSecret)) {
            return new Response(null, { status: 401, headers: privateHeaders });
          }
          await ready();
          const health = await service.health();
          // Per-setting checks are platform-level, so only this operator route shows them.
          return Response.json({ ...health, configuration }, { status: health.status === 'ok' ? 200 : 503, headers: privateHeaders });
        }
        if (pathname === SQUARE_WEBHOOK_PATH) {
          await ready();
          const response = await webhook(request);
          return new Response(response.body, { status: response.status, headers: privateHeaders });
        }
        if (pathname === SQUARE_REFRESH_PATH) {
          const authorization = request.headers.get('authorization') ?? '';
          if (!sameSecret(authorization, 'Bearer ' + config.refreshSecret)) return new Response(null, { status: 401, headers: privateHeaders });
          await ready();
          const result = await service.refreshDueConnections();
          return Response.json(result, { status: result.failed === 0 ? 200 : 503, headers: privateHeaders });
        }
        if (pathname === SQUARE_ACCESS_TOKEN_PATH && config.serviceSecret) {
          const authorization = request.headers.get('authorization') ?? '';
          if (!sameSecret(authorization, 'Bearer ' + config.serviceSecret)) return new Response(null, { status: 401, headers: privateHeaders });
          const body = accessTokenRequest.safeParse(await request.json().catch(() => null));
          if (!body.success) return new Response(null, { status: 400, headers: privateHeaders });
          await ready();
          const { organizationId, merchantId, scopes } = body.data;
          // The caller names the merchant it expects, so a binding that went
          // stale on the caller's side never receives another merchant's token.
          const before = await store.get(organizationId);
          if (config.oauth.environment === 'production' && (scopes.some(scope => !config.oauth.allowedScopes?.includes(scope)) || before?.scopes.some(scope => !config.oauth.allowedScopes?.includes(scope)))) return new Response(null, { status: 403, headers: privateHeaders });
          if (before?.state !== 'active' || before.merchantId !== merchantId) return new Response(null, { status: 403, headers: privateHeaders });
          let accessToken: string;
          try { accessToken = await service.getAccessToken(organizationId, scopes); }
          catch { return new Response(null, { status: 403, headers: privateHeaders }); }
          const after = await store.getMetadata?.(organizationId) ?? await store.get(organizationId);
          if (config.oauth.environment === 'production' && after?.scopes.some(scope => !config.oauth.allowedScopes?.includes(scope))) return new Response(null, { status: 403, headers: privateHeaders });
          if (after?.state !== 'active' || after.merchantId !== merchantId) return new Response(null, { status: 403, headers: privateHeaders });
          return Response.json({ accessToken, merchantId, ...(config.oauth.environment === 'production' ? { environment: 'production' } : {}), scopes: after.scopes, expiresAt: after.expiresAt.toISOString() }, { headers: privateHeaders });
        }
        if (pathname === SQUARE_DEVICE_TOKEN_PATH && config.serviceSecret && config.oauth.environment === 'sandbox') {
          const authorization = request.headers.get('authorization') ?? '';
          if (!sameSecret(authorization, 'Bearer ' + config.serviceSecret)) return new Response(null, { status: 401, headers: privateHeaders });
          const body = deviceTokenRequest.safeParse(await request.json().catch(() => null));
          if (!body.success) return new Response(null, { status: 400, headers: privateHeaders });
          await ready();
          const { organizationId, merchantId } = body.data;
          const binding = await store.get(organizationId);
          if (binding?.state !== 'active' || binding.merchantId !== merchantId) return new Response(null, { status: 403, headers: privateHeaders });
          let device: Awaited<ReturnType<typeof service.getDeviceToken>>;
          try { device = await service.getDeviceToken(organizationId); }
          catch { return new Response(null, { status: 403, headers: privateHeaders }); }
          if (device.merchantId !== merchantId) return new Response(null, { status: 403, headers: privateHeaders });
          return Response.json({ accessToken: device.accessToken, merchantId, expiresAt: device.expiresAt.toISOString() }, { headers: privateHeaders });
        }
        return new Response(null, { status: 404, headers: privateHeaders });
      } catch {
        // Do not log SQL errors, connection strings, webhook bodies or headers.
        reportError('webhooks', new Error('Square host request failed'), {});
        return new Response(null, { status: 503, headers: privateHeaders });
      }
    },
    async close() {
      // Keep the sanitized listener attached for late socket errors.
      await pool.end();
    },
  };
}

let singleton: ReturnType<typeof createSquareHost> | undefined;
export function getSquareHost() {
  if (process.env.SQUARE_ENABLED !== 'true') return undefined;
  if (!singleton) {
    const config = readSquareHostEnv(process.env);
    if (!config) return undefined;
    const pool = new pg.Pool({ connectionString: config.databaseURL, max: 4,
      options: '-c search_path=square_private,pg_catalog', connectionTimeoutMillis: 5000, query_timeout: 30000 });
    singleton = createSquareHost(config, pool, checkSquareHostEnv(process.env));
  }
  return singleton;
}

export async function handleSquareHostRequest(request: Request): Promise<Response> {
  try {
    const host = getSquareHost();
    return host ? host.handle(request) : new Response(null, { status: 404, headers: privateHeaders });
  } catch {
    return new Response(null, { status: 503, headers: privateHeaders });
  }
}
