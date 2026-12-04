# Native register: handoff

Route: `apps/mobile/app/pos.tsx` (served at `/pos`), a one-line re-export of `@acme/app/screens/pos/RegisterScreen`. The navigation registry lists it as a mobile stack screen titled "Register", gated to staff roles (`roles: STAFF`); it is not on any tab, rail or drawer surface.

Backend: the `/admin/square-pos` routes on Medusa (`packages/commerce/square-pos/contract.ts`), called through `createSquarePosClient` with `credentials: 'omit'` and `Authorization: Bearer <token>`. The token comes from `POST {MEDUSA_BACKEND_URL}/auth/user/emailpass`.

## Files (`packages/app/screens/pos/`)

| File | Holds |
|---|---|
| `RegisterScreen.tsx` | The screen: config check, sign-in or register, section switch, phone and tablet layouts |
| `pos-env.ts`, `pos-env.native.ts` | Reads the public backend variables and validates them with `readCommerceEnv` |
| `session-store.ts` | Module Zustand store: staff sign-in, the in-memory token, the client, the core register store, recent sales, refunds, sign-out on 401 |
| `ui-store.ts` | Module Zustand store for field drafts, the open section, the tender sheet and the refund being edited |
| `mobile-payments.ts` | The Mobile Payments SDK port the register passes to the core store (`null` today) |
| `SignInPanel.tsx` | Sign-in form (`useAppForm`) |
| `LocationPanel.tsx` | Location ID entry, loading, error and no-role states, header bar |
| `SellPanel.tsx` | Code field, catalog search and results |
| `CartPanel.tsx` | Cart lines, promo, customer email, totals, Charge |
| `TenderSheet.tsx` | Ways to pay and the cash, Terminal and reader forms |
| `SalePanel.tsx` | Submitting, awaiting Terminal (3 s polling), declined, paid receipt |
| `RegisterPanel.tsx` | Register ID, open with float, session summary, close with counted cash and variance |
| `SalesPanel.tsx` | Recent checkouts and refunds |
| `parts.tsx` | `PanelHeading`, `Amount`, `asDeduction`, `storeCurrency`, `useWide` |
| `copy.ts` | The strings the shared `square-pos/copy.ts` does not have |

State: all Zustand. The core `createRegisterStore` store holds location, staff, capabilities, devices, session, catalog, cart and sale; the screen reads it with `useStore(register, selector)`. No `useState` or `useReducer`. The token lives only in `session-store.ts` memory: no `persist`, no SecureStore, never logged.

## Layouts

Width breakpoint: 768 pt (`useWide`, from `useWindowDimensions`).

Phone (under 768 pt), one column, gutter 16 pt:

```
  (stack header: Register)
┌ Location L8XY… [Cashier]                    │
│ [Change location] [Sign out]                │
│ [ Sell | Cart (2) | Register | Sales ]      │   SegmentedControl
├─────────────────────────────────────────────┤
│ Sell:  Scan or enter a code [__________]    │   focused on tablets only
│        Search the catalog   [__________]    │
│        Oak stool / Natural     $450  3 in stock
│        ...                                   │
│ Cart:  lines, promo, email, totals          │
│        [ Charge $490.00 ]  (solid, full)     │
└─────────────────────────────────────────────┘
```

Tablet (768 pt and wider), gutter 24 pt; Sell shows the catalog and the cart side by side, so the Cart segment is dropped:

```
  (stack header: Register)
┌ Location L8XY… [Cashier]                [Change location] [Sign out] ┐
│ [ Sell | Register | Sales ]                                          │
├────────────── catalog (flex 3) ─────────┬──── cart (flex 2) ─────────┤
│ Scan or enter a code [__________]       │ Cart                        │
│ Search the catalog   [__________]       │ Oak stool    − 1 +  $450    │
│ rows…                                    │ Promo [____] [Apply]        │
│                                          │ Email [____] [Add customer] │
│                                          │ Subtotal / Discount / Tax   │
│                                          │ Total            $490.00    │
│                                          │ [ Charge $490.00 ]          │
└──────────────────────────────────────────┴─────────────────────────────┘
```

While a sale is in progress (`sale` is `submitting`, `awaiting_payment`, `paid` or `failed`), the Sell section (and the Cart segment on phones) shows `SalePanel` in place of search and cart, so staff cannot edit a cart that is being paid.

## Flows

