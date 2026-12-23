import type { SquareToken } from './oauth.ts';

export type MerchantActor = { userId: string; sessionId: string; organizationId: string };
/** Query executor bound to the current transaction; host authorization must use it
 * when checking membership while a store lock is held. */
export type SquareMembershipQuery = {
  query<RowType extends Record<string, unknown> = Record<string, unknown>>(
    sql: string, parameters?: unknown[],
  ): Promise<{ rows: RowType[] }>;
};
export type PendingGrant = MerchantActor & {
  digest: string; startedAt: Date; expiresAt: Date; scopes: string[];
};
export type SquareConnection = {
  organizationId: string; merchantId: string;
  state: 'active' | 'disconnected' | 'revoked';
  scopes: string[];
  authorizedAt: Date; refreshedAt: Date; expiresAt: Date;
  /** Server-only store watermark: last accepted consent start or confirmed disconnect. */
  consentIntentAt?: Date;
  /** Internal server-only value. Null for disconnected/revoked records. */
  token: SquareToken | null;
};
export type RevocationEvent = { eventId: string; merchantId: string; createdAt: Date };
/** Aggregate counts only: no organization, merchant or credential values. */
export type SquareStoreHealth = {
  active: number; disconnected: number; revoked: number;
  refreshDue: number; renewalOverdue: number; expired: number; pendingGrants: number;
  lastRevocationReceivedAt: Date | null;
};
export type SquareHealthWindow = { now: Date; refreshedBefore: Date; expiresBefore: Date; overdueBefore: Date };

/** Each store instance is bound to one Square application and environment.
 * Consume is atomic, grant scopes immutable; save and mutate serialize against
 * disconnect and webhook updates. A Square merchant cannot belong to two
 * organizations in one application/environment. Never return this store from HTTP. */
export interface SquareConnectionStore {
  readonly namespace: string;
  begin(grant: PendingGrant): Promise<void>;
  consume(input: { digest: string; userId: string; sessionId: string; now: Date }): Promise<PendingGrant | null>;
  /** Compare the original consent start to the persisted consent/disconnect watermark, separately from the revocation cutoff. */
  connect(connection: SquareConnection, grantStartedAt?: Date): Promise<void>;
  get(organizationId: string): Promise<SquareConnection | null>;
  /** Optional credential-independent metadata read for recovery after key rotation. */
  getMetadata?(organizationId: string): Promise<Omit<SquareConnection, 'token'> | null>;
  /** Calls update once under a lock; commit the returned record (or no change for null). */
  mutate(organizationId: string, update: (current: SquareConnection) => Promise<SquareConnection | null>): Promise<SquareConnection | null>;
  /** Optional locked full-grant revocation that does not decrypt historical credentials. The callback must authorize the actor and successfully revoke at the provider before returning. */
  disconnect?(organizationId: string, revoke: (merchantId: string, tx: SquareMembershipQuery) => Promise<void>): Promise<void>;
  listDue(now: Date, refreshedBefore: Date, expiresBefore: Date, limit: number, afterOrganizationId?: string): Promise<string[]>;
  recordRevocation(event: RevocationEvent): Promise<boolean>;
  purgeExpiredGrants(now: Date): Promise<void>;
  /** Optional aggregate read for operator monitoring. */
  health?(window: SquareHealthWindow): Promise<SquareStoreHealth>;
  /** Optional: remember the last failed renewal for an organization's health view. */
  recordRefreshFailure?(organizationId: string, at: Date): Promise<void>;
  /** Optional: remember the last webhook delivery whose signature verified. */
  recordWebhookDelivery?(at: Date): Promise<void>;
  /** Optional: monitoring timestamps for one organization. */
  signals?(organizationId: string): Promise<SquareOrganizationSignals>;
}
export type SquareOrganizationSignals = {
  lastRefreshFailureAt: Date | null; lastVerifiedDeliveryAt: Date | null; lastRevocationAt: Date | null;
};
