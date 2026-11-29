/**
 * The roles `users.role` can hold. Every account holds exactly one. A sign-up
 * is always `customer`; staff roles are set by an admin (ATELIER master prompt
 * §W4, "Roles"). The same six names drive the nav registry
 * (`tooling/verify-routes.mjs`).
 */
export const ROLES = ['customer', 'sales-rep', 'designer', 'merchandiser', 'ops', 'admin'] as const;

/** One of {@link ROLES}. */
export type Role = (typeof ROLES)[number];

/** Roles that may open the Payload admin. Customers never can. */
export const STAFF_ROLES = ['sales-rep', 'designer', 'merchandiser', 'ops', 'admin'] as const satisfies readonly Role[];

/** One of {@link STAFF_ROLES}. */
export type StaffRole = (typeof STAFF_ROLES)[number];

/** The role a new account gets. */
export const DEFAULT_ROLE: Role = 'customer';

/** True when `value` is one of {@link ROLES}. */
export function isRole(value: unknown): value is Role {
  return typeof value === 'string' && (ROLES as readonly string[]).includes(value);
}

/**
 * The role of a signed-in user, or `undefined` for an anonymous request, a
 * user without a role, or a value that is not one of {@link ROLES}. Unknown
 * values never grant anything.
 */
export function readRole(user: unknown): Role | undefined {
  if (typeof user !== 'object' || user === null || !('role' in user)) return undefined;
  const role = (user as { role: unknown }).role;
  return isRole(role) ? role : undefined;
}

/**
 * The signed-in person's `users` id, or `undefined` without one. A service
 * account's id is a row in another table, so it never counts: without this, a
 * service account with id 7 would match "own" rules written for user 7.
 */
export function readUserId(user: unknown): number | string | undefined {
  if (typeof user !== 'object' || user === null || !('id' in user)) return undefined;
  const collection = (user as { collection?: unknown }).collection;
  if (collection !== undefined && collection !== 'users') return undefined;
  const id = (user as { id: unknown }).id;
  return typeof id === 'number' || typeof id === 'string' ? id : undefined;
}

/** True when `user` holds one of `roles`. */
export function userHasRole(user: unknown, roles: readonly Role[]): boolean {
  const role = readRole(user);
  return role !== undefined && roles.includes(role);
}

/** The slug of the machine-account collection Medusa's sync signs in with (collections/ServiceAccounts.ts). */
export const SERVICE_ACCOUNTS = 'service-accounts';

/**
 * True when the request was authenticated by a service account's API key.
 * Payload's API-key strategy sets `collection` on the user it returns
 * (payload/dist/auth/strategies/apiKey.js, `user.collection = collectionConfig.slug`),
 * and only that strategy authenticates this collection. A Better Auth user
 * always carries `collection: 'users'`.
 */
export function isServiceAccountUser(user: unknown): boolean {
  return typeof user === 'object' && user !== null && (user as { collection?: unknown }).collection === SERVICE_ACCOUNTS;
}
