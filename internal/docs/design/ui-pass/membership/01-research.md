# Membership: research

Fallback method (design:user-research was not loaded for this group): scenarios and assumptions after Erika Hall, *Just Enough Research*, and NN/g "paywall" guidance. No interviews were run; every assumption below is unverified and says what would test it.

## Scenarios

1. A shopper planning a second room hits the free limit on `/spaces`, taps "See Studio+" and lands on `/account/membership/plans` with `paywallContext.featureId = unlimited-rooms`. They need: what Studio+ adds, the price from their store, one way to join, and proof that shopping itself is free.
2. A member whose renewal failed opens You → Membership. They need the problem first, the date their tools stop, and one way to fix it.
3. A signed-out visitor follows a shared link to the plans page. Joining needs an ATELIER account (ADR 0014), so sign-in takes the join button's place.
4. A member on a headset opens Membership. Buying is not offered there; the screen says where to manage it.

## Assumptions

| Assumption | Risk if wrong | How to test |
|---|---|---|
| One plan card with the price set large is enough to decide; no tier table | Low: there is one plan | Plans-page exits after view (PostHog `paywall_viewed` vs `purchase_started`) |
| The `studio-plus` grain reads as material, not decoration that hides the price | Medium | 5-second test on the card at 390 and 1440 |
| "Shopping never needs a membership" under the comparison prevents abandonment from the bag | Medium | Bag-to-plans navigation followed by bag exit |
| Billing problems are understood from an inline banner without a modal | Low (KOHO, Warby Parker pattern) | Support tickets tagged billing after a failed renewal |
