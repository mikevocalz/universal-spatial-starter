# Consultations: research

Fallback method (Erika Hall; NN/g task analysis). Scenarios from the W8 consultation endpoints (`packages/app/inbox/api.ts`: `listOpenSlots`, `listMySlots`, `bookSlot`, `cancelSlot`, `offerSlot`, `joinCall`) and the Mobbin sheet.

## Who opens it

1. **A customer planning a living room.** Wants twenty minutes with a designer before ordering a sectional. Picks Designer, books Thursday 2 pm, comes back ten minutes early and joins.
2. **A customer who cannot make it.** Cancels from the booking row; the other person is told in the conversation (`confirmCancel`).
3. **An advisor.** Offers times for next week (date, start, length, note), then joins booked calls.

## Jobs per route

| Route | Job |
|---|---|
| `/consultations` | See what is booked and when Join opens; book an open time (customer) or offer one (advisor) |
| `/consultations/[id]/call` | Join, talk with camera and mic, leave; rejoin if dropped |

## Assumptions

- Join opens ten minutes early (`JOIN_EARLY_MS`) and the list re-reads every minute so the button appears without a reload.
- Two people per call; the screen does not plan for a third.
- Time zone is the reader's own (`formatWhen` uses the device locale and zone). No zone picker in v1.

## What makes them leave

- No open times: `noSlots` points to the Inbox, a live exit.
- Camera or mic refused: `callCopy.permission` says what to allow; the screen does not loop on the prompt.
