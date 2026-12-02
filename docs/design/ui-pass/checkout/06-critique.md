# Checkout: critique

Method: `design:design-critique` format, with the 15-line store critique and jury gate from `atelier-designer-pro` `references/critique.md`. One critic subagent kept across rounds; it saw the captures, the brief, the store contract and the code, not the designer's reasoning. Mobbin re-check: the adopted structures in `00-mobbin.md` were compared against the captures in each round.

## Jury (whole purchase flow, scored by the critic)

| Round | Design | Usability | Creativity | Content | Gate |
|---|---|---|---|---|---|
| 1 | 6 | 6 | 4 | 6 | not passed |
| 2 | 6 | 7 | 4 | 7 | not passed |

15 lines, round 2: PASS 5 (price), 6 (typography), 10 (bento, none); NOT VERIFIED 4 (product page, out of scope), 14 (web vitals, not measured), 15 (platform truth: browser only); FAIL 1, 2, 3, 7, 8, 9, 11, 12, 13. Line 2 (paper ground, footer aphorism, letter-spaced eyebrow) and the footer belong to the shell; line 13 needs 320, foldable and native shots this lane did not take.

## Findings for this screen

| # | Finding (round) | Severity | Owner | Disposition |
|---|---|---|---|---|
| 1 | Phone: full summary first, first field about 1,700 px down (r1) | Critical | ui-web-purchase | Fixed: summary opens on its total with "Show the N pieces" |
| 2 | Delivery step had no way on (r1); payment never opened in the captures (r2) | Critical | ui-web-purchase | Bug fixed: "Continue to payment" when Medusa already holds a method (re-pressing the chosen option is a no-op) |
| 3 | Promotion card reads as a required step (r1, r2) | Moderate | ui-web-purchase | Fixed in round 3: "Add a promotion code" link opens it |
| 4 | "Delivery" repeated as the picker legend (r2) | Minor | ui-web-purchase | Fixed: "Choose how it arrives" |
| 5 | Tax $0 before an address (r1) | Minor | ui-web-purchase | Fixed: "After your address" until an address is saved |
| 6 | Tax $0 after an address on a large order (r2) | Moderate | environment | Declined: Medusa's `tp_system` with no rates answers $0 without Stripe keys; DECISIONS |
| 7 | Developer sentence on the payment step (r1) | Minor | ui-web-purchase | Fixed: "Test mode: the order is placed with Medusa's test payment, and no card is charged." |
| 8 | "Free" on the option but "$0" in the summary (r1) | Minor | ui-web-purchase | Fixed: summary says "Free" at 0 |
