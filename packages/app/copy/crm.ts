/**
 * Customer records (staff) and the customer's own marketing choices. These
 * strings live only here until the `crm-customers` and `crm-customer` Payload
 * globals hold them. The words match the Payload admin's customer panel
 * (packages/payload/src/admin/CustomerCrmPanel.tsx).
 */
import type { CustomerSegment, NoteKind } from '../crm/types';

export const crmCopy = {
  listTitle: 'Customers',
  detailTitle: 'Customer',
  loading: 'Loading customers',
  loadingOne: 'Loading this customer',
  signedOutHeading: 'Sign in to see customers',
  signedOutBody: 'Customer records are for ATELIER staff. Sign in with your staff account.',
  signIn: 'Sign in',
  notStaffHeading: 'Customer records are for staff',
  notStaffBody: 'Your account can’t open customer records. If you work at ATELIER, ask an admin to give your account a staff role.',

  searchLabel: 'Search by name or email',
  segmentLabel: 'Segment',
  anySegment: 'All segments',
  mineOnly: 'Only my customers',
  listHeading: 'Customers',
  count: (shown: number, total: number) => (total === 1 ? '1 customer' : `${shown} of ${total} customers`),
  emptyHeading: 'No customers match',
  emptyBody: 'Try a shorter search or another segment. Advisors see only the customers assigned to them.',
  nextPage: 'Next page',
  previousPage: 'Previous page',
  loadFailed: 'Couldn’t load customers. Check your connection, then try again.',
  retry: 'Try again',
  unassigned: 'Unassigned',
  noSegments: 'No segments',
  linked: 'Store account linked',
  notLinked: 'No store account yet',

  notFoundHeading: 'Customer not available',
  notFoundBody: 'This customer isn’t assigned to you, or no longer exists.',
  backToList: 'Back to customers',
  profileHeading: 'Profile',
  email: 'Email',
  advisor: 'Advisor',
  segments: 'Segments',
  consent: 'Marketing consent',
  noConsent: 'None given',
  consentNote: 'Only the customer can change their marketing consent, from their account.',
  location: 'Location',
  notGiven: 'Not given',

  ordersHeading: 'Orders and returns',
  notConfigured: 'Medusa isn’t connected, so orders and returns can’t be shown.',
  notLinkedBody: 'No store account is linked to this customer yet. It links the first time they sign in to the shop.',
  ordersUnavailable: (message: string) => `Couldn’t load orders: ${message} Try again in a minute.`,
  noOrders: 'No orders yet.',
  order: (displayId: number | null, id: string) => (displayId === null ? `Order ${id}` : `Order #${displayId}`),
  returnLine: (displayId: number | null, id: string) => (displayId === null ? `Return ${id}` : `Return #${displayId}`),
  quotesHeading: 'Quotes',
  noQuotes: 'No quotes yet.',
  appointmentsHeading: 'Appointments',
  noAppointments: 'No appointments booked.',
  conversationsHeading: 'Conversations',
  noConversations: 'No conversations yet.',
  latestOnly: (what: string) => `Showing the latest 20 ${what}.`,

  activityHeading: 'Recent activity',
  noActivity: 'No activity yet.',

  notesHeading: 'Notes',
  noNotes: 'No notes yet. The customer never sees staff notes.',
  noteKindLabel: 'Type',
  noteLabel: 'Note',
  noteHint: 'Staff only. Notes can’t be edited; add a new note to correct one.',
  noteRequired: 'Write the note first.',
  addNote: 'Add note',
  adding: 'Adding',
  noteAdded: 'Note added.',
  noteFailed: (message: string) => `Note not added: ${message}`,
  formerStaff: 'Former staff member',

  accountRow: 'Customers',
  accountRowNote: 'Customer records, orders, quotes and notes.',
} as const;

export const SEGMENT_LABELS: Record<CustomerSegment, string> = {
  trade: 'Trade',
  vip: 'VIP',
  'design-client': 'Design client',
  'first-purchase': 'First purchase',
  lapsed: 'Lapsed',
};

export const NOTE_KIND_LABELS: Record<NoteKind, string> = { note: 'Note', call: 'Call', email: 'Email', visit: 'Visit' };

export const CONSENT_LABELS = { email: 'Email', sms: 'Text messages', push: 'Push notifications' } as const;

/** The customer's own choices on the Account screen. Order updates are a separate section, sent by Medusa. */
export const marketingCopy = {
  heading: 'News from ATELIER',
  body: 'New collections, showroom events and offers. All off until you turn one on, and order updates aren’t affected.',
  email: 'Email',
  sms: 'Text messages',
  push: 'Push notifications',
  updated: (when: string) => `Last changed ${when}.`,
  unavailable: 'We couldn’t load these choices. Check your connection, then try again.',
  saveFailed: 'That change wasn’t saved. Try again.',
  retry: 'Try again',
} as const;
