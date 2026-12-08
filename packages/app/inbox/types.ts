/**
 * What the Inbox endpoints answer (packages/payload/src/inbox/views.ts and
 * consultations.ts). Kept as plain types here, so client code never imports
 * the server package.
 */

export interface Person {
  readonly id: string;
  readonly name: string;
  readonly side: 'customer' | 'staff';
}

export interface QuoteLine {
  readonly title: string;
  /** The Medusa variant the bag adds. */
  readonly variantId: string | null;
  readonly quantity: number;
  readonly unitPrice: number;
}

export interface Quote {
  readonly id: string;
  readonly title: string;
  readonly note: string | null;
  readonly status: 'sent' | 'accepted' | 'withdrawn';
  readonly currencyCode: string;
  readonly total: number;
  readonly lines: readonly QuoteLine[];
  readonly room: RoomRef | null;
  /** After this the customer can no longer accept. */
  readonly expiresAt: string | null;
}

/** A W7 room project, by id and name. */
export interface RoomRef {
  readonly id: string;
  readonly title: string;
}

export interface Message {
  readonly id: string;
  readonly kind: 'text' | 'product' | 'room' | 'quote' | 'system';
  readonly body: string | null;
  readonly createdAt: string;
  readonly author: Person | null;
  readonly product: { readonly id: string; readonly title: string; readonly slug: string | null } | null;
  readonly room: RoomRef | null;
  readonly quote: Quote | null;
}

export type Topic = 'sales' | 'design';

export interface Conversation {
  readonly id: string;
  readonly subject: string;
  readonly topic: Topic;
  readonly status: 'open' | 'closed';
  readonly customer: Person;
  readonly staff: Person | null;
  readonly lastMessageAt: string | null;
  readonly lastMessagePreview: string | null;
  readonly unread: boolean;
  readonly you: 'customer' | 'staff';
}

export interface Slot {
  readonly id: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly status: 'open' | 'booked' | 'cancelled';
  readonly note: string | null;
  /** The customer's booking note; present only for the two participants. */
  readonly customerNote: string | null;
  readonly staff: Person | null;
  readonly customer: Person | null;
  readonly conversationId: string | null;
  readonly you: 'customer' | 'staff' | null;
  readonly canJoin: boolean;
  readonly revision: number;
}

export type ConsultationMoveOption = Pick<Slot, 'id' | 'startsAt' | 'endsAt' | 'revision'>;

/** A product as the share and quote pickers list it. */
export interface CatalogProduct {
  readonly id: string;
  readonly title: string;
  readonly variants: readonly { readonly title: string; readonly medusaId: string }[];
}

/** The signed-in person's role, from `users/me`. */
export type Role = 'customer' | 'sales-rep' | 'designer' | 'merchandiser' | 'ops' | 'admin';
