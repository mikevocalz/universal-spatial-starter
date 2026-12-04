# Point of Sale, register: handoff

Route: `apps/medusa/src/admin/routes/point-of-sale/page.tsx`, served at `/app/point-of-sale`, sidebar label **Point of Sale** (`defineRouteConfig({ label: "Point of Sale" })`). Medusa Admin has no nav groups, so this stands for "Commerce > Point of Sale".

## Files

| File | Holds |
|---|---|
| `components/pos/pos-api.ts` | The shared client (`createSquarePosClient`) wired for the dashboard session, `newKey`, the location list read from `GET /admin/square-sync`, `Remote<T>` |
| `components/pos/pos-store.ts` | The page store (section, online flag, every form field, admin-section loads) and the actions that write to it |
| `components/pos/pos-copy.ts` | Strings this page adds. Shared register strings stay in `packages/commerce/square-pos/copy.ts` |
| `components/pos/pos-ui.tsx` | `ActionButton`, `Tag`, `Panel`, `StateBlock`, `Field`, `AmountField`, `SectionTabs`, `MoneyRow` |
| `components/pos/web-payments.tsx` | Square Web Payments SDK loader and the card / gift card host |
| `components/pos/register-section.tsx` | Catalog, cart, tender panel, receipt |
| `components/pos/transactions-section.tsx`, `registers-section.tsx`, `devices-section.tsx`, `staff-section.tsx` | The other sections |

Shared core used as is (relative imports, `apps/medusa` has no `@acme/commerce` dependency): `client.ts`, `register-store.ts` (`createRegisterStore`), `tenders.ts` (`canSplit`, `capability`), `copy.ts` (`TENDER_LABEL`, `tenderReason`, `errorMessage`, `CHECKOUT_STATUS_LABEL`, `formatMoney`, `parseMinor`).

State: two Zustand stores per mounted page, both created once through `useInstanceStore`: the core register store and the page store. No `useState`, no `useReducer`.

## Layout

```
┌ Header card ─────────────────────────────────────────────────────────┐
│ Point of Sale [Sandbox]                         Signed in as cashier  │
│ Location [select: L8Q2…]   Register [register-1] [Use register]       │
│ Register open since 09:02 · or · Register closed (open it in Registers)│
└───────────────────────────────────────────────────────────────────────┘
[offline banner]  [connection banner]
[Register | Transactions | Registers & cash drawers | Devices | Staff]   (tablist ≥ sm, select < sm)

Register tab, ≥ lg (1024px):
┌ Items ───────────────────────────────┐ ┌ Sale ──────────────────────┐
│ Scan or type a barcode [__________]  │ │ Oak stool · SKU OAK-1       │
│ Search items [__________]            │ │  [-] 2 [+]  $90.00 [Remove] │
│ ┌──────────┐┌──────────┐┌──────────┐ │ │ Promo code [____] [Apply]   │
│ │Oak stool ││Linen     ││ ...      │ │ │ Customer email [__] [Save]  │
│ │$45.00    ││$120.00   ││          │ │ │ Subtotal / Discount / Tax   │
│ │4 in stock││Not tracked│         │ │ │ Total            $98.00     │
│ └──────────┘└──────────┘└──────────┘ │ ├ Payment ───────────────────┤
└──────────────────────────────────────┘ │ (•) Card  ( ) Cash ...      │
                                         │ off: Square Terminal: reason│
                                         │ [card iframe host]          │
                                         │ [Charge $98.00]             │
                                         └─────────────────────────────┘
```

| Width | Register tab |
|---|---|
| ≥ 1024px | Two columns, `grid-cols-[minmax(0,1fr)_24rem]`, items left, sale right (grid placement; Sale stays first in the DOM) |
| 640–1023px | One column: sale card above items, so the total and Charge stay near the top on an iPad in portrait |
| < 640px | One column, item grid two across, section switch becomes a select |

Item tiles: `grid-cols-2 sm:grid-cols-3 xl:grid-cols-4`, each tile a button.

## Components (exact imports)

| Piece | Import |
|---|---|
| Structure: `Section`, `Header`, `Heading`, `View`, `Paragraph`, `Text`, `List`, `ListItem`, `Label`, `Input`, `Select`, `Button`, `Link`, `Fieldset`, `Legend` | `@acme/ui/html/host` |
| Tabs (`role="tab"`, `aria-selected`, `tabIndex`, `onKeyDown`), `Form` | `@acme/ui/html/elements` |
| Tables in other sections | `DataTable`, `ColumnDef` from `@acme/ui/admin/table` |
| Page state | `useInstanceStore`, `useStore` from `@acme/ui/use-instance-store` |

## Flow and calls

