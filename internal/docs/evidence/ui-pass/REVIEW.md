# UI pass review notes

Step 07 of the per-screen sequence (spec, UX / DESIGN SEQUENCE): one section per lane, appended.

## ui-web-purchase (W3)

Reviewer: the `ecc:react-reviewer` agent on the uncommitted lane diff (code only, no conclusions handed over), checked against the installed sources (`@medusajs/medusa` 2.23.1 store return-reasons route and returns validators, `@medusajs/js-sdk` cart signatures, `@expo/ui` `BottomSheetDialog.js`, solito Link). Every finding was read against the code before acting on it.

| Severity | Finding | Disposition |
|---|---|---|
| High | `CheckoutScreen.stories.tsx:89` expected the finished address step as one string with ` · `; the screen now shows email and address on two lines | Fixed: the story asserts both lines and the `Change: Contact and delivery address` button; lane stories rerun, `Tests 21 passed (21)` |
| Medium | "Return this piece" had the accessible name "Return Arc Modular Sofa", which does not contain the visible label (WCAG 2.5.3) | Fixed: `aria-label` is `Return this piece: <title>` |
| Medium | `<Elements key={scheme}>` remounted the Payment Element on a scheme change and dropped typed card details | Fixed: `AppearanceSync` calls `elements.update({ appearance })`; no remount |
| Low | `OrdersScreen` sets the commerce signed-in flag that `account/bag-sign-in.ts` owns | Kept, with a comment and a DECISIONS row naming when to move it (a shell "commerce session ready" signal) |
| Low | A chosen return reason cannot be cleared | Kept: "Keep it" closes the panel and resets the choice; reopening starts with none |
| Low | The summary aside and its section both carried the heading as a name | Fixed: the aside is `aria-labelledby` the block heading, so the name is announced once |

Verified by the reviewer: the `fields` query on every cart call matches the SDK's `SelectParams` slot; `+items.total,+items.subtotal` are allowed extra fields; `reason_id` is accepted by `StorePostReturnsReqSchema`; every kit prop used exists; other importers of the changed exports (`WishlistScreen`, `payment-form.native.tsx`, labs `IndexCheckout`, `IndexBag`) compile and keep their props; no raw intrinsics, no bare `useState`, money only through `moneyFromMedusa` and `formatMoney`.

## ui-web-shop (W3)

Reviewer: the `ecc:code-reviewer` agent on the uncommitted lane diff (code only, no conclusions handed over), asked for correctness bugs in named areas. Verdict: approve, no finding above its confidence bar. Each area it checked, and what this lane confirmed itself:

| Area | Reviewer | Confirmed here |
|---|---|---|
| Theme bootstrap as a `script` text child | React 19.3.1 Fizz escapes only `<!--` and `</script` in it; `Document.tsx` is a server component, no client re-creation | `curl` of `/home` shows the inline script unescaped; JS-blocked capture paints the cookie's theme (`theme-bootstrap/result.json`) |
| `React.lazy` labs faces in Button, LinkButton, Card, Badge, LoadingSkeleton | Only opt-in paths suspend; default paths never do | `pnpm --filter @acme/ui test` 340/340; first loads measured |
| `LazyEmptyState` wrapper made inside the `lazy()` factory | Created once per module; no re-mounts | search-empty and wishlist-empty captures |
| `fitFrame` | Fit and centring correct; zero-size guard returns the area | Lightbox capture: 596 × 740 frame for a 928 × 1152 photo |
| `CatalogSection` store and effects | Stale responses cancelled; dedupe on "more" | Shop and Search captures, empty-result capture |
| Seed idempotency for the `not-found` page | Guarded by `findOne`; test expects two pages | Seed run on the lane database created one page |
| Native | No web-only API reaches Metro paths | jest 24/24 |
| `:where()` on the RNW mirror rules | Intended; mirror names degrade to no-ops if RNW changes | The Lightbox scrim fills the viewport after the change |

Residual risk named by the reviewer: the `.css-*` mirror names in `apps/web/app/base.css` must still match this react-native-web build (already documented in that file).
