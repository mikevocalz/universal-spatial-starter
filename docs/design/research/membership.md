# Research: Studio+ membership (ATELIER PR 3)

Method: `design:user-research` skill, jobs-to-be-done framing. Desk research only: no sessions have run, so treat each need as a hypothesis. Inputs: owner decision 8 as revised on 2026-11-29 (Studio+ annual at $79.99, auto-renewing), the plan config in `packages/billing/src/plans.ts`, store rules in `docs/adr/0014-revenuecat-membership.md`, and the Mobbin pass in `docs/design/mobbin/membership.md`.

## Who buys Studio+

| Person | What they came to ATELIER for | Why they would pay |
| --- | --- | --- |
| Homeowner planning one big room | A sofa, then the room around it | More than one saved room, lighting simulation, high-resolution exports to share with a partner |
| Design-minded renter | Moodboards and placement before committing | Premium materials and finishes, the advanced editor |
| Independent designer or stylist | Presenting rooms to clients | XR presentations on a headset, cloud sync across phone, laptop and headset |

None of them came for a subscription. Studio+ is a tool upgrade inside a furniture store, so the membership pages must never get between the customer and buying furniture.

## Jobs to be done

- When I hit a tool I cannot use, I want to see exactly what Studio+ adds and what it costs a year, so I can decide without leaving the room I am working on.
- When I pay, I want to know the price, the renewal date and how to cancel before I confirm, so the charge next year is not a surprise.
- When I switch from phone to laptop to headset, I want my membership to come with my account, so I never pay twice.
- When a renewal payment fails, I want to be told plainly and given one way to fix it, without losing my rooms.
- When I cancel, I want to know the date access ends and that my rooms stay saved.

## What they need, by moment

| Moment | Needs |
| --- | --- |
| Before purchase | The store's own price in their currency; billed yearly, auto-renews; the free plan's limits stated honestly; a way to restore an earlier purchase; sign-in suggested first so the membership follows the account |
| During purchase | The native store sheet (App Store, Google Play) or RevenueCat's own checkout on the web; a visible "working" state; cancel without penalty or scolding copy |
| After purchase | A clear confirmation; renewal date; where it is billed; how to manage or cancel; a note when the server is still catching up (webhook lag) instead of a false "not a member" |
| Problems | Grace period: still entitled, update payment. Account hold: paused, rooms safe. Expired or refunded: rooms saved, rejoin. Unconfigured build: say so once, the rest of the app works |
| Headsets | Status and sign-in only; membership available from the phone app or website, with no purchase link (Meta and PICO have no Play Billing and RevenueCat supports neither store) |

## Open questions

1. Free plan limits (one saved room) are product decisions; the backend enforces them, not this PR.
2. Whether to offer a free trial: the resolver already treats a trial as `active`; adding one is a store and offering change.
3. Final terms of use and privacy policy URLs: placeholders in this PR, marked on screen.
