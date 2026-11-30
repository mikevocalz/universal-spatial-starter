# W8 test handoff

Owner override, 2026-11-29: no test suites were written or run in W8. This file lists the tests and device checks W8 needs, for the next session. Every item is **NOT VERIFIED**.

## Setup the tests need

- Postgres for Payload: `DATABASE_URL=postgresql://atelier@localhost:54329/atelier_w8_payload_test`, migrated with `pnpm db:migrate` (W8 migration `20261130_020220_inbox_and_consultations`).
- The harness the existing Payload integration tests use: `packages/payload/src/__tests__/load-config.ts` and `integration.test.ts`, run with `pnpm --filter @acme/payload test`.
- Users of each role: seed with `packages/payload/src/seed/staff.ts` plus two customers.
- For quotes: a Medusa from `apps/medusa` with `seed.ts` run, a secret API key (`MEDUSA_ADMIN_API_KEY`) and a customer linked through M2 (`users.medusaCustomerId`). Without a real Medusa, stub `fetch` in `medusa-admin.ts` calls.
- For calls: a Fishjam sandbox app (`FISHJAM_ID`, `FISHJAM_MANAGEMENT_TOKEN`), or a stubbed `@fishjam-cloud/js-server-sdk`.

## Payload integration tests (`packages/payload/src/__tests__/inbox.integration.test.ts`, to write)

Access (the hard rules):

1. Customer A cannot read customer B's conversation: `GET /payload-api/conversations/:id/summary`, `/messages`, `/stream` all answer 404.
2. A sales rep not assigned to a thread gets 404 on the same three routes; the assigned one gets 200.
3. `GET /payload-api/messages` (Payload's own REST) answers an empty list to every role except admin, including with `?where[conversation][equals]=<id>` and `?depth=2`.
4. `GET /payload-api/conversations` and `/quotes` list only the reader's rows; `depth=1` populates no other user's email.
5. `GET /payload-api/consultation-slots` as a customer lists open future slots and their own bookings only; `fishjamRoomId`, `customerPeerId` and `staffPeerId` are absent from the answer.
6. `POST /payload-api/consultation-slots` as a customer answers 403; as a designer, a body naming another `staff`, a `customer` or `status: booked` creates an open slot owned by the designer.
7. `PATCH /payload-api/consultation-slots/:id` cannot set `customer`, `status` or `fishjamRoomId` for any non-admin.
8. `POST /conversations/:id/assign` answers 403 for customers, sales reps and designers; ops and admin can assign only to a sales rep or designer.
9. After reassignment, the old advisor's open stream receives `event: gone` and closes.

Conversations and transport:

10. `POST /conversations/start` as a customer with `topic: design` assigns the designer with the fewest open threads.
11. `POST /conversations/:id/messages` rejects a body over 4000 characters (400), a body over 32 KiB (413), a product the customer cannot read (400), and a malformed room ref (400).
12. A message written by one participant arrives on the other participant's open stream within 1 second (LISTEN/NOTIFY), and within 30 seconds when the LISTEN connection is down (poll backstop).
13. A stream opened with `?after=<iso>` replays every message after the cursor, then stays open; it closes itself with `event: reconnect` after 4 minutes.
14. A message inserted in a transaction that rolls back never reaches a stream.

Quotes:

15. `POST /quotes/build` as the assigned designer creates a Medusa draft order for the customer's `medusaCustomerId` and posts a quote card; as a customer answers 403; as an unassigned designer answers 403; with a variant not in Payload's catalog answers 400; for a customer with no Medusa link answers 409.
16. `POST /quotes/:id/accept` as the quote's customer converts the draft (`convert-to-order`) and records `medusaOrderId`; a second accept answers 200 with the same order and converts nothing; another customer answers 404; a withdrawn quote answers 409; a draft whose total changed answers 409.
17. Two concurrent accepts convert once (the advisory lock).
18. A failed Payload write after the draft is created deletes the draft order.

Consultations:

19. Two customers booking one slot at the same time: one 201, one 409.
20. `POST /consultation-slots/:id/join` answers 404 to anyone but the two booked participants (admins included), 409 outside the window (10 minutes before start to the end), and `{ fishjamId, peerToken }` inside it. Neither the management token nor the room id appears in the answer.
21. A second join by the same person deletes their previous peer before minting a new one.
22. A customer's cancel before the start reopens the slot; an advisor's cancel marks it cancelled and deletes the Fishjam room.

Push:

23. `POST /push-tokens/register` rejects a non-Expo token; registering a token held by another account moves it; only the newest 10 tokens per user are kept; a `DeviceNotRegistered` ticket deletes the row.

Env guard:

24. `publicLeaks` reports `EXPO_PUBLIC_FISHJAM_MANAGEMENT_TOKEN`, `NEXT_PUBLIC_MEDUSA_ADMIN_API_KEY` and `EXPO_PUBLIC_EXPO_ACCESS_TOKEN` (extend `src/__tests__/env.test.ts`).

## Client unit tests (`packages/app/inbox/*.test.ts`, to write)

25. The SSE parser in `use-conversation.ts` handles frames split across chunks, multi-line `data:`, comments (`: ping`) and `retry:`.
26. `merge` keeps one copy per message id and orders by `createdAt`.

## Device scenarios (see DEVICES.md)

27. iPhone customer and web designer: start a design conversation, share a product and a room, the designer builds a quote, the customer accepts it, the order appears in Medusa Admin.
28. Designer offers a slot on web; customer books it on Android; both join 10 minutes before; video and audio both ways; camera and mute toggles; leave and rejoin.
29. With the iPhone app in the background, a designer's message raises a push; tapping it opens the thread.
30. Airplane mode on during an open thread, then off: the thread shows "Reconnecting…", then the messages sent meanwhile.
31. VoiceOver and TalkBack read the conversation list (unread is announced), the message list, the quote card total and the call controls.

Commands, once the files exist: `pnpm --filter @acme/payload test`, `pnpm --filter @acme/app test`, and for devices `pnpm ios`, `pnpm android` after `npx expo prebuild` in `apps/mobile`.
