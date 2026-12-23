import {
  exchangeSquareCode, getSquareMerchant, inspectSquareToken, listSquareLocations, mintShortLivedSquareToken, newSquareState,
  refreshSquareToken, resolveSquareScopes, revokeSquareMerchant, SquareProviderError,
  squareAuthorizationURL, squareDeviceScopes, squareStateDigest, validateSquareConfig, type SquareOAuthConfig,
} from './oauth.ts';
import type { SquareOrganizationHealth } from './public-types.ts';
import type { MerchantActor, PendingGrant, SquareConnection, SquareConnectionStore, SquareMembershipQuery, SquareStoreHealth } from './store.ts';

// Six-day target leaves a day of scheduling slack before Square's seven-day recommendation.
export const REFRESH_INTERVAL_MS = 6 * 24 * 60 * 60 * 1000;
const REFRESH_BEFORE_EXPIRY_MS = 24 * 60 * 60 * 1000;
// Square's best practices suggest alerting on an access token older than eight days.
export const RENEWAL_OVERDUE_MS = 8 * 24 * 60 * 60 * 1000;
export type SquareServiceOptions = {
  config: SquareOAuthConfig;
  store: SquareConnectionStore;
  canManageMerchant: (actor: MerchantActor, tx?: SquareMembershipQuery) => Promise<boolean>;
  request?: typeof fetch;
  clock?: () => Date;
  /** Sanitized reporting; the host should connect this to its alerting. */
  onRefreshFailure?: (organizationId: string) => void | Promise<void>;
};
export type SquarePublicStatus = {
  status: 'not_connected' | 'valid' | 'expired' | 'revoked' | 'disconnected' | 'unknown' | 'reauthorization_required';
  /** True until the stored full merchant grant is disconnected or revoked. */
  grantActive?: boolean;
  merchantId?: string;
  scopes: string[];
  expiresAt?: string;
  refreshedAt?: string;
  /** Renewal schedule for an active grant: due at six days, overdue at eight. */
  renewal?: 'current' | 'due' | 'overdue';
};
export type SquareHealth = Omit<SquareStoreHealth, 'lastRevocationReceivedAt'> & {
  /** 'attention' when any active grant is overdue for renewal or already expired. */
  status: 'ok' | 'attention';
  lastRevocationReceivedAt: string | null;
};
/** Host facts for the organization health view; the service has no environment access. */
export type SquareHealthDiagnostics = { webhookConfigured: boolean; configurationValid: boolean };
export class SquareAccessError extends Error {
  constructor() { super('Square merchant permission required'); this.name = 'SquareAccessError'; }
}
export class SquareGrantError extends Error {
  constructor() { super('Invalid or expired Square authorization'); this.name = 'SquareGrantError'; }
}

