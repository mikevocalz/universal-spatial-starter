# Notifications: research

Fallback method (Erika Hall; NN/g). The route renders `RootEmptyState` (`packages/app/screens/roots/NotificationsScreen.tsx`). Checked before writing: no `notifications` collection or feed endpoint in `packages/payload/src` at `355d7fc`; push registration exists (`usePushRegistration`) and delivers to the device, not to a list.

## Who opens it

A customer who got a push ("Your designer replied", "Delivery booked for Tuesday") and taps the bell on web to find it again.

## Job today

Tell the person what will land here, and give one live route instead. The empty state is the product until the feed exists (product-decisions: an honest empty state with a live exit, not a skeleton forever).

## Assumptions

- Replies already surface in Inbox with an unread dot, so a reader is not stranded.
- When the feed lands, the list holds only the person's own orders, consultations and messages (Mobbin filter).
