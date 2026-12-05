# Restaurant menu and cart

The shared Shop screen selects this menu for a business with the `kitchen` module on (restaurants and grocers by default; `BUSINESS_ENABLE` and `BUSINESS_DISABLE` switch it). The normal catalog remains the fallback if the kitchen API is disabled. It asks Medusa for locations, regional currency, published product prices, modifier rules, and per-location availability. Use the configured deployment and its sales-channel key; do not use the furniture demo's account.

1. Open Shop as a guest or already signed in.
2. Choose an accepting location and available handoff. Dine-in needs a table number; curbside needs a description.
3. Choose an in-stock priced variant and the required modifiers. Add to bag.
4. Open the same Medusa bag. The line retains its choices and server price, and the summary shows the handoff. Continue to the existing checkout. A nonempty bag for another menu or the regular catalog is not overwritten.

The storefront only sends location/handoff and variant/quantity/modifier IDs. Medusa remains authoritative for availability, access, final pricing, and stock reservation. The menu write responds with the standard Medusa cart projection.

Local verification: strict TypeScript for the Commerce client, store and domain; 23 unit and SDK-backed recorded transport tests, including guest and account requests. The PostgreSQL HTTP suite also exercises the unmocked Commerce SDK, Bag and Checkout stores end to end: two $19.73 items total $39.46, the selected kitchen reserves two, repeated placement events create one ticket, and the guest receipt progresses to ready and handed off. Acceptance and ready notifications use the in-process capture port. A second $19.73 system-provider order is captured and refunded once despite a repeated cancel request. The test uses disposable PostgreSQL 16.16; it never sends provider payments or messages.

Not claimed: live payments, device or browser accessibility, switching an existing guest menu bag into an already-populated signed-in bag, new scheduled-prep flows, grocery substitution/weight, and POS/provider verification.


### Switching from guest to signed-in

A first guest bag becomes the signed-in shopper's bag. When an account
already has a bag, the merge requires the same kitchen, fulfillment mode,
handoff instructions, region, and currency. Both cart locks protect the
revalidation of current stock, choices and prices. The standard Medusa
add and source-line cleanup run in one compensating workflow. Distinct
modifiers and notes for the same variant remain separate; a refusal leaves
both bags intact. A disposable Postgres HTTP test covers concurrent replay,
a changed menu price, a competing cart lock, an existing unfinished execution, and a delayed deletion failure
followed by a successful retry. No real payment or notification is sent.

### Scheduled pickup and timed prep

Pickup, takeout and curbside use the same menu, bag and Medusa order.
The shared picker can request a time in 30, 60 or 120 minutes. The Store
API accepts an exact UTC time up to 24 hours ahead while the kitchen is
taking orders. Checkout checks the longest prep time on the current bag
before it creates any holds or performs payment work. Delivery's existing
slot and provider rules stay separate.

Medusa copies the scheduled pickup to the one kitchen ticket. Its
persisted prep start is the requested time minus the kitchen's prep lead.
Staff can accept or cancel a future ticket; the Scheduled lane holds an
accepted ticket until prep is due. The server refuses an early start even
if a stale tablet still has that action. The shopper's receipt shows the
requested pickup for an active order. Existing unscheduled orders stay on
the normal queue and keep their existing estimate.

The real PostgreSQL control tests cover impossible dates, early/unsupported
requests, stale prep length before order placement, exact scheduled time
on the customer receipt, and refusal/eligibility at the kitchen's prep
boundary. Focused shared-control fixtures exercised the menu's timing
selector and the kitchen display. There is no promise of future opening
hours or capacity booking here, and no live provider or device test.
