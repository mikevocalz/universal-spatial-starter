// Access helpers rebuilt from Payload's ecommerce template (templates/ecommerce
// at 9402c41, src/access) on ATELIER's six roles. W5 and later lanes import
// them from `@acme/payload/access`; whether they are also handed to
// @payloadcms/plugin-ecommerce is W5's decision (Medusa may own commerce).
import type { Access, FieldAccess, Where } from 'payload';
import { isServiceAccountUser, readRole, readUserId, type Role, STAFF_ROLES, userHasRole } from './roles.ts';

/** Collection access: only `admin`. */
export const isAdmin: Access = ({ req }) => readRole(req.user) === 'admin';

/** Collection access: anyone, signed in or not. */
export const anyone: Access = () => true;

/**
 * Collection access that no request passes. Writes come only from server code
 * running the Local API with `overrideAccess: true` and the request's `req`.
 */
export const nobody: Access = () => false;

/** Collection access: any signed-in user. */
export const isSignedIn: Access = ({ req }) => readUserId(req.user) !== undefined;

/** Collection access: users holding one of `roles`. */
export function hasRole(roles: readonly Role[]): Access {
  return ({ req }) => userHasRole(req.user, roles);
}

/**
 * Collection access: `admin` sees every document, a signed-in user sees the
 * documents whose `ownerField` (default `customer`) is their id, and anyone
 * else nothing. Returns a query, so list reads filter instead of failing.
 */
export function documentOwner(ownerField = 'customer'): Access {
  return ({ req }) => {
    if (readRole(req.user) === 'admin') return true;
    const id = readUserId(req.user);
    if (id === undefined) return false;
    return { [ownerField]: { equals: id } } satisfies Where;
  };
}

/** {@link documentOwner} on the template's `customer` field. */
export const isDocumentOwner: Access = documentOwner('customer');

/**
 * Collection access: `admin` reads drafts and published documents; everyone
 * else reads published ones only. For collections with `versions.drafts`.
 */
export const adminOrPublishedStatus: Access = ({ req }) => {
  if (readRole(req.user) === 'admin') return true;
  return { _status: { equals: 'published' } } satisfies Where;
};

/** Field access: only `admin`. */
export const adminOnlyFieldAccess: FieldAccess = ({ req }) => readRole(req.user) === 'admin';

/** Field access: only a signed-in `customer`. Staff accounts are not customers. */
export const customerOnlyFieldAccess: FieldAccess = ({ req }) => readRole(req.user) === 'customer';

/** Field access: users holding one of `roles`. */
export function hasRoleField(roles: readonly Role[]): FieldAccess {
  return ({ req }) => userHasRole(req.user, roles);
}

/**
 * Collection access that passes when any of `rules` passes. A `true` wins
 * outright; query results are joined with `or`, so a staff rule and an owner
 * rule can sit on one operation.
 */
export function anyOf(...rules: Access[]): Access {
  return async (args) => {
    const queries: Where[] = [];
    for (const rule of rules) {
      const result = await rule(args);
      if (result === true) return true;
      if (result !== false && typeof result === 'object') queries.push(result);
    }
    if (queries.length === 0) return false;
    return queries.length === 1 ? queries[0]! : { or: queries };
  };
}

/** Staff who write storefront content: pages, product copy and materials. */
export const CONTENT_EDITORS = ['admin', 'merchandiser'] as const satisfies readonly Role[];

/** Staff who upload, replace and approve 3D models: the catalog owners and the designers who build the models. */
export const MODEL_EDITORS = ['admin', 'merchandiser', 'designer'] as const satisfies readonly Role[];

/**
 * Collection access for drafted storefront content: every staff role reads
 * drafts (a sales rep checks a page before a call), everyone else reads
 * published documents only.
 */
export const staffOrPublished: Access = ({ req }) => {
  if (userHasRole(req.user, STAFF_ROLES)) return true;
  return { _status: { equals: 'published' } } satisfies Where;
};

/**
 * Collection access: only the Medusa sync's service account (Prompt 3,
 * section 1 and law 5). Replaces the tutorial's `is_from_medusa` query flag:
 * a query parameter is something any browser can send, an API key is not.
 */
export const isServiceAccount: Access = ({ req }) => isServiceAccountUser(req.user);

/** Field access: only the Medusa sync's service account. */
export const serviceAccountFieldAccess: FieldAccess = ({ req }) => isServiceAccountUser(req.user);
