// Type-only module: safe for browser bundles. No runtime imports or values.
import type { SquarePublicStatus } from './service.ts';

/** One server setting, reported without its value. */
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
    lastFailureAt: string | null;
  };
  webhook: {
    configured: boolean;
    /** Last delivery to this application whose signature verified, any event type. */
    lastVerifiedDeliveryAt: string | null;
    /** Last verified revocation for this organization's merchant. */
    lastRevocationAt: string | null;
  };
  configuration: SquareConfigCheck[];
};
