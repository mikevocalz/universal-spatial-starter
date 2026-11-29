/**
 * Account copy. W5 moves this object into the `account` Payload global; until then
 * this file is the only place these strings live. Copy deck:
 * docs/design/COPY.md, "Tab roots and header actions".
 */

export const accountCopy = {
  title: 'Account',
  emptyHeading: 'No account on this device',
  emptyBody: 'An account holds your orders, delivery addresses and saved rooms. Sign-in opens together with orders.',
  emptyAction: 'View your bag',
} as const;
