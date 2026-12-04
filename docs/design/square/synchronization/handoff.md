# Square sync screen: handoff

Route: `apps/medusa/src/admin/routes/square-sync/page.tsx`, served at `/app/square-sync`. Medusa Admin has no nav groups, so "Commerce > Synchronization" is the main sidebar entry labelled **Square sync** (`defineRouteConfig({ label: "Square sync" })`). It replaces `routes/settings/square/page.tsx`, which is deleted.

Helpers in `apps/medusa/src/admin/components/square/`:

| File | Holds |
|---|---|
| `sync-api.ts` | Typed calls to `/admin/square-sync/*`, row types from `packages/commerce/square-pos/contract.ts`, `toFailure()` |
| `sync-store.ts` | `initialSyncState`, `syncController(store)`: loaders, actions, pending keys, notices |
| `sync-copy.ts` | Every string |
| `sync-ui.tsx` | `ActionButton`, `Tag`, `Panel`, `StateBlock`, `FailureBlock`, `RemoteTable`, `Pager`, `SectionSwitch` |
| `sync-sections.tsx` | One component per section |

State: one vanilla Zustand store per mounted page (`useInstanceStore(initialSyncState)`), read with `useStore` selectors. No `useState` or `useReducer`. The settings form keeps its field values in TanStack Form via `useAppForm`.

## Layout

```
┌ Header card ─────────────────────────────────────────────┐
│ Square sync [Sandbox]                 [Process events now]│
│ intro sentence                                            │
│ Square merchant: MLxxxx   (Select when 2+ merchants)      │
│ Health line: "2 events failed and 1 conflict needs ..."   │
└───────────────────────────────────────────────────────────┘
[ offline banner ]           (only when navigator is offline)
[ result message ]           (after an action; Dismiss)
[Overview|Catalog|Inventory|Orders|Customers|Failed jobs 3|Conflicts 1|Reconciliation|Audit|Settings]
┌ tabpanel: the section's cards ────────────────────────────┐
└───────────────────────────────────────────────────────────┘
```

Cards use the dashboard Container look. Content is left aligned. Vertical rhythm `gap-3` between cards, `px-6 py-4` inside, matching Medusa's own pages.

## Sections and data

| Section | Data | Actions |
|---|---|---|
| Overview | `GET /admin/square-sync` (binding, capabilities, inbox/outbox counts, latest event) + `GET bindings/:id/reconciliation` (orders needing a look) | Process events now (header) |
| Catalog | `GET /admin/square-sync/variations?binding_id` | none; banner when `catalog_stale_at` is set |
| Inventory | `locations` from the overview, per binding | none |
| Orders | `GET /admin/square-sync/orders?binding_id` | none |
| Customers | `GET /admin/square-sync/customers?binding_id` | none |
| Failed jobs | `GET inbox?status=failed`, `GET outbox?status=failed`; while the inbox list answers 404, failed events among the overview's 50 most recent | Replay (`POST inbox/:id/replay`), Retry (`POST outbox/:id/retry`) |
| Conflicts | `GET conflicts?status=open`; while it answers 404, the overview's open conflicts (up to 50) | Mark resolved (`POST conflicts/:id/resolve`) |
| Reconciliation | `GET bindings/:id/reconciliation` | none |
| Audit | `GET /admin/square-sync/audit?binding_id` | none |
| Settings | `GET/POST bindings/:id/settings` | Save settings |

Lists page 50 rows at a time (`limit`/`offset`). A section's data loads when the section opens, not before. Every action reloads the overview and the open section.

Not shown, because no route reports it: last successful sync time (the latest event's time stands in, labelled "Latest Square event"), webhook last-received time, and a per-location stock watermark.

## States

| State | Where | What shows |
|---|---|---|
| Loading (first) | page | Title and "Loading…" (`role="status"`) |
| Loading (table) | table | `DataTable` placeholder rows, `aria-busy` |
| Loading (refresh) | table | Old rows stay; "Loading…" under the table |
| Empty | each table | `StateBlock`: what the list holds and how rows get there (copy.md) |
| No merchant | page | "No Square merchant connected" with where to connect one; no tabs |
| Error | page or table | `FailureBlock` (`role="alert"`): what happened, what to do, Try again |
| Offline | page | Orange banner; actions disabled; reloads on the `online` event |
| Signed out (401) | page | "Your session ended", no retry button |
| Permission denied (403) | page or section | "You don't have access to Square sync": names the missing POS role, no retry button |
| Capability unsupported (404 on a list route) | table | "X isn't available on this server" + developer line naming the route. Replaced by the table as soon as the server answers. |
| Square unreachable (503) | action | "Square isn't reachable from Medusa right now…" |
| Pending action | button | Disabled, busy text ("Replaying…"), `aria-busy` |
| Disconnected binding | header | Process events now disabled; Connection chip "Disconnected" |

The SDK's `FetchError` keeps status and `message` but drops the body's `code`, so `toFailure()` sorts by status and shows the server's sentence as "Medusa said: …".

## Responsive

| Width | Behaviour |
|---|---|
| < 640 px (`sm`) | Section switch becomes a labelled Select. Tables switch to record rows (DataTable `layout="auto"`, under 600 px of pane). Fact grids one column. |
| 640–1024 px | Tab row wraps. Count grid two columns. |
| > 1024 px | Count grid four columns. |

All buttons and tabs are at least 44 px tall (`min-h-11`).

## Focus order and keyboard

1. Process events now
2. Square merchant select (when shown)
3. Dismiss on the result message (when shown)
4. Section tab list: one tab stop; Left/Right/Up/Down move and select, Home/End jump; focus follows selection
5. Tab panel content in reading order: Try again, table sort headers, row actions, pager

Row actions are named for their row: "Replay payment.updated, 3 Dec 2026, 14:02", "Mark resolved: Sold item with no Square variation, VAR-123".

## Motion

None added. Medusa's own focus shadow transition applies.
