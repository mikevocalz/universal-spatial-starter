# Atelier Commerce Analytics

Open **Commerce analytics** from the Atelier staff workspace as an Ops or Admin user.
The dashboard projects actual Medusa orders into placed/captured/canceled counts,
daily volume, captured order totals by currency, and recent order activity. Select
today, seven days, or thirty days. Today's live view refreshes once per minute
only while the tab is visible. Dates on this surface use UTC; no customer's
identity, address or email is requested or displayed. Order detail stays in the
existing unified Orders workspace.

Reports are exact within their stated UTC period and the 200-order read cap.
Above the cap, use a shorter period. Missing sources, malformed or incomplete
reads, and repeated IDs never appear as zero sales. Test-card/demo orders are
intentionally excluded from real sales reporting; amounts are captured-order
totals (not a refund, payout or accounting ledger). Currency is never summed
across codes, and the dashboard does not guess an order's salesperson.

## Report views and exports

The report builder switches between the overview, daily chart or table, captured
totals by currency, and recent Orders. Save up to eight combinations of a
report view and a period for quick reuse. Saved views are browser-local to the
signed-in staff account and admin path; they contain only predefined filter
choices, never report results, names, or customer data. They are not shared or
synced across devices. Removing a view changes only the browser's settings.

CSV exports contain only the current authorized complete report's visible
dimensions and UTC window. Overview downloads the daily report. Captured
exports keep distinct currency rows and mark missing amounts. No CSV is offered
for unavailable or truncated reads. Each request is still role-checked; a
preset does not grant access to any data.

## Upstream review and safety

[306 Technologies' Medusa Analytics Studio](https://github.com/306-Technologies/medusa-analytics-studio)
is MIT-licensed. Its dashboard/report/live separation informed this independent
implementation; no upstream source was copied. The plugin also offers saved
custom report tiles, location activity, currency conversion and optional SQL over
dedicated views. It requires its own migrations, sales facts/backfill, reader
role and optional database; production Redis is recommended upstream. Neither
the plugin nor its migrations are installed here.

Atelier uses the existing server-side Medusa adapter following the official
[Admin API](https://docs.medusajs.com/api/admin) and
[custom admin guidance](https://docs.medusajs.com/learn/fundamentals/admin).
The endpoint accepts only three named periods and performs bounded GET reads on
the documented order list with fixed field projection, server credentials,
a shared deadline and current staff-role verification. It does not proxy SQL,
accept a free-form query, introduce Redis, write data, or change production settings.

Shared or drag-and-drop report workspaces, long historical/fact reports, live carts/checkouts
and the SQL editor are not included. Evaluate those separately with a dedicated
analytics database, curated views, isolated and audited roles, synthetic load
tests and no primary-database SQL path.
