# Membership: copy

String source: `packages/app/copy/membership.ts` (`membershipCopy`) and `membership-entry.ts`. No string changed in this pass. Voice check against no-ai-slop: no urgency, no discount language, sentence case, no exclamation marks; prices come from the store only.

| Where | Key | String |
|---|---|---|
| Plans heading | `PLAN.name` | Studio+ |
| Plan tagline | `planTagline` | Design tools for every room you plan, on every device you use. |
| Price suffix | `annualPeriod` | a year |
| Under price | `annualOnly` | Billed once a year. Renews automatically until you cancel. |
| Price loading | `priceLoading` | Price from your store |
| Price missing | `priceUnavailable` | The price shows here when the store answers. |
| CTA | `actions.join(price)` / `joinNoPrice` | Join Studio+ for {price} a year / Join Studio+ |
| Busy | `purchase.purchasing`, `purchase.confirming` | Opening your store / Confirming with your account |
| Signed out | `signedOut.heading`, `.body`, `.action` | Sign in to join Studio+ / Studio+ belongs to your ATELIER account… / Sign in |
| Verifying | `purchase.verifying.heading` | Payment received |
| Confirmed | `purchase.confirmed.heading` | Welcome to Studio+ |
| Pending | `purchase.pending.heading` | Your purchase is waiting for approval |
| Cancelled | `purchase.cancelled` | Purchase cancelled. Nothing was charged. |
| Failed | `purchase.failed.heading` + reason | The purchase did not go through + one of seven reasons |
| Offer error | `loadError.heading`, `.action` | Membership details did not load / Try again |
| Comparison | `compare.heading`, `.plusIntro`, `.freeIntro`, `.commerceNote` | What Studio+ adds / With Studio+ / Always free / Buying furniture, delivery and consultations never need a membership. |
| Overview states | `status.*` | six headings with bodies, see the copy module |
| Actions | `actions.*` | See Studio+, Restore purchases, Manage subscription, Manage billing, Check again, Back to membership, Try again |

Open: `planTagline` is the only line on the card that is not a fact about the product; it passes the portability test only because "every device" is the cross-device sync the plan sells. Left as is (copy lane owns COPY.md).
