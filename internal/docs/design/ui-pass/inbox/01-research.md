# Inbox: research

Fallback method (Erika Hall, *Just Enough Research*; NN/g task analysis): `design:user-research` was not loaded for this screen group; scenarios come from the W8 inbox spec (`packages/app/inbox/*`, `packages/payload` conversation endpoints) and the Mobbin sheet.

## Who opens it

1. **A customer mid-purchase.** Has a sofa in the bag, wants the walnut leg finish confirmed before paying. Opens Inbox, starts a thread with Design, waits for a reply.
2. **A customer with a quote.** A designer built a quote from their room project. They read the lines and the total, accept, and go to the bag.
3. **An advisor (sales rep, designer, admin).** Answers assigned threads, shares a product or room, builds a quote priced by Medusa.

## Jobs per route

| Route | Job |
|---|---|
| `/inbox` | See which thread changed, open it, or start a new one with the right team |
| `/inbox/[id]` | Read the thread, reply, share a piece or a room, accept or build a quote |

## Assumptions to check

- A topic (Design or Sales) is enough routing for v1; no per-designer choice. Source: `inboxCopy.topics`.
- Unread is binary per thread (`conversation.unread`); there is no count.
- Customers rarely have more than a handful of threads, so no search or filter on the list. Revisit when a seeded customer passes 20 threads.
- Quotes are accepted in the thread, never edited by the customer.

## What makes them leave

- Not knowing whether anyone will answer: covered by `waitingForAdvisor` in place of a name.
- A quote whose total does not match the bag: the bag is filled from the accepted quote's own lines (`addQuoteToBag`), and a partial failure is said out loud (`bagFailed`).
