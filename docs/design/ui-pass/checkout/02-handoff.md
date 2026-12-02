# Checkout: handoff

Route `/checkout` → `CheckoutScreen` (`packages/app/screens/commerce/CheckoutScreen.tsx`).

## Grid

`CommercePage` (`packages/app/screens/commerce/parts.tsx`): `StorefrontPage` content column, `w-full gap-8 self-center px-4 pb-24 pt-8 md:px-10`, web `H1` `font-display text-4xl md:text-5xl font-bold`. The `main` landmark comes from the shell (`packages/app/screens/shell/WebShell.tsx`). Checkout uses `wide` (72rem). Populated: `View gap-8 lg:flex-row-reverse lg:items-start lg:gap-12`. DOM order is summary first, steps second, so on phones the summary card sits above the steps; from 1024 `flex-row-reverse` puts it on the right, `lg:basis-5/12`, `lg:sticky lg:top-6`. Steps column `min-w-0 gap-6 lg:flex-1`.

## Tokens

`bg`, `surface-raised` (every card), `border` hairlines, `border-strong` field and outline edges, `text`, `text-muted`, `cta` / `on-cta`, `accent` (chosen delivery option edge and check, selection only), `focus`, `danger`. Radius: `rounded-media` cards and summary packshots, `rounded-control` fields, buttons and option rows.

## Components

| Component | Props in use |
|---|---|
| `SummaryAside` → kit `Card` | `labelledBy="checkout-summary-heading"` (named once, by the block heading); lines with `LineThumbnail size="sm"` (48×60), `SummaryRow` subtotal, discount, delivery, tax, strong total |
| `PanelBlock` (kit `Card` + `Block flush`) | one per step: address, delivery, promotion, payment |
| kit `TextField` | `surface="raised"`, label, `error`, `autoComplete` + `textContentType` per field (`FIELDS`) |
| kit `Button` | "Continue to delivery" `size="lg" fullWidth loading`; "Apply" `variant="outline" size="lg"` |
| kit `OptionPicker` | delivery `layout="list"`, `detail` = Medusa price via `amountText` or "Free"; white-glove windows `layout="cards"` per day |
| `ChangeLink` | "Change" on a finished step, `aria-label` "Change: <step heading>" |
| `PaymentForm` → `stripe-element.web.tsx` | Stripe Payment Element with `webAppearance(scheme)` (kit colours, `controlShape` 8px) |
| `PressAction` → kit `Button` | test order, retry payment, place order after a paid-not-placed failure |
| kit `ErrorMessage` | `StepError`, promotion refusal |

## States and the one solid action

| State | Shows | Solid action |
|---|---|---|
| Loading | `LinesSkeleton` | none |
| Empty bag | `StateBlock` "Your bag is empty" | `ActionLink` "Browse the shop" |
| Address step | address card open, later steps closed | "Continue to delivery" (Apply is outline) |
| Address errors | inline errors, focus on the first | "Continue to delivery" |
| Delivery step | `OptionPicker`; choosing advances | none while choosing (the choice is the action); white-glove windows likewise |
| Payment step, Stripe | Payment Element + "Pay securely" | "Pay securely" |
| Payment step, local test provider | note + "Place test order" | "Place test order" |
| Payment failure | `ErrorMessage` `paymentFailed`, form kept | "Pay securely" |
| Paid, not placed | `paidNotPlaced` sentence | "Place order" |
| Step failed / offline | `ErrorMessage` `failed` | the open step's action |
| No payment provider | `noPayment` sentence | none |

## Breakpoints

| Width | Layout |
|---|---|
| 320 | One column, `px-4`. NOT VERIFIED: the sweep shoots 390, 768 and 1440 only |
| 375 | One column, `px-4`. NOT VERIFIED: same reason |
| 390 | One column, `px-4` (captured) |
| 768 | One column, `md:px-10` (captured) |
| 1024 | `lg:` rules start here. NOT VERIFIED: no 1024 capture; the classes are the same as at 1440 |
| 1440 | `lg:` layout inside the max width (captured) |
| Fold, folded | The phone layout: a folded cover screen is under 768 wide |
| Fold, open | The 768 layout: an open inner screen sits between `md` and `lg`. NOT VERIFIED on a device (devices run in W7) |

## Captures

AFTER captures: `docs/evidence/ui-pass/visual/after/ui-web-purchase/`, named `<route id>--<state>--<width>--<scheme>.png` (Playwright Chromium, `tooling/ui-sweep.mjs`, 390/768/1440, light and dark). Browser renders, not device evidence. Step captures from the flow script: `checkout-step-{address,delivery,payment}--{1440--light,390--dark}.png`, `checkout-address-errors--*.png`.

## Not verified

- Stripe Payment Element render: no Stripe test keys in the local stack, so the payment step shows the local test provider. The appearance code is typed and built only.
- White-glove windows: the local seed's address took parcel delivery; the cards layout was not rendered with real slots.

## After critique rounds 1 and 2

- Below 1024 px the summary opens on its heading and Medusa's total, with "Show the N pieces" (a `ChangeLink` on a store flag) revealing the lines and rows; from 1024 px everything shows. The first address field is on the first screen at 390.
- Delivery: picker legend "Choose how it arrives"; a solid "Continue to payment" whenever Medusa already holds a method (and a window for white-glove), because re-pressing the chosen option does nothing. This is the delivery step's one CTA.
- Promotion: "Add a promotion code" link opens the field and the outline Apply.
- Summary rows: Delivery "Free" when `shipping_total` is 0; Tax "After your address" until an address is saved, then Medusa's `tax_total`.
- Lines carry the swatch chip and the `MATERIALS` name.
