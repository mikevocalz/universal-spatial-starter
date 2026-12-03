# Inbox: copy

Fallback method: Torrey Podmajersky (*Strategic Writing for UX*: name the action, say what happens next) and Kinneret Yifrah (microcopy for errors and empty states). `design:ux-copy` is logged in the lane ledger.

Source of truth: `packages/app/copy/inbox.ts` (`inboxCopy`, `threadCopy`). The file header says W5 moves these objects into the `inbox` Payload global; no screen in this lane hardcodes a string. Voice checked against `docs/design/COPY.md`: short, concrete, sentence case, no exclamation marks, none of elevate, seamless or curated.

## Changes in this lane

| Key | Before | After | Why |
|---|---|---|---|
| `threadCopy.signIn` | (literal `"Sign in"` in `ConversationScreen.tsx`) | Sign in | Every string in the copy object |

## Every string

| Key | String |
|---|---|
| `inboxCopy.title` | Inbox |
| `inboxCopy.emptyHeading` | No conversations |
| `inboxCopy.emptyBody` | Messages and video consultations with our designers are kept here, with the quotes and samples they send. |
| `inboxCopy.emptyAction` | Browse the shop |
| `inboxCopy.loading` | Loading your conversations |
| `inboxCopy.signedOutHeading` | Sign in to message us |
| `inboxCopy.signedOutBody` | Your conversations with our sales team and designers, the quotes they send and your video consultations are kept here once you sign in. |
| `inboxCopy.signIn` | Sign in |
| `inboxCopy.listHeading` | Conversations |
| `inboxCopy.unread` | Unread |
| `inboxCopy.waitingForAdvisor` | An advisor will reply soon |
| `inboxCopy.consultationsLink` | Book a video consultation |
| `inboxCopy.newHeading` | Start a conversation |
| `inboxCopy.newOpen` | New conversation |
| `inboxCopy.topicLabel` | Who should answer? |
| `inboxCopy.topics.sales.label` | Sales |
| `inboxCopy.topics.sales.hint` | Orders, delivery and prices |
| `inboxCopy.topics.design.label` | Design |
| `inboxCopy.topics.design.hint` | Rooms, materials and proposals |
| `inboxCopy.subjectLabel` | Subject |
| `inboxCopy.subjectRequired` | Add a subject. |
| `inboxCopy.messageLabel` | Message |
| `inboxCopy.messageRequired` | Write a message. |
| `inboxCopy.customerIdLabel` | Customer account id |
| `inboxCopy.customerIdHint` | Sales reps and admins: the id from the customer’s Payload record. |
| `inboxCopy.customerIdRequired` | Add the customer’s account id. |
| `inboxCopy.send` | Send |
| `inboxCopy.sending` | Sending… |
| `inboxCopy.cancel` | Cancel |
| `threadCopy.title` | Conversation |
| `threadCopy.signedOutHeading` | Sign in to read this conversation |
| `threadCopy.signIn` | Sign in |
| `threadCopy.loading` | Loading messages |
| `threadCopy.live` | Removed in round 2: "Connected" is socket status, not something a customer acts on. Only "Reconnecting…" shows |
| `threadCopy.reconnecting` | Reconnecting… |
| `threadCopy.with` | (name: string) => `With ${name}` |
| `threadCopy.you` | You |
| `threadCopy.loadOlder` | Show earlier messages |
| `threadCopy.composerLabel` | Message |
| `threadCopy.send` | Send |
| `threadCopy.sending` | Sending… |
| `threadCopy.closed` | This conversation is closed. |
| `threadCopy.shareProduct` | Share a product |
| `threadCopy.shareRoom` | Share a room project |
| `threadCopy.searchLabel` | Search products |
| `threadCopy.noResults` | No products match. |
| `threadCopy.share` | Share |
| `threadCopy.cancel` | Cancel |
| `threadCopy.roomsLoading` | Loading room projects |
| `threadCopy.noRooms` | No room projects yet. They appear here once saved in Spaces. |
| `threadCopy.productCard` | Product |
| `threadCopy.roomCard` | Room project |
| `threadCopy.viewProduct` | View product |
| `threadCopy.quoteCard` | Quote |
| `threadCopy.quoteStatus.sent` | Waiting for your answer |
| `threadCopy.quoteStatus.accepted` | In your bag |
| `threadCopy.quoteStatus.withdrawn` | Withdrawn |
| `threadCopy.quoteStatusStaff.sent` | Sent |
| `threadCopy.quoteStatusStaff.accepted` | Accepted |
| `threadCopy.quoteStatusStaff.withdrawn` | Withdrawn |
| `threadCopy.fromRoom` | (title: string) => `Built from ${title}` |
| `threadCopy.total` | Total |
| `threadCopy.accept` | Accept and add to bag |
| `threadCopy.confirmAccept` | (total: string) => `Add these pieces to your bag for ${total}? You choose delivery and pay at checkout.` |
| `threadCopy.confirm` | Add to bag |
| `threadCopy.accepting` | Adding to your bag… |
| `threadCopy.goToBag` | Go to bag |
| `threadCopy.bagFailed` | Some pieces did not reach your bag. Try again. |
| `threadCopy.retryBag` | Try again |
| `threadCopy.withdraw` | Withdraw quote |
| `threadCopy.withdrawing` | Withdrawing… |
| `threadCopy.validUntil` | (date: string) => `Valid until ${date}` |
| `threadCopy.buildQuote` | Build a quote |
| `threadCopy.quoteTitleLabel` | Quote title |
| `threadCopy.quoteTitleRequired` | Give the quote a title. |
| `threadCopy.quoteNoteLabel` | Note for the customer |
| `threadCopy.quoteRoomLabel` | Built from a room project (optional) |
| `threadCopy.noRoom` | None |
| `threadCopy.quoteLines` | Lines |
| `threadCopy.quoteNoLines` | Search the catalog and add at least one product. |
| `threadCopy.quantityLabel` | Quantity |
| `threadCopy.addLine` | Add |
| `threadCopy.removeLine` | (title: string) => `Remove ${title}` |
| `threadCopy.sendQuote` | Send quote |
| `threadCopy.sendingQuote` | Pricing in Medusa… |

## Notes

- `emptyAction` ("Browse the shop") is defined but no screen renders it: the empty list sits under New conversation, which is the view's primary, and a second exit would make two. Left in place for the W6 copy lane to remove or reuse.
- `waitingForAdvisor` stands in for a name on an unassigned thread, so the row never reads blank.
- Ellipsis is the single character `…` in every busy label.

## Round 3 changes

| Where | Before | After |
|---|---|---|
| `formatWhen` (`screens/inbox/parts.tsx`), every message and slot time | Today 12:31 PM · Fri, Dec 4 10:00 AM | Today at 12:31 PM · Fri, Dec 4 at 10:00 AM |
| Booked-call system line | "Video consultation booked for Fri, Dec 4, 3:00 PM UTC." | Unchanged: the server writes it (`packages/payload/src/inbox/consultations.ts`); reported, outside this lane |
