# M4 evidence

Prompt 3 section 7, M4, on Medusa 2.23.1. Decisions are in [DECISIONS.md](DECISIONS.md). The test run is [test-run.txt](test-run.txt): 40 tests in the four M4 spec files, all passing. [gates.txt](gates.txt) is the full gate run on the same tree: Medusa's whole suite (106 tests), the build, the web, admin, Storybook and Expo exports, and the budgets.

| Done-when item | Status | Test |
| --- | --- | --- |
| Shipping: parcel and white-glove, slots by postcode and date with capacity, held with the bag, confirmed with the order, holds expire | PASS | `commerce.spec.ts` › shipping (8 tests); `delivery-schedule.unit.spec.ts` |
| Tax: Stripe Tax provider, system provider fallback locally | PASS for the fallback and the request/response mapping. The Stripe leg is NOT VERIFIED: no Stripe key was used (owner action O1). | `commerce.spec.ts` › tax; `stripe-tax.unit.spec.ts`; `stripe-webhook.spec.ts` (provider registration) |
| Promotions and promo codes | PASS | `commerce.spec.ts` › promotions |
| Inventory reserved at checkout, released on failure or timeout | PASS | `commerce.spec.ts` › inventory; `checkout.spec.ts` (reservation) |
| Returns and exchanges | PASS | `commerce.spec.ts` › returns and exchanges |
| Quotes as draft orders | PASS | `commerce.spec.ts` › quotes |
| Material samples on the same checkout | PASS | `commerce.spec.ts` › material samples |
| Stripe webhooks received and signature-verified | PASS with a signing secret generated per run. A webhook from a real Stripe account is NOT VERIFIED (P3-0 owner action O2). | `stripe-webhook.spec.ts` |
| Failure cases: oversold variant, full slot, expired promo, failed payment | PASS | `commerce.spec.ts`: "refuses an oversold variant", "refuses a fifth bag for a full slot", "refuses an expired promotion code", "releases the reservation and the slot when the payment is declined" |
| AUDIT F1: variant outside the cart's sales channel | PASS | `commerce.spec.ts` › sales channels |

Every run used Postgres 18 on this machine with no Redis running; locks went through the Locking Module's default provider.
