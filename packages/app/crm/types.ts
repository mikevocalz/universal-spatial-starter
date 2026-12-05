/**
 * What the CRM endpoints answer (packages/payload/src/crm/endpoints.ts and
 * medusa-history.ts). Kept as plain types here, so client code never imports
 * the server package. The server builds every answer field by field and
 * scopes it to the signed-in staff member before it leaves Payload.
 */

export const CUSTOMER_SEGMENTS = ['trade', 'vip', 'design-client', 'first-purchase', 'lapsed'] as const;
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number];

export const NOTE_KINDS = ['note', 'call', 'email', 'visit'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export const CONSENT_CHANNELS = ['email', 'sms', 'push'] as const;
export type ConsentChannel = (typeof CONSENT_CHANNELS)[number];

/** Longest note the server accepts, in characters. */
export const MAX_NOTE_LENGTH = 2000;

/** Roles that open the CRM. Advisors see only the customers assigned to them. */
export const CRM_ROLES = ['admin', 'ops', 'sales-rep', 'designer'] as const;

export interface PersonRef {
  readonly id: string;
  readonly name: string;
}

export interface CrmPermissions {
  readonly canAddNote: boolean;
  readonly canEditSegments: boolean;
  readonly canAssignAdvisor: boolean;
  readonly canEditLocation: boolean;
  readonly canExport: boolean;
}

export interface CustomerRow {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly createdAt: string;
  readonly commerceLinked: boolean;
  readonly segments: readonly CustomerSegment[];
  readonly advisor: PersonRef | null;
  readonly location: { readonly city: string | null; readonly region: string | null; readonly country: string | null };
  readonly consent: Readonly<Record<ConsentChannel, boolean>>;
}

export interface CustomerList {
  readonly customers: readonly CustomerRow[];
  readonly page: number;
  readonly totalPages: number;
  readonly totalDocs: number;
  readonly permissions: CrmPermissions;
}

export interface CustomerProfile extends CustomerRow {
  readonly medusaCustomerId: string | null;
  readonly location: { readonly city: string | null; readonly region: string | null; readonly country: string | null; readonly timeZone: string | null };
  readonly consentUpdatedAt: string | null;
}

export interface CrmOrder {
  readonly id: string;
  readonly displayId: number | null;
  readonly status: string;
  readonly paymentStatus: string | null;
  readonly fulfillmentStatus: string | null;
  readonly createdAt: string;
  readonly currencyCode: string;
  readonly total: number | null;
}

export interface CrmReturn {
  readonly id: string;
  readonly orderId: string;
  readonly displayId: number | null;
  readonly status: string;
  readonly createdAt: string;
  readonly receivedAt: string | null;
  readonly refundAmount: number | null;
}

export type CommerceHistory =
  | { readonly state: 'not_configured' }
  | { readonly state: 'not_linked' }
  | { readonly state: 'unavailable'; readonly message: string }
  | { readonly state: 'ok'; readonly orders: readonly CrmOrder[]; readonly hasMoreOrders: boolean; readonly returns: readonly CrmReturn[] };

export interface CrmQuote {
  readonly id: string;
  readonly title: string;
  readonly status: string;
  readonly total: number | null;
  readonly currencyCode: string;
  readonly createdAt: string;
  readonly staff: PersonRef | null;
}

export interface CrmAppointment {
  readonly id: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly status: string;
  readonly staff: PersonRef | null;
}

export interface CrmConversation {
  readonly id: string;
  readonly subject: string;
  readonly status: string;
  readonly lastMessageAt: string | null;
  readonly createdAt: string;
  readonly staff: PersonRef | null;
}

export interface CrmNote {
  readonly id: string;
  readonly kind: NoteKind;
  readonly body: string;
  readonly createdAt: string;
  readonly author: PersonRef | null;
}

export interface Page<T> {
  readonly items: readonly T[];
  readonly hasMore: boolean;
}

export interface ActivityEntry {
  readonly kind: 'order' | 'return' | 'quote' | 'appointment' | 'conversation' | 'note';
  readonly id: string;
  readonly at: string;
  readonly label: string;
}

export interface CustomerRecord {
  readonly customer: CustomerProfile;
  readonly commerce: CommerceHistory;
  readonly quotes: Page<CrmQuote>;
  readonly appointments: Page<CrmAppointment>;
  readonly conversations: Page<CrmConversation>;
  readonly notes: Page<CrmNote>;
  readonly activity: readonly ActivityEntry[];
  readonly permissions: CrmPermissions;
}

/** The signed-in customer's own marketing choices, from `users/me`. */
export type Communication = Readonly<Record<ConsentChannel, boolean>> & { readonly consentUpdatedAt: string | null };
