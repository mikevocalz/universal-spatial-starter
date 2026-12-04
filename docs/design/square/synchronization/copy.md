# Square sync screen: copy

Source of truth: `apps/medusa/src/admin/components/square/sync-copy.ts`. This file lists the strings with the reasoning; if they differ, the code wins and this file gets fixed.

Rules: sentence case; plain verbs; name things the way an operator does ("event from Square", "update to Square", "stock owner"), not the way the database does (inbox, outbox, direction); errors say what happened, why, and what to do; no apologies; an action keeps its name in its result ("Mark resolved" → "Conflict marked resolved").

## Page

| Element | Copy |
|---|---|
| Title | Square sync |
| Tag | Sandbox |
| Intro | Square POS sales, stock counts and customers flowing into Medusa. Medusa stays the record; Square changes arrive here first. |
| Merchant | Square merchant |
| Primary action | Process events now / Processing… |
| Health line, all clear | Nothing needs attention. Square events are being applied as they arrive. |
| Health line, webhooks off | No failures, but Square events are not arriving: webhooks are off on this server. |
| Health line, no credentials | No failures, but stock updates to Square are paused until Medusa has Square credentials. |
| Health line, both off | No failures, but sync is not running: webhooks are off and Medusa has no Square credentials yet. |
| Health line, problems | "2 events failed, 1 update to Square failed and 3 conflicts need a decision." Parts appear only when non-zero, joined with commas and a final "and". |
| Offline | You're offline. What you see is from your last connection, and actions are off until you reconnect. |
| Sections | Overview, Catalog, Inventory, Orders, Customers, Failed jobs, Conflicts, Reconciliation, Audit, Settings |
| Tab count (screen reader) | ", 3 to review" |

## Overview

Connection chips: Connected / Disconnected; Receiving Square webhooks / Webhooks off: Medusa has no signature key, so Square events are not received; Square API reachable / Sending to Square paused: Medusa has no Square credentials yet; Catalog changed in Square since the last import.

Facts: Environment, Connected, Latest Square event (None yet). Counts: Events waiting, Events applied, Events held for a decision, Events failed, Updates waiting to send, Updates failed, Updates sent, Orders that need a look.

## Results (announced, then shown)

| Action | Success |
|---|---|
| Process events now | Processed events: 4 applied, 1 held, 0 failed. 2 updates sent to Square. (or: Updates to Square stay queued until Medusa has Square credentials.) |
| Replay | Event queued again. Process events now to run it straight away. |
| Retry | Update queued to send again. |
| Mark resolved | Conflict marked resolved. It reopens if Square sends the same problem again. |
| Save settings | Sync settings saved. |

Failure titles: Events weren't processed / Event wasn't replayed / Update wasn't retried / Conflict wasn't resolved / Settings weren't saved / Square sync didn't load.

## Failure bodies (by HTTP status)

| Kind | Body |
|---|---|
| Offline / network | Medusa can't be reached from this browser. Reconnect and try again. Nothing was changed. |
| 401 | Title "Your session ended". Sign in to Medusa again, then come back to this page. |
| 403 | Title "You don't have access to Square sync". Your staff account lacks the POS role that covers sync for this business. Ask an owner or admin to add it. |
| 404 on an action | That record no longer exists, or it already moved on. Refresh to see the current list. |
| 409 on Replay | That event is already waiting to run, or it was applied in the meantime. Refresh the list. |
| 409 on Retry | That update is already queued or was sent in the meantime. Refresh the list. |
| 400 | Medusa refused the request. + server sentence |
| 503 | Square isn't reachable from Medusa right now. Medusa may not have Square credentials yet, or Square didn't answer. Try again later. |
| Other | Medusa returned an error (500). Try again; if it keeps happening, check the Medusa server logs. |

When the server sent its own sentence, it follows as: Medusa said: “…”.

## Capability unsupported (404 on a list route)

"Failed events isn't available on this server" / "This Medusa server doesn't list failed events yet, so there is nothing to show. The table appears here once the server is updated." / "For your developer: GET /admin/square-sync/inbox?status=failed answered 404."

## Empty states

| List | Title | Body |
|---|---|---|
| No merchant | No Square merchant connected | Connect a Square Sandbox merchant from the Square integration settings. Its events, stock and orders show up here once it is linked to Medusa. |
| Catalog | No variations linked yet | Square variations appear here once they match a Medusa variant by SKU or a staff member links them. |
| Inventory | No locations mapped | Map a Square location to a Medusa stock location to choose which side owns its stock. |
| Orders | No Square orders imported | Orders taken on Square POS appear here after Square sends them or an import runs. |
| Customers | No Square customers linked | Customers appear here once customer import is on in Settings and Square sends them. |
| Failed events | No failed events | Every Square event Medusa received was applied, skipped as a repeat or held as a conflict. |
| Failed updates | No failed updates | Every update Medusa queued for Square was sent or is still waiting its turn. |
| Conflicts | No open conflicts | Nothing needs a decision. Conflicts appear when a Square change cannot be applied as sent. |
| Reconciliation | No orders to reconcile | Reconciliation compares each imported Square order with its payments and refunds. Nothing is imported yet. |
| Needs a look | (body only) Every imported order balances against its payments and refunds. |
| Audit | No sync changes recorded | Connections, mappings, replays and resolved conflicts are recorded here with who made them. |

## Vocabulary

| Engine term | Screen term |
|---|---|
| inbox event | event from Square |
| outbox row | update to Square |
| `conflict` status | held for a decision |
| `inventory_direction` | stock owner: "Square counts set Medusa stock" / "Online sales update Square" / "Stock not synced" |
| `balance` | Balanced, Unpaid, Partly paid, Partly refunded, Refunded, Overpaid, Refunded more than paid, Total unknown |
| conflict kinds | Square variation with no Medusa variant; Sold item with no Square variation; Square count that is not a whole number; Mapped variation deleted in Square; Variant already follows another variation; Payment changed order, amount or currency; Refund changed payment, amount or currency |

Localization: strings are built with template literals in `sync-copy.ts`; plurals use `plural(n, one, many)`, which covers English only. Numbers and money go through `Intl`.
