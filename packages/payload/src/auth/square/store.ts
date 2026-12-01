import type { SquareToken } from './oauth.ts';

export type MerchantActor = { userId: string; sessionId: string; organizationId: string };
export type PendingGrant = MerchantActor & {
  digest: string; startedAt: Date; expiresAt: Date; scopes: string[];
};
export type SquareConnection = {
  organizationId: string; merchantId: string;
  state: 'active' | 'disconnected' | 'revoked';
  scopes: string[];
  authorizedAt: Date; refreshedAt: Date; expiresAt: Date;
  /** Internal server-only value. Null for disconnected/revoked records. */
  token: SquareToken | null;
};
export type RevocationEvent = { eventId: string; merchantId: string; createdAt: Date };

/** Each store instance is bound to one Square application and environment.
 * Consume is atomic, grant scopes immutable; save and mutate serialize against
 * disconnect and webhook updates. A Square merchant cannot belong to two
 * organizations in one application/environment. Never return this store from HTTP. */
export interface SquareConnectionStore {
  readonly namespace: string;
  begin(grant: PendingGrant): Promise<void>;
  consume(input: { digest: string; userId: string; sessionId: string; now: Date }): Promise<PendingGrant | null>;
  /** The grant start guard prevents a late callback from replacing a connection established after that flow began. */
  connect(connection: SquareConnection, grantStartedAt?: Date): Promise<void>;
  get(organizationId: string): Promise<SquareConnection | null>;
  /** Optional credential-independent metadata read for recovery after key rotation. */
  getMetadata?(organizationId: string): Promise<Omit<SquareConnection, 'token'> | null>;
  /** Calls update once under a lock; commit the returned record (or no change for null). */
  mutate(organizationId: string, update: (current: SquareConnection) => Promise<SquareConnection | null>): Promise<SquareConnection | null>;
  /** Optional locked full-grant revocation that does not decrypt historical credentials. The callback must authorize the actor and successfully revoke at the provider before returning. */
  disconnect?(organizationId: string, revoke: (merchantId: string) => Promise<void>): Promise<void>;
  listDue(now: Date, refreshedBefore: Date, expiresBefore: Date, limit: number, afterOrganizationId?: string): Promise<string[]>;
  recordRevocation(event: RevocationEvent): Promise<boolean>;
  purgeExpiredGrants(now: Date): Promise<void>;
}
