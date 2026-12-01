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

## Redesign pass, 2026-11-30

Studio+ landing and plans for the redesign. Source: Mobbin MCP `search_sections`, web. URLs are exactly as the tool returned them. The three prompt-table references (A24, Superpower, MasterClass) were re-opened through searches naming each site, and their images checked before logging. Earlier tables above stay as they were.

| App | Platform | Link | What the screen shows | Verdict and reason |
| --- | --- | --- | --- | --- |
| A24 | web | https://mobbin.com/sites/sections/80176e94-288c-41bb-8c52-8ecfc75cbe79?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Benefits as a numbered index (01 to 08) in a right rail; the selected benefit drives a large hero image and caption bottom left; a fixed JOIN block with a monthly and annual switch and the price set large | TAKE: re-opened. The numbered benefit index that swaps the hero, and price plus join as one fixed block. For Studio+ the hero becomes the consultation, the finish library, the export. Refuse the black ground. |
| A24 | web | https://mobbin.com/sites/sections/9528add5-9b5d-4fb7-89b1-a9094bda58e4?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "WHAT IS AAA24?" on a light ground; price stated once in the body ("$9.99/month or $99/year"); benefits as a ruled three-column grid of short labels; one black JOIN | TAKE: the light-ground version. Price stated in a sentence, benefits as ruled labels, one square action. Refuse the app-icon render on the right. |
| A24 | web | https://mobbin.com/sites/sections/cf396dc5-1466-4787-a09c-2ae3d0ca60d2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Caps headline, numbered benefit list in mono numerals beside it, outlined JOIN box, chrome 3D "AAA24" lettering filling the lower half | REJECT: the chrome 3D lettering. The headline beside a numbered list is the same idea as the TAKE above. |
| Superpower | web | https://mobbin.com/sites/sections/6116ce47-e74a-4afc-a67f-fa7496e8579f?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Your membership starts here", seven plain benefit lines, "$199 /year" set large with "Billed annually", one black "Get started", a reassurance row (HSA/FSA eligible, Cancel anytime, Results in a week), image carousel at left | TAKE: re-opened. One plan, plain benefit list, annual price large, one action, one small reassurance row. For Studio+ the reassurance row is "Cancel anytime · Consultation within a week". |
| Superpower | web | https://mobbin.com/sites/sections/b77b8018-26a8-42c8-b430-ecfea92d74f2?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Same plan with "What could cost you $15,000 is $199" above the title, orange membership card render, orange pill "Join Today", FAQ accordion below | REJECT: the cost-anchoring line and the orange pill. The FAQ accordion directly under the action is worth keeping. |
| MasterClass | web | https://mobbin.com/sites/sections/04be53c0-c109-4e4d-b398-64246fe4cbf9?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "Choose an annual membership": three equal dark plan cards (Individual, Duo, Family) with a "Best Value" badge on one, a sticky "30-day money-back guarantee" bar with Continue | REJECT: re-opened. Three equal plan cards and a best-value badge, the pattern the brief refuses. |
| MasterClass | web | https://mobbin.com/sites/sections/34f6ea6b-ceac-49d3-98c7-2d0cd7574a00?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | "What's in every MasterClass membership?" with six plain benefit lines on the right, "Get MasterClass" and an outlined "Gift" action on the left | TAKE: a Gift action beside Join; Studio+ as a gift fits a $3,000-sofa buyer. Refuse the red button and the dark band. |
| Mailchimp | web | https://mobbin.com/sites/sections/77034b54-50e5-4e43-88d3-c9b914474cd5?utm_source=claude-code&utm_medium=ai-assistant&utm_source_platform=mcp | Serif heading "Your journey starts here", short paragraph, three plus-marked benefits, "See more benefits" link, a lifestyle photograph beside it, a vertical rule with nodes linking tiers | TAKE: serif heading and short benefit list beside one photograph, the shape for a Studio+ section on the home route. Refuse the tier timeline. |

Count: 8 references, 5 TAKE, 3 REJECT.

Queries used: `A24 membership section`, `Superpower membership pricing section`, `MasterClass pricing plans section`, `MasterClass three membership plan cards with best value badge`, `editorial brand membership landing section with benefits list and join button` (all `search_sections`, web, limit 4 to 6).