| Action | Store call | Route |
|---|---|---|
| Choose location | `register.selectLocation(id)` | `GET /admin/square-pos/me`, `/capabilities`, `/devices` (Terminal on), `/registers/:id/current` (sessions on), `/catalog` |
| Use register | `register.selectRegister(id)` | `GET /registers/:id/current` |
| Search | `register.search(q)` (250 ms after typing stops) | `GET /catalog?q=` |
| Scan (Enter in barcode field) | `register.scan(code)` | `GET /catalog?q=&limit=5`, then `POST /carts` (first line) and `POST /carts/:id/lines` |
| Tap an item | `register.add(variantId)` | `POST /carts/:id/lines` or `/lines/:line_id` |
| Stepper / Remove | `register.setQuantity(lineId, n)` (0 removes) | `POST /carts/:id/lines/:line_id` |
| Promo | `register.applyPromotion(code)` / `removePromotion(code)` | `POST`/`DELETE /carts/:id/promotions` |
| Customer email | `register.setCustomerEmail(email)` | `POST /carts/:id/customer` |
| Card | SDK `card.tokenize()` → `register.pay([{ type: 'card', source_id }])` | `POST /checkouts` |
| Gift card | SDK `giftCard.tokenize()` → `register.pay([{ type: 'gift_card', source_id }])` | `POST /checkouts` |
| Cash | `register.pay([{ type: 'cash', amount_tendered_minor }])` | `POST /checkouts` (with `register_id`) |
| Terminal | `register.pay([{ type: 'terminal', device_id }])`, then `register.verify()` every 3 s while waiting | `POST /checkouts`, `POST /checkouts/:id/verify` |
| Cancel waiting Terminal | `register.cancelAwaiting()` (needs `void`) | `POST /checkouts/:id/cancel` |
| Split | tokenize each SDK method used, then one `register.pay([...])` with `amount_minor` on every tender | `POST /checkouts` |
| New sale | `register.newSale()` and focus the barcode field | none |

Card loading: an effect adds `<script src={capabilities.web_payments.script_url}>` once per URL, then `Square.payments(application_id, location_id)`, `payments.card()` (or `giftCard()`), `attach(hostElement)`. The effect destroys the method on unmount or when the location changes. The SDK surface used is typed locally in `web-payments.tsx`.

## States

| State | Trigger | Shows |
|---|---|---|
| No location yet | page load, overview loading | "Loading locations" status line |
| No mapped location | overview has no `locations` | "No Square location is mapped yet" with a pointer to Square sync |
| Locations failed | overview call failed | error text by status, Retry |
| Loading register | `status === 'loading'` | status line "Loading the register" |
| Register failed | `status === 'error'` | `errorMessage(error.code)`, Retry (re-selects the location) |
| No POS role | `me.role === null` | "You have no POS role at this location. Ask a manager to add you in Staff." Nothing else renders |
| Permission denied | 403 `forbidden` on any call | `errorMessage('forbidden')` where the call was made |
| Not connected | a capability reason `not_connected`, or `not_connected` error | Connection banner: `errorMessage('not_connected')` |
| Sandbox | `capabilities.environment === 'sandbox'` | "Sandbox" chip in the header |
| Offline | `navigator.onLine === false` or the last sale error is `network` | Orange banner with `errorMessage('network')`; Charge buttons disabled. While a Terminal checkout waits it adds that the Terminal keeps running |
| Empty catalog | search ready, no variants | "No items match" (with query) or "No items at this location" |
| Scan miss | `scanMiss` set | "No single item has the code 1234. Pick it from the list." |
| Empty cart | no cart or no lines | "Scan an item or pick one from the list to start a sale." Tender panel hidden |
| Cart busy | `cartBusy` | stepper and remove disabled, `aria-busy` on the sale card |
| Cart error | `cartError` | `errorMessage(code)` under the lines |
| Tender off | `option.enabled === false` | Radio disabled; line under it: `tenderReason(block, missingScopes)` |
| Card loading | SDK script or `card()` pending | "Loading card entry" status; Charge disabled |
| Card SDK failed | script error, `payments()` threw, attach failed | "Card entry did not load." with the SDK message, Retry |
| Tokenize failed | `tokenize()` status not OK | the SDK's own error messages (card number, expiry), nothing sent to Medusa |
| Submitting | `sale === 'submitting'` | Charge reads "Charging…", every tender control disabled |
| Awaiting Terminal | `sale === 'awaiting_payment'` | "Waiting for payment on {device}" with the total, polite live region; Cancel (with `void`) or "Ask a manager or cancel on the Terminal" |
| Declined | `saleError.code === 'payment_declined'` or checkout `failed` | `errorMessage('payment_declined')`, Square's `failure_code` in small text, tender panel stays for another try |
| Other failure | `saleError` | `errorMessage(code)`; retry keeps the same idempotency key when the store kept it |
| Paid | `sale === 'paid'` | Receipt card: status label, total, each payment (tender, brand, last 4, amount, cash tendered and change due), Square receipt link, Medusa order id or "Medusa order is being created", New sale |

## Split tender

Shown as a "Split payment" choice in the tender list only when `canSplit(context)` is true. Rows: one amount per enabled splittable tender (card, cash, gift card; at most one of each, which keeps to the contract's limit of four). "Remaining" = cart total − sum of typed amounts, from the cart's `total` only. Charge is enabled when Remaining is exactly zero, every typed amount parses (`parseMinor`), and cash has an amount tendered ≥ its part. The server re-checks the sum.

## Keyboard and focus

1. Location select → Register field → Use register → section tabs (one tab stop, arrows move) → barcode field (focused on load and after New sale) → search → item tiles (Tab order follows the grid) → cart lines (−, quantity, +, Remove) → promo → email → tender radios (arrow keys inside the radio group) → tender detail (card iframe, cash amount, device select) → Charge.
2. Enter in the barcode field calls `scan`; the field clears on a hit and keeps the code on a miss.
3. Enter in promo, email and cash fields submits that small form (each is its own `Form`).
4. Escape does nothing special: no modal on this screen.

## Exchange (pointer)

Defined in `docs/design/square/pos-admin/handoff.md`.
