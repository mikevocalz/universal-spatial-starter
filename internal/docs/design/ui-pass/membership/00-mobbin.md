# Membership: Mobbin references

Routes: `/account/membership`, `/account/membership/plans`. Source sheet: [docs/design/mobbin/membership.md](../../mobbin/membership.md) (pulled before W9, links re-probed 2026-12-02, all 22 resolve). No new Mobbin search was run: each screen already has more than three references. Structure only; no visual or string is copied.

| Screen | App | Link | Adopted | Refused |
|---|---|---|---|---|
| Overview | Origin | https://mobbin.com/screens/e4a03fba-9a63-4351-9e4f-02dea39e9c74 | Label and value rows with "Billed through", one manage action (`DetailsList`, one outline Manage) | |
| Overview | Places | https://mobbin.com/screens/f2a0c96f-304a-489c-bd36-f0c0e163dfdd | The date row label follows state (Renews, Ends, Ended) | |
| Overview | Strava | https://mobbin.com/screens/b05a266e-a1dc-4343-bea0-79169f5fdf7f | The cancelled state names the end date in the body | |
| Overview | Walmart, Dave, Check | see sheet | | Promotion tiles on a status page |
| Plans | Cosmos, Finch | https://mobbin.com/screens/91d900d5-6200-436e-898a-27531589331d · https://mobbin.com/screens/981c04ab-3348-492a-b506-7e456db8b1ae | One plan, one price, one CTA: the plan card | |
| Plans | Lifesum | https://mobbin.com/screens/43d1ac57-cca2-4939-ba2e-bb0d4d6c3fbb | Free and Studio+ side by side, stacked on phones (`PlanComparison`) | |
| Plans | The Atlantic | https://mobbin.com/screens/80f55af0-cf7c-4ef1-931a-68fa4c260eb6 | Sign in or restore beside the CTA; full renewal terms under it | |
| Plans | Me+, Superlist, stoic. | see sheet | | Discount badges, strikethrough prices, countdowns, hidden close |
| Billing issue | KOHO | https://mobbin.com/screens/3a06b0f2-411b-4b6d-a978-c4c45c75c560 | Inline banner at the top of the overview (kit `Banner`) | |
| Billing issue | Beli, Venmo, Revolut | see sheet | | A blocking modal for a payment problem |

## What this pass changes against the references

The plans screen now sets the offer in one card (kit `Card`, page surface) that opens on the Plainsawn `studio-plus` grain. Cosmos and Finch put the single plan in a contained block above the comparison; the card gives the same grouping without a second colour or a badge. Meng To `pricing-page` asks for a recommended plan and a monthly/annual toggle; both are refused here because Studio+ is one plan, sold annually only (`PLAN.packages`, `copy.annualOnly`).
