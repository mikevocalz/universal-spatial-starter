# Design: You → Membership and Studio+

Screens: `/account/membership` (overview and manage) and `/account/membership/plans` (comparison and contextual paywall), on native and web. Code: `packages/app/screens/membership/`, copy in `packages/app/copy/membership.ts`. Process, in order: `design:user-research` (`research/membership.md`), `design:design-system`, `design:ux-copy`, `design:accessibility-review`, `design:design-critique`, `design:design-handoff`, with a Mobbin pass before each of the three screens (`mobbin/membership.md`).

## 1. Design system: extending ATELIER without new components

No new `@acme/ui` component and no new token. The membership screens compose what the storefront already uses:

| Need | Built from | Why not something new |
| --- | --- | --- |
| Page frame | `ScrollView` + the `RootEmptyState` container classes (`max-w-content-wide`, `px-4 md:px-10`, `pb-24 pt-8`) | Same rhythm as every tab root |
| Section | `Section` with `border-t border-border pt-8`, heading `font-display text-3xl` | The editorial rule-and-heading the Index direction uses |
| Status details | `DetailsList` in `screens/membership/parts.tsx`: the `@acme/ui/html` `<dl>` primitives, one column | Origin and Brilliant-style label/value rows. `KeyValueList` would pull the kit Badge and its GSAP motion (about 55 kB gzipped) onto the page |
| Billing issue, pending, errors | `Notice` in `parts.tsx`, Banner's look without tailwind-variants (`danger` for paused access, `info` for grace and pending, `neutral` for unconfigured and headsets) | Inline, per KOHO and Warby Parker; never a modal |
| Primary action | The storefront CTA (`min-h-12 bg-cta px-7`, `text-on-cta`) | One filled button per state |
| Secondary action | Outline `border-border-strong`, `text-text` | Manage, sign in, check again |
| Quiet action | Underlined text, `min-h-11` | Restore, legal links |
| Feature lists | `Text` rows with a `+` or `·` marker in `text-accent` | The comparison reads as a list, not a table |
| Motion | Kinetrell `membershipConfirmed` (mark, heading, next), `reducedMotion: 'system'`, web only | The only motion in membership, loaded only after confirmation. Native shows the end state (iOS bundle budget, ADR 0014) |

`Button` and `LoadingSkeleton` are not used: both draw the kit's neon look, which is not the ATELIER storefront. `KeyValueList` is replaced for the bundle reason above. The kit `Badge` is skipped for the same reason; the placeholder label is a bordered caption.

## 2. Copy

The deck is `membershipCopy`; every string, including errors and the auto-renew disclosure, lives there. Rules applied:

- Prices only from the store: `join(price)` → "Join Studio+ for $79.99 a year" with the store's localized string; "Price from your store" while it loads; no price at all when billing is unconfigured.
- Each state's heading says what is true now ("Studio+ ends soon", "Studio+ is paused"); the body says what happens next and that rooms stay saved.
- Errors follow what happened + why + what to do, and say "Nothing was charged" wherever that is true.
- The disclosure names the account charged (Apple Account, Google Play account, the card on the web), yearly renewal, the 24-hour cancel window and where to cancel.
- Headsets: "Membership is available from the ATELIER phone app or website" with no link, per Meta policy 1.1.1.
- Localisation: no string concatenates a price into a sentence fragment other than `join` and `disclosure`, both functions so translators can reorder; dates use `Intl.DateTimeFormat` in the reader's locale.

## 3. Accessibility review (design-time, WCAG 2.2 AA)

Not yet run on a device: VoiceOver, TalkBack and browser screen-reader passes are NOT VERIFIED.

| # | Requirement | WCAG | Severity if missed | How the build meets it |
| --- | --- | --- | --- | --- |
| 1 | Every action at least 44 pt / 48 px | 2.5.8 | Major | CTA and outline `min-h-12`, quiet actions `min-h-11` |
| 2 | Visible focus on every control | 2.4.7 | Major | `focus-visible:outline-2 outline-focus` on every button, link and row |
| 3 | Busy and disabled exposed | 4.1.2 | Major | `aria-busy` and `aria-disabled` on the join and restore buttons, `aria-busy` on the plan section while purchasing |
| 4 | Results announced without moving focus | 4.1.3 | Major | Restore, cancel and manage notes are `aria-live="polite"`; purchase failure, pending and verifying banners use `live="alert"` because they answer an action |
| 5 | Status is not colour alone | 1.4.1 | Major | Every banner has a title in words; the danger tone also has the warning icon |
| 6 | Headings in order | 1.3.1 | Minor | Web H1 (native uses the stack title), H2 per section, list titles as `role="heading" aria-level=3` |
| 7 | Lists are lists | 1.3.1 | Minor | Feature lists `role="list"` / `listitem`; markers `aria-hidden` |
| 8 | Contrast | 1.4.3, 1.4.11 | Critical | Only registered pairs: `text`, `text-secondary`, `text-muted` on `bg` and `surface-raised`, `on-cta` on `cta`, banner borders; all measured in `packages/theme/contrast.ts` |
| 9 | Motion can be reduced | 2.3.3 | Minor | `reducedMotion: 'system'` shows the end state at once |
| 10 | Reflow at 320 px and 200% zoom | 1.4.10 | Major | Comparison stacks below `md`; buttons wrap with `flex-wrap`; no fixed widths |
| 11 | The native paywall can be closed | 2.1.2 | Major | `presentPaywallIfNeeded({ displayCloseButton: true })` |