export function createSquareMerchantService(options: SquareServiceOptions) {
  const { config, store } = options;
  validateSquareConfig(config);
  if (store.namespace !== JSON.stringify([config.environment, config.clientId])) throw new Error('Square store application/environment mismatch');
  const clock = options.clock ?? (() => new Date());
  const request = options.request ?? fetch;
  async function authorize(actor: MerchantActor, tx?: SquareMembershipQuery) {
    if (!(await options.canManageMerchant(actor, tx))) throw new SquareAccessError();
  }
  function due(connection: Pick<SquareConnection, 'refreshedAt' | 'expiresAt'>, now: Date) {
    return now.getTime() - connection.refreshedAt.getTime() >= REFRESH_INTERVAL_MS ||
      connection.expiresAt.getTime() - now.getTime() <= REFRESH_BEFORE_EXPIRY_MS;
  }
  function renewal(connection: Omit<SquareConnection, 'token'>, now: Date): SquarePublicStatus['renewal'] {
    if (now.getTime() - connection.refreshedAt.getTime() >= RENEWAL_OVERDUE_MS) return 'overdue';
    return due(connection, now) ? 'due' : 'current';
  }
  function publicStatus(connection: Omit<SquareConnection, 'token'>, status: SquarePublicStatus['status']): SquarePublicStatus {
    const active = connection.state === 'active';
    return { status, grantActive: active, merchantId: connection.merchantId, scopes: active ? [...connection.scopes] : [],
      expiresAt: connection.expiresAt.toISOString(), refreshedAt: connection.refreshedAt.toISOString(),
      ...(active ? { renewal: renewal(connection, clock()) } : {}) };
  }
  async function refresh(organizationId: string, force = false) {
    return store.mutate(organizationId, async (current) => {
      if (current.state !== 'active' || !current.token) return null;
      if (!force && !due(current, clock())) return null;
      const token = await refreshSquareToken(config, current.token.refresh_token, request);
      if (token.merchant_id !== current.merchantId) throw new Error('Square refresh merchant mismatch');
      const inspected = await inspectSquareToken(config, token, request);
      if (current.scopes.some((scope) => !inspected.scopes.includes(scope))) throw new Error('Square refresh scope mismatch');
      const allowed = config.allowedScopes ?? ['MERCHANT_PROFILE_READ'];
      if (inspected.scopes.some((scope) => !allowed.includes(scope))) throw new Error('Unexpected Square scopes');
      const refreshedAt = clock();
      if (new Date(inspected.expires_at) <= refreshedAt) throw new Error('Square returned an expired access token');
      return { ...current, token, scopes: inspected.scopes, refreshedAt, expiresAt: new Date(inspected.expires_at) };
    });
  }
  async function recordRefreshFailure(organizationId: string) {
    try { await store.recordRefreshFailure?.(organizationId, clock()); } catch { /* health timestamp is best-effort */ }
  }
  async function refreshTracked(organizationId: string, force = false) {
    try { return await refresh(organizationId, force); }
    catch (error) {
      await recordRefreshFailure(organizationId);
      throw error;
    }
  }
  function nextDueAt(connection: Pick<SquareConnection, 'refreshedAt' | 'expiresAt'>): Date {
    return new Date(Math.min(connection.refreshedAt.getTime() + REFRESH_INTERVAL_MS, connection.expiresAt.getTime() - REFRESH_BEFORE_EXPIRY_MS));
  }
  async function readStatus(actor: MerchantActor): Promise<SquarePublicStatus> {
    await authorize(actor);
    let connection: SquareConnection | null;
    try { connection = await store.get(actor.organizationId); }
    catch (error) {
      // Reauthorization can recover a corrupt or old-key ciphertext without
      // exposing it. If the metadata lookup also fails, propagate the error.
      if (!store.getMetadata) throw error;
      const metadata = await store.getMetadata(actor.organizationId);
      if (!metadata || metadata.state !== 'active') throw error;
      return publicStatus(metadata, 'reauthorization_required');
    }
    return connectionStatus(connection);
  }
  async function activeConnection(actor: MerchantActor) {
    await authorize(actor);
    const connection = await store.get(actor.organizationId);
    if (!connection?.token || connection.state !== 'active' || connection.expiresAt <= clock() ||
      !connection.scopes.includes('MERCHANT_PROFILE_READ')) throw new Error('Square connection unavailable');
    await authorize(actor);
    return connection.token;
  }
  async function connectionStatus(connection: SquareConnection | null): Promise<SquarePublicStatus> {
    if (!connection) return { status: 'not_connected', scopes: [] };
    if (connection.state !== 'active') return publicStatus(connection, connection.state);
    if (!connection.token) return publicStatus(connection, 'unknown');
    if (clock().getTime() - connection.refreshedAt.getTime() >= RENEWAL_OVERDUE_MS) {
      try { await options.onRefreshFailure?.(connection.organizationId); } catch { /* host alerting is best-effort */ }
    }
    if (connection.expiresAt <= clock()) return publicStatus(connection, 'expired');
    try {
      const inspected = await inspectSquareToken(config, connection.token, request);
      if (new Date(inspected.expires_at) <= clock()) return publicStatus(connection, 'expired');
      const missing = connection.scopes.some((scope) => !inspected.scopes.includes(scope));
      const result = publicStatus(connection, missing ? 'reauthorization_required' : 'valid');
      return { ...result, scopes: inspected.scopes, expiresAt: inspected.expires_at };
    } catch (error) {
      if (error instanceof SquareProviderError) {
        if (error.code === 'ACCESS_TOKEN_REVOKED') return publicStatus(connection, 'revoked');
        if (error.code === 'ACCESS_TOKEN_EXPIRED') return publicStatus(connection, 'expired');
        if (error.status === 401 || error.status === 403) return publicStatus(connection, 'reauthorization_required');
      }
      return publicStatus(connection, 'unknown');
    }
  }
  return {
    async begin(actor: MerchantActor, requestedScopes: readonly string[] = []) {
      await authorize(actor);
      const existing = store.getMetadata ? await store.getMetadata(actor.organizationId) : await store.get(actor.organizationId);
      const scopes = resolveSquareScopes(config, [...(existing?.state === 'active' ? existing.scopes : []), ...requestedScopes]);
      const state = newSquareState();
      const startedAt = clock();
      await store.begin({ ...actor, digest: squareStateDigest(state), scopes, startedAt,
        expiresAt: new Date(startedAt.getTime() + 10 * 60 * 1000) });
      return { authorizationURL: squareAuthorizationURL(config, state, scopes) };
    },
    async consumeCallback(identity: Pick<MerchantActor, 'userId' | 'sessionId'>, state: string): Promise<PendingGrant> {
      if (!/^[A-Za-z0-9_-]{43}$/.test(state)) throw new SquareGrantError();
      const grant = await store.consume({ ...identity, digest: squareStateDigest(state), now: clock() });
      if (!grant) throw new SquareGrantError();
      await authorize(grant);
      return grant;
    },
    async complete(grant: PendingGrant, code: string) {
      await authorize(grant);
      if (grant.expiresAt <= clock()) throw new SquareGrantError();
      // The approved code arrived after consent. Use the start of exchange,
      // not the time the seller merely opened the consent page, and never a
      // timestamp after token verification (which could hide a racing revoke).
      // Keep the grant start separately for stale callback ordering.
      const authorizedAt = clock();
      const token = await exchangeSquareCode(config, code, request);
      const inspected = await inspectSquareToken(config, token, request);
      if (grant.scopes.some((scope) => !inspected.scopes.includes(scope)) ||
        inspected.scopes.some((scope) => !(config.allowedScopes ?? ['MERCHANT_PROFILE_READ']).includes(scope))) {
        throw new Error('Square authorization scope mismatch');
      }
      // Recheck after the external call: membership may have changed.
      await authorize(grant);
      const now = clock();
      if (new Date(inspected.expires_at) <= now) throw new Error('Square returned an expired access token');
      await store.connect({ organizationId: grant.organizationId, merchantId: token.merchant_id,
        state: 'active', token, scopes: inspected.scopes, authorizedAt,
        refreshedAt: now, expiresAt: new Date(inspected.expires_at) }, grant.startedAt);
    },
    status: readStatus,
    async refresh(actor: MerchantActor) {
      await authorize(actor);
      return connectionStatus(await refreshTracked(actor.organizationId, true));
    },
    async locations(actor: MerchantActor) {
      return listSquareLocations(config, (await activeConnection(actor)).access_token, request);
    },
    async merchant(actor: MerchantActor) {
      return getSquareMerchant(config, await activeConnection(actor), request);
    },
    /** Read-only health for one organization. Never returns token or secret values. */
    async organizationHealth(actor: MerchantActor, diagnostics: SquareHealthDiagnostics): Promise<SquareOrganizationHealth> {
      const connection = await readStatus(actor);
      const allowed = [...(config.allowedScopes ?? ['MERCHANT_PROFILE_READ'])].sort();
      let merchant: SquareOrganizationHealth['merchant'] = null;
      let locations: SquareOrganizationHealth['locations'] = null;
      let detailsUnavailable = false;
      if (connection.status === 'valid' && connection.scopes.includes('MERCHANT_PROFILE_READ')) {
        try {
          const token = await activeConnection(actor);
          const [profile, found] = await Promise.all([getSquareMerchant(config, token, request),
            listSquareLocations(config, token.access_token, request)]);
          merchant = { id: profile.id, businessName: profile.business_name ?? null };
          locations = found.map((location) => ({ id: location.id, name: location.name ?? null, status: location.status ?? null }));
        } catch { detailsUnavailable = true; }
      }
      const signals = store.signals ? await store.signals(actor.organizationId) : null;
      const lastRenewedAt = connection.grantActive === true ? connection.refreshedAt ?? null : null;
      const dueAt = lastRenewedAt && connection.expiresAt
        ? nextDueAt({ refreshedAt: new Date(lastRenewedAt), expiresAt: new Date(connection.expiresAt) }).toISOString() : null;
      const iso = (value: Date | null | undefined) => value ? value.toISOString() : null;
      return {
        organizationId: actor.organizationId,
        checkedAt: clock().toISOString(),
        connection,
        merchant,
        scopes: { granted: [...connection.scopes].sort(), allowed, notGranted: allowed.filter((scope) => !connection.scopes.includes(scope)) },
        locations,
        detailsUnavailable,
        renewal: {
          lastRenewedAt,
          nextDueAt: dueAt,
          status: connection.renewal ?? null,
          lastFailureAt: iso(signals?.lastRefreshFailureAt),
        },
        webhook: { configured: diagnostics.webhookConfigured, lastVerifiedDeliveryAt: iso(signals?.lastVerifiedDeliveryAt),
          lastRevocationAt: iso(signals?.lastRevocationAt) },
        configurationValid: diagnostics.configurationValid,
      };
    },
    async disconnect(actor: MerchantActor) {
      await authorize(actor);
      const revoke = async (merchantId: string, tx?: SquareMembershipQuery) => {
        // Recheck membership on the already-held transaction connection. A
        // second pool checkout deadlocks when the host pool has max=1.
        await authorize(actor, tx);
        // A general 401/403/404 does not prove the application grant is gone.
        // Preserve the connection on any unsuccessful revoke; a signed full
        // revocation webhook can also establish that the grant was removed.
        await revokeSquareMerchant(config, merchantId, request);
      };
      if (store.disconnect) await store.disconnect(actor.organizationId, revoke);
      else await store.mutate(actor.organizationId, async (current) => {
        if (current.state !== 'active') return null;
        await revoke(current.merchantId);
        return { ...current, state: 'disconnected', token: null };
      });
      return { connected: false };
    },
    /** Server-only integration hook. Caller must authorize its business operation
     * for the specified organization; never expose this method as an HTTP endpoint. */
    async getAccessToken(organizationId: string, requiredScopes: readonly string[]) {
      // Plain read first: only a due connection takes the organization lock
      // and makes Square calls inside the transaction.
      const current = await store.get(organizationId);
      const connection = current?.state === 'active' && current.token && due(current, clock())
        ? await refreshTracked(organizationId) : current;
      if (!connection?.token || connection.state !== 'active' || connection.expiresAt <= clock() ||
        requiredScopes.some((scope) => !connection.scopes.includes(scope))) {
        throw new Error('Square connection or permission unavailable');
      }
      return connection.token.access_token;
    },
    /** Operator monitoring: aggregate counts for this application and environment.
     * Server-only; the host must authenticate the caller (never a merchant session). */
    async health(): Promise<SquareHealth> {
      if (!store.health) throw new Error('Square store does not report health');
      const now = clock();
      const counts = await store.health({ now, refreshedBefore: new Date(now.getTime() - REFRESH_INTERVAL_MS),
        expiresBefore: new Date(now.getTime() + REFRESH_BEFORE_EXPIRY_MS), overdueBefore: new Date(now.getTime() - RENEWAL_OVERDUE_MS) });
      return { status: counts.renewalOverdue > 0 || counts.expired > 0 ? 'attention' : 'ok', ...counts,
        lastRevocationReceivedAt: counts.lastRevocationReceivedAt?.toISOString() ?? null };
    },
    /** Server-only, like getAccessToken: a 24-hour token holding only the Mobile Payments SDK
     * scopes, for one staff device. Refuses unless the stored grant already holds every one of
     * them. Nothing is stored; the full-scope token and the refresh token stay here. */
    async getDeviceToken(organizationId: string) {
      const connection = await store.get(organizationId);
      if (!connection?.token || connection.state !== 'active' || connection.expiresAt <= clock() ||
        squareDeviceScopes.some((scope) => !connection.scopes.includes(scope))) {
        throw new Error('Square connection or permission unavailable');
      }
      const minted = await mintShortLivedSquareToken(config, connection.token.refresh_token, squareDeviceScopes, request);
      if (minted.merchant_id !== connection.merchantId) throw new Error('Square device token merchant mismatch');
      // ObtainToken does not list scopes; the token status call does.
      const inspected = await inspectSquareToken(config, minted, request);
      const expiresAt = new Date(inspected.expires_at);
      const now = clock();
      if (inspected.scopes.length !== squareDeviceScopes.length || squareDeviceScopes.some((scope) => !inspected.scopes.includes(scope)) ||
        expiresAt <= now || expiresAt.getTime() - now.getTime() > 25 * 60 * 60 * 1000) {
        throw new Error('Square device token is not short-lived and scoped');
      }
      return { accessToken: minted.access_token, merchantId: connection.merchantId, expiresAt };
    },
    /** Run from a durable scheduler at least daily. Each organization is locked
     * during refresh, so concurrent workers re-check the due threshold. */
    async refreshDueConnections(limit = 100) {
      const now = clock();
      await store.purgeExpiredGrants(now);
      const size = Number.isFinite(limit) ? Math.max(1, Math.min(500, Math.floor(limit))) : 100;
      let examined = 0, failed = 0;
      let cursor: string | undefined;
      // Keyset scan: a failing seller cannot starve later sellers.
      while (true) {
        const organizations = await store.listDue(now, new Date(now.getTime() - REFRESH_INTERVAL_MS),
          new Date(now.getTime() + REFRESH_BEFORE_EXPIRY_MS), size, cursor);
        for (const organizationId of organizations) {
          examined++;
          try { await refresh(organizationId); }
          catch {
            failed++;
            await recordRefreshFailure(organizationId);
            try { await options.onRefreshFailure?.(organizationId); } catch { /* alerting must not interrupt other merchants */ }
          }
        }
        if (organizations.length < size) break;
        const next = organizations.at(-1);
        if (!next || (cursor !== undefined && next <= cursor)) throw new Error('Invalid Square store pagination');
        cursor = next;
      }
      return { examined, failed };
    },
  };
}
export type SquareMerchantService = ReturnType<typeof createSquareMerchantService>;
