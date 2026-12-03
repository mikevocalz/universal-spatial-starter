# Consultations: copy

Fallback method: Podmajersky, Yifrah. Source of truth: `packages/app/copy/consultations.ts` (`consultationsCopy`, `callCopy`). Voice: short, concrete, sentence case, no exclamation marks.

## Changes in this lane

| Key | Before | After | Why |
|---|---|---|---|
| `consultationsCopy.mineEmptyBody` | (none) | Your booked calls show here with the time, who you are meeting and a Join button that opens ten minutes before. | The kit `EmptyState` takes a title and a description; the empty list now says what will appear and when Join opens |

## Every string

| Key | String |
|---|---|
| `consultationsCopy.title` | Consultations |
| `consultationsCopy.intro` | Book a video call with a designer or a sales advisor. The call opens here ten minutes before it starts, and the conversation stays in your Inbox afterwards. |
| `consultationsCopy.loading` | Loading consultations |
| `consultationsCopy.signedOutHeading` | Sign in to book a consultation |
| `consultationsCopy.signIn` | Sign in |
| `consultationsCopy.mineHeading` | Your consultations |
| `consultationsCopy.mineEmpty` | Nothing booked yet. |
| `consultationsCopy.mineEmptyBody` | Your booked calls show here with the time, who you are meeting and a Join button that opens ten minutes before. |
| `consultationsCopy.withPerson` | (name: string) => `With ${name}` |
| `consultationsCopy.openSlotStaff` | Open, not booked yet |
| `consultationsCopy.join` | Join call |
| `consultationsCopy.joinOpensAt` | (time: string) => `Opens ${time}`, with times as "Fri, Dec 4 at 9:50 AM" from `formatWhen` (round 3; was `Opens at ${time}` with "Fri, Dec 4 9:50 AM") |
| `consultationsCopy.cancel` | Cancel |
| `consultationsCopy.confirmCancel` | Cancel this consultation? The other person is told in your conversation. |
| `consultationsCopy.keep` | Keep it |
| `consultationsCopy.cancelling` | Cancelling… |
| `consultationsCopy.openThread` | Open conversation |
| `consultationsCopy.bookHeading` | Book a time |
| `consultationsCopy.topicLabel` | Talk to |
| `consultationsCopy.topics.design` | A designer |
| `consultationsCopy.topics.sales` | Sales |
| `consultationsCopy.noSlots` | No open times in the next weeks. Send us a message and we will find one. |
| `consultationsCopy.book` | Book |
| `consultationsCopy.booking` | Booking… |
| `consultationsCopy.booked` | Booked. It is in your consultations above. |
| `consultationsCopy.offerHeading` | Offer a time |
| `consultationsCopy.dateLabel` | Date (YYYY-MM-DD) |
| `consultationsCopy.timeLabel` | Start time (HH:MM, your time zone) |
| `consultationsCopy.durationLabel` | Length |
| `consultationsCopy.durations` | [30, 45, 60] as const |
| `consultationsCopy.minutes` | (n: number) => `${n} min` |
| `consultationsCopy.noteLabel` | Note (optional) |
| `consultationsCopy.offer` | Offer this time |
| `consultationsCopy.offering` | Saving… |
| `consultationsCopy.invalidTime` | Use a date like 2026-12-04 and a time like 14:30, in the future. |
| `consultationsCopy.offered` | Added. Customers can book it now. |
| `callCopy.title` | Video call |
| `callCopy.connecting` | Connecting… |
| `callCopy.waiting` | Waiting for the other person to join |
| `callCopy.you` | You |
| `callCopy.cameraOn` | Turn camera off |
| `callCopy.cameraOff` | Turn camera on |
| `callCopy.micOn` | Mute |
| `callCopy.micOff` | Unmute |
| `callCopy.leave` | Leave call |
| `callCopy.left` | You left the call. |
| `callCopy.rejoin` | Rejoin |
| `callCopy.back` | Back to consultations |
| `callCopy.permission` | Allow camera and microphone access to join the call. |

## Notes

- `dateLabel` and `timeLabel` still name the typed formats (YYYY-MM-DD, HH:MM) although the fields are now calendar pickers. Left for the W6 copy lane to rewrite with the picker's own labels; an open finding for the critique round.
- `booked` ("Booked. It is in your consultations above.") points up the page because the list sits above the booking panel at every width.