## 4. Critique (before build)

| Finding | Severity | Change made |
| --- | --- | --- |
| The price sat above the comparison, away from the button that charges it | Moderate | Price, CTA and disclosure are one block; the comparison follows |
| A two-column Free vs Studio+ table is cramped at 375 px | Moderate | Stacked lists below `md`, side by side above; Studio+ list first |
| The billing banner and the status heading said the same thing | Minor | Banner title names the payment problem, the heading names the access state ("Studio+ is active", "Studio+ is paused") |
| Restore was only on the overview | Moderate | Restore is on both screens (App Review expects it beside the purchase) |
| Showing the membership state on the Account row would start the SDK on every Account visit | Moderate | The row is a plain link; state loads on the Membership screen |
| Motion on every state would make the screens feel like marketing | Minor | Motion only for the confirmation, lazy-loaded |
| What works | | One primary action per state; no urgency, discounts or countdowns; commerce explicitly outside the membership |

## 5. Handoff

### Layout

| Breakpoint | Overview | Plans |
| --- | --- | --- |
| < md | One column, status section `max-w-content-measure`, comparison stacked | Plan block then comparison, stacked lists |
| ≥ md | Same column, wider gutters (`md:px-10`) | Comparison lists side by side (`md:flex-row md:gap-12`) |

### States

| Entitlement or phase | Overview | Plans |
| --- | --- | --- |
| `none` | "You are on the free plan", See Studio+, comparison | Price, Join, disclosure |
| `active` | "Studio+ is active", Renews row, Manage subscription | "Studio+ is active", Back to membership |
| `grace_period` | Info banner with Update payment method; heading "Studio+ is active" | As active |
| `billing_issue` | Danger banner with Update payment method; heading "Studio+ is paused"; Ended row | "Studio+ is paused", Back to membership (no second purchase while the store retries) |
| `cancelled_active_until` | "Studio+ ends soon", Ends row, Turn renewal back on | As active |
| `expired` | "Your Studio+ membership has ended", Rejoin, comparison | Price, Join |
| unconfigured / error | "Membership is not set up in this build" | Neutral banner, no CTA |
| headset | Status from the account, "available from the phone app or website" | Neutral banner, no CTA, no link |
| `purchasing` / `confirming` | — | Spinner in the CTA, "Opening your store" / "Confirming with your account" |
| `verifying` | — | Info banner "Payment received", Check again |
| `confirmed` | — | Lazy confirmation reveal, Back to membership |
| `pending` / `cancelled` / `failed` | — | Info banner / polite note / danger banner with the mapped error |

### Manage

Native: RevenueCat Customer Center; if it cannot open, `managementURL`, then the App Store or Google Play subscription page. Web: the RevenueCat Billing portal from `managementURL`. If none opens, the note names where to manage it for that store.

### Motion

Web only; native shows the end state.

| Target | From | To | Duration | Delay | Ease |
| --- | --- | --- | --- | --- | --- |
| mark | opacity 0, scale 0.92 | 1, 1 | 480 ms | 0 | cubic.out |
| heading | opacity 0, y 12 | 1, 0 | 420 ms | 140 ms | cubic.out |
| next | opacity 0, y 8 | 1, 0 | 360 ms | 280 ms | cubic.out |

### Edge cases

- No key: one development warning, `unconfigured` copy, everything else in the app works.
- Webhook lag: `verifying`, never a false "free plan" right after paying.
- Signed out: the plans screen offers sign-in first when the auth workstream provides `onRequestSignIn`; buying anonymously still works and the overview notes the membership is on this device only.
- Long localized prices and German-length strings: buttons wrap, no truncation.
- Terms and privacy: placeholders marked "Placeholder" with a note until legal publishes them.
