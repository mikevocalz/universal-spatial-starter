import type { PayloadRequest } from 'payload';

/**
 * Whether an account holds Studio+ by the server's own records. This branch
 * has no server-side entitlement store: the RevenueCat webhook,
 * `subscription-projections` and `holdsEntitlement` arrive with PR #64
 * (feat/entitlements-sync, docs/adr/0016 there). Until then the server knows
 * of no Studio+ account, so every account gets the Free limits, which is the
 * safe direction (docs/adr/0014, "The server decides"). Merging #64 replaces
 * the body with `holdsEntitlement(req, userId, 'studio_plus')`.
 */
export async function holdsStudioPlus(req: PayloadRequest, userId: number | string): Promise<boolean> {
  void req;
  void userId;
  return false;
}
