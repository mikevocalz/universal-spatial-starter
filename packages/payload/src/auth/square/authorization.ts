import type { MerchantActor } from './store.ts';

/** The host supplies an authoritative membership lookup (Better Auth
 * organization plugin or equivalent business membership database).
 * Default only owner/admin; global user role and browser-supplied role
 * are never accepted. Use a custom callback for a granular capability. */
export function createSquareOrganizationAuthorizer(options: {
  lookupMembership: (organizationId: string, userId: string) => Promise<{ role: string } | null>;
  allowedRoles?: readonly string[];
}) {
  const allowed = new Set(options.allowedRoles ?? ['owner', 'admin']);
  return async (actor: MerchantActor): Promise<boolean> => {
    const membership = await options.lookupMembership(actor.organizationId, actor.userId);
    return !!membership && membership.role.split(',').map((role) => role.trim()).some((role) => allowed.has(role));
  };
}
