# Point of Sale, admin sections: handoff

Same route and files as `docs/design/square/pos-register/handoff.md`. The sections below share the page header, the location select, the connection and offline banners, and the section tabs.

## Transactions

Calls: `client.checkouts({ square_location_id, limit: 25, offset })`, `client.checkout(id)`, `client.cart(cart_id)` (the lines sold), `client.refund(id, body)`.

```
┌ Transactions ───────────────────────────────────────────┐
│ Time        Status            Total     Tenders   [View] │  DataTable, 25 a page
│ 3 Dec 10:02 [Completed]       $98.00    Card      [View] │
└──────────────────────────────────────────────────────────┘
┌ Sale chk_… ─────────────────────────────────────────────┐
│ Status, total, tax, discount, refunded                    │
│ Items sold (from the cart)                                │
│ Payments: Card Visa •••• 1111 $98.00 [Square receipt]     │
│ Refunds made here (from the refund answer)                │
│ ┌ Refund ─────────────────────────────────────────────┐   │
│ │ Amount (empty = everything left) [____]              │   │
│ │ Reason [_______________] (required, 192 max)         │   │
│ │ Register (only when a payment was cash) [register-1] │   │
│ │ [Refund $98.00]   [Refund and start exchange]        │   │
│ └──────────────────────────────────────────────────────┘   │
└──────────────────────────────────────────────────────────┘
```

| State | Shows |
|---|---|
| Loading | DataTable loading rows |
| Empty | "No sales at this location yet." |
| Failed | `errorMessage(code)`, Retry |
| `refund` missing | Refund form replaced by "Your POS role cannot refund. Ask a manager." |
| Nothing left to refund | status `refunded`, or `refunded.amount >= total.amount` | "This sale is fully refunded." |
| Not refundable status | `awaiting_payment`, `failed`, `canceled` | "Only paid sales can be refunded." |
| Refunding | button "Refunding…", fields disabled |
| Refund failed | `errorMessage(code)`; a retry after `network` or `square_unavailable` reuses the key |
| Refund done | the checkout from the answer replaces the detail; refunds listed with status |

Idempotency: the refund form holds one key, made when the form first changes after a load or a finished refund. A retry with unchanged fields reuses it; editing amount, reason or register makes a new one; success clears it.

### Exchange

The contract refunds an amount; it cannot name lines (`SquarePosRefundRequest` has `amount_minor`, no line ids), and there is no list-refunds route. So:

1. The detail shows the items sold, read from `GET /carts/:cart_id`.
2. Staff types the amount for the returned items (line totals are shown beside each item so they can read it off) and a reason, and presses **Refund and start exchange**.
3. On success the page switches to Register, calls `register.newSale()`, and, if the original cart had a customer email, calls `register.setCustomerEmail(email)` on the first added item. Staff then scans the replacement items and takes payment as usual.

Contract gap reported to the lead: per-line refunds (return line ids and quantities, restock), and `GET /checkouts/:id/refunds`.

## Registers & cash drawers

Calls: `register.openRegister(floatMinor)`, `register.moveCash(type, amountMinor, reason)`, `register.closeRegister(countedMinor, note)`, `client.sessions({ square_location_id, register_id })`, `client.movements(sessionId)`, `client.drawerShifts({ square_location_id })` when `cash_drawer_shifts` is enabled.

```
┌ Register register-1 ─────────────────── [Open] chip ────┐
│ Opened 09:02 by user_…                                    │
│ Float $200.00 · Cash sales · Paid in · Paid out ·         │
│ Cash refunds · Expected in drawer $412.00                 │
│ ┌ Paid in / out ─┐  ┌ Close register ──────────────────┐ │
│ │ (•)In ( )Out    │  │ Counted cash [____]             │ │
│ │ Amount, Reason  │  │ Note [____]   [Close register]  │ │
│ └─────────────────┘  └─────────────────────────────────┘ │
└──────────────────────────────────────────────────────────┘
Closed session result: Expected / Counted / Variance (server), variance chip green at 0, orange otherwise
Session history (DataTable) → select → movements list
Square drawer shifts (read only) or capability state
```

Currency for typed amounts: the open session's currency, else the cart's, else the first priced catalog variant's. When none is known the amount fields are disabled with "Load the catalog first to know the currency." (The contract gives no location currency outside the catalog and cart.)

| State | Shows |
|---|---|
| `register_sessions` off | capability reason via `tenderReason` mapping, nothing else |
| Closed, no session | Open form: float amount, "Open register" |
| No `register_open_close` | open/close forms replaced by `errorMessage('forbidden')` |
| No `cash_movement` | paid in/out form replaced likewise |
| Just closed | the closed session stays visible with variance until the next open |

## Devices

Calls: `client.devices(square_location_id)`. If `payments_terminal` is off, show the capability state with its reason and missing scopes and do not call the route. Table: name, product type, status, id.

## Staff

Calls: `client.staff(square_location_id)`, `client.setStaffRole(userId, { square_location_id, role })`, then reload. Only when `me.permissions` includes `manage_staff`; otherwise "Only a POS manager can change roles." Each row: email (or user id), role select (Manager, Cashier, Viewer), Save, and "Remove POS access" which asks inline "Remove {email}'s POS access?" with "Remove access" / "Keep access".

## Keyboard

Each section is a `role="tabpanel"` labelled by its tab. Forms are real `Form` elements, Enter submits. Error text is linked to its field with `aria-describedby`. Results announce through one polite live region per section.
