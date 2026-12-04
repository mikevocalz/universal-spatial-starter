// Type-only module: safe for browser bundles. No runtime imports or values.
import type { SquarePublicStatus } from './service.ts';

/** One server setting, reported without its value (operator health route only). */
export type SquareConfigCheck = { name: string; present: boolean; valid: boolean };

/** Read-only connection health for one organization. Holds booleans,
 * timestamps (ISO 8601), scope names, identifiers and counts, never a token,
 * secret or setting value. */
export type SquareOrganizationHealth = {
  organizationId: string;
  checkedAt: string;
  connection: SquarePublicStatus;
  /** Null when not connected, or when Square could not be reached for details. */
  merchant: { id: string; businessName: string | null } | null;
  scopes: { granted: string[]; allowed: string[]; notGranted: string[] };
  locations: { id: string; name: string | null; status: string | null }[] | null;
  /** True when the merchant or location lookup failed for a valid connection. */
  detailsUnavailable: boolean;
  renewal: {
    lastRenewedAt: string | null;
    nextDueAt: string | null;
    status: 'current' | 'due' | 'overdue' | null;
    /** Last failed renewal since the last successful connect or renewal. */
    lastFailureAt: string | null;
  };
  webhook: {
    configured: boolean;
    /** Application-wide (shared by every organization): last delivery whose
     * signature verified, any event type. A replayed signed body also advances it. */
    lastVerifiedDeliveryAt: string | null;
    /** Last verified revocation for this organization's merchant. */
    lastRevocationAt: string | null;
  };
  /** True when every required Square setting is present and valid. The
   * per-setting report is platform-level and served on the operator route. */
  configurationValid: boolean;
};
