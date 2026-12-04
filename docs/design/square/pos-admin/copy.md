# Point of Sale, admin sections: copy

Shared strings (`errorMessage`, `CHECKOUT_STATUS_LABEL`, `TENDER_LABEL`, `tenderReason`, `formatMoney`, `parseMinor`) come from `packages/commerce/square-pos/copy.ts`; the list is in `docs/design/square/pos-register/copy.md`. Page strings below live in `apps/medusa/src/admin/components/pos/pos-copy.ts`.

| Where | Text |
|---|---|
| Transactions | Sales · Sales at this location, newest first · Time · Status · Total · Paid with · Actions · View / View sale from {time} · No sales yet / Sales taken at this location appear here. · Reload · Previous · Next · {from}–{to} of {count} |
| Sale detail | Sale, {time} · Close · Items sold · The items of this sale could not be read. · Payments · Refunds from this page · Refunded · Tax · Discount |
| Refund | Refund · Amount / Leave empty to refund everything left ({amount}). · Reason / Shown on the Square refund. Up to 192 characters. · Add a reason. · Register paying out the cash / This sale was paid partly in cash, so the refund comes out of a register. · Refund {amount} / Refund everything left · Refunding… · Refund and start exchange / Refunds the amount, then opens a new sale for the same customer. · Your POS role cannot refund. Ask a POS manager. · This sale is fully refunded. · Only paid sales can be refunded. · Refunded {amount}. |
| Refund status | Pending · Completed · Rejected · Failed |
| Drawer | Register {id} · Open · Closed · Opened {time} by {user} · Closed {time} by {user} · Opening float · Cash sales · Paid in · Paid out · Cash refunds · Expected in drawer · Counted · Variance |
| Open | Open the register · Cash in the drawer now · Open register · Opening… |
| Paid in / out | Paid in or paid out · Paid in · Paid out · Amount · Reason · Record · Recording… · Recorded. |
| Close | Close the register · Cash counted / Count every note and coin in the drawer. The server works out the variance. · Note · Close register · Closing… |
| Drawer limits | Load the catalog first so the register knows the currency. · Your POS role cannot open or close the register. · Your POS role cannot record paid in or paid out. · Register sessions are not enabled for this location. |
| History | Session history · Register sessions at this location, newest first · Opened · Closed · Still open · Movements / Show cash movements for the session opened {time} · Cash movements, session opened {time} · No cash moved in this session. · No sessions yet / Open the register to start the first one. |
| Movement types | Paid in · Paid out · Cash sale · Change given · Cash refund |
| Square drawers | Square drawer shifts · Drawers opened on Square's own POS app. Read only; they are separate from the registers above. · Square has no drawer shifts for this location. |
| Devices | Square Terminals · Terminals paired with this location in Square. Pair a new one in Square's dashboard with a device code. · Name · Type · Status · Device id · Reload · Unnamed device · empty: `tenderReason('no_device')` |
| Staff | Staff · Who can sell, refund and run the drawer at this location. · Person · Role · Changed · Actions · Role for {name} · Save role · Remove POS access · Remove {name}'s POS access? They can no longer sell or see sales here. · Remove access · Keep access · Saved {name}'s role. · Removed {name}'s POS access. · Only a POS manager can change roles. · No one has a POS role here yet / Give staff a role from this list once they have a Medusa admin account. |
| Capability off | `tenderReason` wording via `capabilityReason()`: missing scopes name the Square permissions to grant |

## Choices

- "Variance" kept as the drawer word: it is what Square, Shopify and Fresha managers read on their close screens ("difference" in Fresha). The amount's sign says over or short.
- "Refund and start exchange" says both steps; the hint under it says the order.
- The remove confirmation names the person and the consequence, and the buttons say "Remove access" / "Keep access", not OK / Cancel.
