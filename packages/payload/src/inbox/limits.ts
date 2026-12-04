// Size limits for the Inbox (W8). One place, so the collections, the endpoints
// and the client copy agree.

/** Longest message body, in characters. */
export const MAX_MESSAGE_LENGTH = 4000;
/** Longest conversation subject. */
export const MAX_SUBJECT_LENGTH = 160;
/** Preview of the last message shown in the conversation list. */
export const PREVIEW_LENGTH = 140;
/** Messages returned per page. */
export const MESSAGE_PAGE_SIZE = 50;
/** Largest JSON body any Inbox endpoint reads. */
export const MAX_INBOX_BODY_BYTES = 32 * 1024;
/** Lines on one quote. */
export const MAX_QUOTE_LINES = 40;
/** Units of one variant on a quote line: the bag's own line limit (@acme/commerce/storefront/bag-store, MAX_LINE_QUANTITY). */
export const MAX_QUOTE_QUANTITY = 8;
/** Longest opaque id accepted from a client (Medusa variant ids, room ids). */
export const MAX_REF_LENGTH = 128;
/** Consultation length bounds, in minutes. */
export const MIN_SLOT_MINUTES = 15;
export const MAX_SLOT_MINUTES = 120;
/** How early a participant may join a booked call, in minutes. */
export const JOIN_EARLY_MINUTES = 10;
/** Push tokens kept per user; the oldest is dropped past this. */
export const MAX_PUSH_TOKENS_PER_USER = 10;

/** Staff roles that take conversations and run consultations. */
export const ADVISOR_ROLES = ['sales-rep', 'designer'] as const;
/** Staff roles that may build a quote. */
export const QUOTE_ROLES = ['designer', 'sales-rep', 'admin'] as const;
/** Staff roles that may reassign a conversation to another advisor. */
export const ASSIGN_ROLES = ['admin', 'ops'] as const;
/** What a customer is asking about; decides which advisors may take the thread. */
export const TOPICS = ['sales', 'design'] as const;
export type Topic = (typeof TOPICS)[number];
/** The advisor role that answers each topic. */
export const TOPIC_ROLE: Record<Topic, (typeof ADVISOR_ROLES)[number]> = { sales: 'sales-rep', design: 'designer' };

/** Abuse limits (W8 security review, M3 and M4). */
export const MAX_MESSAGES_PER_MINUTE = 20;
export const MAX_THREADS_STARTED_PER_HOUR = 5;
export const MAX_OPEN_THREADS_PER_CUSTOMER = 10;
export const MAX_ACTIVE_BOOKINGS_PER_CUSTOMER = 3;
export const MAX_QUOTES_PER_HOUR = 30;
/** Open SSE streams one person may hold in one server process. */
export const MAX_STREAMS_PER_USER = 5;
/** Days a sent quote stays acceptable. */
export const QUOTE_VALID_DAYS = 30;

/** Appointment transitions written to the scheduling outbox (collections/SchedulingEvents.ts). */
export const SCHEDULING_EVENT_TYPES = ['appointment.booked', 'appointment.moved', 'appointment.cancelled', 'appointment.reopened'] as const;
export type SchedulingEventType = (typeof SCHEDULING_EVENT_TYPES)[number];
/** Weeks one recurring offer may span, and the slots it may create. */
export const MAX_SERIES_WEEKS = 12;
export const MAX_SERIES_SLOTS = 60;
