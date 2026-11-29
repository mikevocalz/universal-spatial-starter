/**
 * Inbox copy. W5 moves this object into the `inbox` Payload global; until then
 * this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md, "Tab roots and header actions".
 */

export const inboxCopy = {
  title: 'Inbox',
  emptyHeading: 'No conversations',
  emptyBody: 'Messages and video consultations with our designers are kept here, with the quotes and samples they send.',
  emptyAction: 'Browse the shop',
} as const;
