## Mobbin pass: membership

Three passes, one before each screen was designed: overview, plans (paywall), manage and billing issue. iOS, deep mode. References shaped structure only; no screen was copied, and every visual choice uses ATELIER tokens.

### Overview (`/account/membership`)

| App | Platform | Link | What the screen shows | Note |
| --- | --- | --- | --- | --- |
| Origin | iOS | https://mobbin.com/screens/e4a03fba-9a63-4351-9e4f-02dea39e9c74 | Label and value rows including "Subscription via Stripe", one manage CTA | TAKE: a details list with "Billed through", one manage action |
| Strava | iOS | https://mobbin.com/screens/b05a266e-a1dc-4343-bea0-79169f5fdf7f | Cancelled state with the exact expiry date and Resubscribe | TAKE: the cancelled state names the end date in the headline body |
| Places | iOS | https://mobbin.com/screens/f2a0c96f-304a-489c-bd36-f0c0e163dfdd | "Ends" row replaces "Renews" once cancelled | TAKE: the date row label changes with state (Renews, Ends, Ended) |
| Brilliant | iOS | https://mobbin.com/screens/c6dc3cd9-b9cc-4af1-b631-bd07ecdf4648 | Started and renewing dates, manage row, help | TAKE: renewal date as its own row |
| adidas Running | iOS | https://mobbin.com/screens/8bdbbde9-f578-4f66-8132-cbf6e1f6ca44 | "Subscribed through", "valid until" | TAKE: store name in words, not a logo |
| Walmart, Dave, Check | iOS | https://mobbin.com/screens/5e48e3b1-fe50-4549-9116-9fec4c67cc60 · https://mobbin.com/screens/6d4435ee-f8c0-4ba4-a301-3ca90e609868 · https://mobbin.com/screens/bec9dd05-2b60-46aa-8084-45ce2c2de92b | Membership hubs with promotions mixed in | REJECT: promotions and upsell tiles on a status page |

### Plans (`/account/membership/plans`)

| App | Platform | Link | What the screen shows | Note |
| --- | --- | --- | --- | --- |
| The Atlantic | iOS | https://mobbin.com/screens/80f55af0-cf7c-4ef1-931a-68fa4c260eb6 | "Already a subscriber? Sign in or restore", full auto-renew terms, terms and privacy links | TAKE: restore and sign-in beside the CTA; full disclosure under it |
| Lifesum | iOS | https://mobbin.com/screens/43d1ac57-cca2-4939-ba2e-bb0d4d6c3fbb | Free vs premium comparison; "Auto-renewable billing. Cancel anytime" | TAKE: the two-column comparison, stacked on phones |
| Atoms | iOS | https://mobbin.com/screens/91d055cf-46ce-4e4c-a840-f14e06649fb2 | Comparison plus Restore plus Terms • Privacy | TAKE: legal links as a quiet footer row |
| Cosmos, Finch | iOS | https://mobbin.com/screens/91d900d5-6200-436e-898a-27531589331d · https://mobbin.com/screens/981c04ab-3348-492a-b506-7e456db8b1ae | Calm single-plan paywalls | TAKE: one plan, one price, one CTA |
| Me+, Superlist, stoic. | iOS | https://mobbin.com/screens/e315fd3e-720f-4403-be80-bdb006fabb42 · https://mobbin.com/screens/44a0ef5b-6b8d-4aee-8048-adcb8ecdd95d · https://mobbin.com/screens/d37c1dcc-06df-458c-81d3-506839bc60ad | Discount badges, strikethrough prices, countdowns, hidden close | REJECT: dark patterns; ATELIER copy has no urgency or discounts |

### Manage and billing issue

| App | Platform | Link | What the screen shows | Note |
| --- | --- | --- | --- | --- |
| KOHO | iOS | https://mobbin.com/screens/3a06b0f2-411b-4b6d-a978-c4c45c75c560 | Inline "don't lose access" banner at the top of Manage plan | TAKE: the billing banner is inline at the top of the overview, not a modal |
| Warby Parker | iOS | https://mobbin.com/screens/1011a84c-072f-494a-ae2e-66691a7c22cf | Danger-bordered card, "update your payment method", one CTA | TAKE: one action, "Update payment method" |
| Beli, Venmo, Revolut, Chick-fil-A | iOS | https://mobbin.com/screens/b37d6a83-4e71-4385-9e02-a8b7fd7e8dad · https://mobbin.com/screens/d0ffe99e-703b-4ddf-aaa4-0f5960ea1a1f · https://mobbin.com/screens/198e044e-1ad1-4675-9f6e-178ca87fc7ea · https://mobbin.com/screens/fcd1d619-d3c0-4b63-a075-edcc3edaa184 | Blocking alerts for payment problems | REJECT: a modal on launch for a billing problem |

### Patterns refused

- Price anchoring against a fake monthly price, discount badges, countdowns.
- A close button that appears late or is hard to find (the RevenueCat native paywall is presented with `displayCloseButton: true`).
- Blocking the store behind the membership.

### Queries used

"subscription management", "membership status cancelled", "paywall comparison free premium", "restore purchases terms privacy", "billing issue update payment method", "payment failed banner".

### Re-check 2026-12-02

re-check 2026-12-02: 22 unique Mobbin links probed with an HTTP GET following redirects (each `/screens/<id>` redirects to `/explore/screens/<id>`); all 22 return 200, so no link here has stopped resolving. A made-up screen id returns 404 under the same probe, so 200 means the screen exists. Content was not re-judged.
