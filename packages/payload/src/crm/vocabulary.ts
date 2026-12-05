// The CRM's fixed vocabulary (PR #125), with no server imports, so the admin
// panel (admin/CustomerCrmPanel.tsx) and the server (policy.ts, endpoints.ts)
// share it.

/** Labels staff put on a customer. Fixed, so filters and exports agree. */
export const CUSTOMER_SEGMENTS = ['trade', 'vip', 'design-client', 'first-purchase', 'lapsed'] as const;
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number];

export const SEGMENT_LABELS: Record<CustomerSegment, string> = {
  trade: 'Trade',
  vip: 'VIP',
  'design-client': 'Design client',
  'first-purchase': 'First purchase',
  lapsed: 'Lapsed',
};

/** What a CRM note records. */
export const NOTE_KINDS = ['note', 'call', 'email', 'visit'] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

/** Channels a customer opts in to. All are off until the customer turns one on. */
export const CONSENT_CHANNELS = ['email', 'sms', 'push'] as const;
export type ConsentChannel = (typeof CONSENT_CHANNELS)[number];

/** Longest note, in characters. */
export const MAX_NOTE_LENGTH = 2000;