1. **Sign in.** Email + password → `POST /auth/user/emailpass`. 200 with `{ token }` → signed in, the client and core store are created. 401 → "That email and password do not match a staff account." Network failure → network message. Any later 401 from a POS route signs out and shows "Your session ended. Sign in again."
2. **Location.** Enter the Square location ID → `store.selectLocation(id)` (loads `/me`, `/capabilities`, `/devices` when Terminal is on, the register's current session, then the catalog).
3. **Find items.** Code field: focused on arrival on tablets through its focus handle (the kit's native field has no `autoFocus` prop; on phones the keyboard would cover the results), `returnKeyType="done"`, `onSubmitEditing` → `store.scan(code)`; on a hit the field clears and is focused again for the next scan; on a miss the matches show below with "No single item matches {code}." Search: `SearchBar` with 300 ms debounce → `store.search(q)`. Tap a row → `store.add(variantId)`.
4. **Cart.** − / + → `store.setQuantity(line, n ± 1)` (0 removes); Remove → `setQuantity(line, 0)`; Apply → `store.applyPromotion(code)`; a promo chip removes with `store.removePromotion(code)`; Add customer → `store.setCustomerEmail(email)`. Totals are the cart's Medusa totals.
5. **Charge.** Opens the tender sheet with `store.tenderOptions('native')`. When exactly one way to pay is available it is already chosen.
   - Cash: "Cash handed over" parsed with `parseMinor(text, currency)` → `store.pay([{ type: 'cash', amount_tendered_minor }])`. Change due comes back on the cash payment.
   - Square Terminal: device chosen from `store.devices` (preselected when there is one) → `store.pay([{ type: 'terminal', device_id }])` → awaiting.
   - Card reader (Mobile Payments SDK): enabled only when `mobile-payments.ts` exports a port; then `store.pay([{ type: 'mobile_payments_sdk' }])`.
   - Card and gift card: disabled on native, reason "Not available on this device" (Web Payments SDK is web only).
6. **Awaiting Terminal.** `store.verify()` every 3 s while `sale === 'awaiting_payment'`, one request at a time; "Check now" calls it at once; "Cancel payment" → `store.cancelAwaiting()`.
7. **Paid.** Receipt: total, tax, discount, each payment (tender label, card brand and last four, cash handed over and change due), Medusa order id or "Being created", "Open Square receipt" (`Linking.openURL(receipt_url)`), "New sale" → `store.newSale()`.
8. **Declined or failed.** Danger banner with `errorMessage(code)` and the Square failure code. "Choose another way to pay" reopens the sheet (a declined attempt gets a new idempotency key; a network or Square outage reuses it). "Back to the cart" returns to the cart (`newSale` is not called, so the cart stays).
9. **Register.** Register ID field (default `register-1`) → `store.selectRegister(id)`. Closed: Opening float → `store.openRegister(minor)`. Open: float, cash sales, cash refunds, paid in, paid out, expected cash from the session; Counted cash + note → `store.closeRegister(minor, note)`; the closed session shows counted cash and the server's variance.
10. **Sales.** `GET /checkouts?square_location_id=…&limit=25`, newest first. Staff whose `me.permissions` include `refund` see Refund on paid, completed and partly refunded sales: amount (optional) + reason → `POST /checkouts/:id/refunds` with a new idempotency key and the register id when the sale took cash and the register is open.

## States

| State | Trigger | What shows |
|---|---|---|
| Not configured | `readCommerceEnv` → `unconfigured` | `EmptyState` "Store server not configured" with the variables to set |
| Invalid config | `readCommerceEnv` → `invalid` | `EmptyState` "Store server address is not valid" with the reason |
| Signed out | no token | Sign-in form |
| Signing in | form submitting | Sign in button shows its spinner, fields stay |
| Bad credentials | 401 from `/auth/user/emailpass` | `ErrorMessage` under the form |
| Session ended | any 401 from a POS route | Sign-in form with "Your session ended. Sign in again." |
| No location | signed in, no location | Location form |
| Loading location | `status === 'loading'` | `LoadingSkeleton` with "Loading the location" |
| Location error | `status === 'error'` | Danger banner, `errorMessage(code)`, Try again, Change location |
| Offline | any call fails with `network` | Danger banner "No connection to the store server. Nothing was charged…" with Try again |
| No POS role | `me.role === null` | `EmptyState` "No POS role at this location" + Sign out |
| Catalog loading / empty / no match / failed | `catalogStatus` | skeleton rows / "This location has no items yet." / "No items match…" / banner |
| Scan miss | `scanMiss` set | info line under the code field |
| Cart empty | no lines | "The cart is empty…"; Charge disabled |
| Cart busy | `cartBusy` | "Updating the cart" status line, steppers disabled |
| Tender unsupported | `tenderOptions` blocked | option disabled with `tenderReason(block, missingScopes)` |
| Register closed | no open session | cash option reason "Open the register to take cash."; Register section shows the open form |
| Submitting | `sale === 'submitting'` | Panel with spinner text "Sending the payment" |
| Awaiting Terminal | `sale === 'awaiting_payment'` | Info banner, amount, Check now, Cancel payment |
| Declined / failed | `sale === 'failed'` | Danger banner, Square code, Choose another way to pay, Back to the cart |
| Paid receipt | `sale === 'paid'` | Success banner, receipt list, Open Square receipt, New sale |

## Accessibility

- Every control is at least 44 × 44 pt (kit `md` size or `min-h-11` rows).
- The stack header carries the screen title ("Register", from the navigation registry); there is no second title on the page. Each section has an `H2`.
- VoiceOver / TalkBack labels: result row "Add {product} to the cart, {price}, {stock}"; stepper "One fewer {product}" / "One more {product}"; quantity "Quantity {n}"; Remove "Remove {product} from the cart"; promo chip "Remove promo code {code}".
- Status changes are announced through `Banner` (`role="status"`, `alert` for failures) and a `role="status"` line for cart updates.
- The tender sheet traps focus while open (platform sheet) and closes with its labelled Close button.
- Details in `accessibility.md`.

## Not built here

- Camera barcode scanning: waits for a scanner component; the code field takes Bluetooth and USB keyboard-wedge scanners and typed codes today.
- Split tender, card entry and gift cards on native: the web register has them; native card entry waits for the Mobile Payments SDK adapter.
- Cash paid in / paid out: the core store has `moveCash`; the native screen does not offer it yet.
