/**
 * Notifications copy. W5 moves this object into the `notifications` Payload global; until then
 * this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md, "Tab roots and header actions".
 */

export const notificationsCopy = {
  title: 'Notifications',
  emptyHeading: 'No notifications',
  emptyBody: 'Delivery updates for your orders will arrive here. Messages from our designers are in your Inbox.',
  emptyAction: 'Browse the shop',
} as const;

/**
 * Order update choices: Account, and the text-message opt-in at checkout.
 * The words match the messages Medusa sends
 * (apps/medusa/src/modules/business-notifications/templates.ts) and the
 * keywords Twilio honours (STOP, START, HELP).
 */
export const notificationPreferencesCopy = {
  heading: 'Order updates',
  body: 'We tell you when an order is confirmed, ready for pickup, on its way and delivered. Choose where.',
  email: 'Email',
  push: 'Push notifications',
  sms: 'Text messages',
  smsTo: (phone: string) => `Texts go to ${phone}.`,
  smsNeedsPhone: 'Texts need a verified phone number on your account.',
  smsStopped: 'You replied STOP, so texts are paused. Reply START to any of our texts to turn them back on.',
  smsTerms: 'Order updates only, no marketing. Message and data rates may apply. Reply STOP to stop or HELP for help.',
  loading: 'Loading your choices',
  unavailable: 'We could not load your choices. Check your connection, then try again.',
  saveFailed: 'That change was not saved. Try again.',
  retry: 'Try again',
  checkoutSms: 'Text me updates about my orders',
} as const;
