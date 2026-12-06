// Every string the Square sync screen shows, in one place so the wording
// stays consistent (docs/design/square/synchronization/copy.md lists them
// with their rationale). Sentence case, plain verbs, no blame.
import type { InventoryDirection, OrderBalance, SyncFailure } from "./sync-api"

export const PAGE = {
  title: "Square sync",
  intro: "Square POS sales, stock counts and customers flowing into Medusa. Medusa stays the record; Square changes arrive here first.",
  sandbox: "Sandbox",
  merchantLabel: "Square merchant",
  sectionLabel: "Section",
  sectionsName: "Sync sections",
} as const

export type SectionId =
  | "overview"
  | "catalog"
  | "inventory"
  | "orders"
  | "customers"
  | "failed"
  | "conflicts"
  | "reconciliation"
  | "audit"
  | "settings"

export const SECTIONS: readonly { value: SectionId; label: string }[] = [
  { value: "overview", label: "Overview" },
  { value: "catalog", label: "Catalog" },
  { value: "inventory", label: "Inventory" },
  { value: "orders", label: "Orders" },
  { value: "customers", label: "Customers" },
  { value: "failed", label: "Failed jobs" },
  { value: "conflicts", label: "Conflicts" },
  { value: "reconciliation", label: "Reconciliation" },
  { value: "audit", label: "Audit" },
  { value: "settings", label: "Settings" },
]

export const DIRECTION: Record<InventoryDirection, string> = {
  square_to_medusa: "Square counts set Medusa stock",
  medusa_to_square: "Online sales update Square",
  none: "Stock not synced",
}

export const CONFLICT_KIND: Record<string, string> = {
  unmapped_variation: "Square variation with no Medusa variant",
  unmapped_inventory_item: "Sold item with no Square variation",
  invalid_quantity: "Square count that is not a whole number",
  variation_deleted: "Mapped variation deleted in Square",
  variant_already_mapped: "Variant already follows another variation",
  payment_mismatch: "Payment changed order, amount or currency",
  refund_mismatch: "Refund changed payment, amount or currency",
}

export const BALANCE: Record<OrderBalance, string> = {
  balanced: "Balanced",
  unpaid: "Unpaid",
  partially_paid: "Partly paid",
  partially_refunded: "Partly refunded",
  refunded: "Refunded",
  overpaid: "Overpaid",
  over_refunded: "Refunded more than paid",
  total_unknown: "Total unknown",
}

export const MAPPING_SOURCE: Record<string, string> = {
  square_import: "Imported from Square",
  sku_match: "Matched by SKU",
  manual: "Linked by staff",
  medusa_export: "Created from Medusa",
}

export const EVENT_STATUS: Record<string, string> = {
  pending: "Waiting",
  processed: "Applied",
  ignored: "Skipped",
  conflict: "Held for a decision",
  failed: "Failed",
}

export const OUTBOX_STATUS: Record<string, string> = {
  pending: "Waiting",
  sending: "Sending",
  sent: "Sent",
  failed: "Failed",
  cancelled: "Cancelled",
}

/** Lowercase snake_case reasons the engine stores, shown as words. */
export const humanize = (value: string) => {
  const spaced = value.replace(/[_.]+/g, " ").trim()
  return spaced ? spaced.charAt(0).toUpperCase() + spaced.slice(1) : value
}

export const label = (map: Record<string, string>, key: string) => map[key] ?? humanize(key)

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export const OVERVIEW = {
  connection: "Connection",
  counts: "Events and updates",
  latest: "Latest Square event",
  noEvents: "None yet",
  connectedSince: "Connected",
  environment: "Environment",
  webhookOn: "Receiving Square webhooks",
  webhookOff: "Webhooks off: Medusa has no signature key, so Square events are not received",
  apiOn: "Square API reachable",
  apiOff: "Sending to Square paused: Medusa has no Square credentials yet",
  catalogStale: "Catalog changed in Square since the last import",
  waiting: "Events waiting",
  applied: "Events applied",
  held: "Events held for a decision",
  failedEvents: "Events failed",
  toSend: "Updates waiting to send",
  failedUpdates: "Updates failed",
  sent: "Updates sent",
  ordersAttention: "Orders that need a look",
  processNow: "Process events now",
  processing: "Processing…",
  allClear: "Nothing needs attention. Square events are being applied as they arrive.",
  notReceiving: "No failures, but Square events are not arriving: webhooks are off on this server.",
  notSending: "No failures, but stock updates to Square are paused until Medusa has Square credentials.",
  neither: "No failures, but sync is not running: webhooks are off and Medusa has no Square credentials yet.",
} as const

/** The one-line health summary at the top of the screen. */
export function healthLine(
  counts: { failedEvents: number; failedUpdates: number; conflicts: number; attention: number },
  capabilities: { webhook: boolean; square_api: boolean },
): string {
  const parts: string[] = []
  if (counts.failedEvents) parts.push(plural(counts.failedEvents, "event failed", "events failed"))
  if (counts.failedUpdates) parts.push(plural(counts.failedUpdates, "update to Square failed", "updates to Square failed"))
  if (counts.conflicts) parts.push(plural(counts.conflicts, "conflict needs a decision", "conflicts need a decision"))
  if (counts.attention) parts.push(plural(counts.attention, "order needs a look", "orders need a look"))
  if (!parts.length) {
    if (!capabilities.webhook && !capabilities.square_api) return OVERVIEW.neither
    if (!capabilities.webhook) return OVERVIEW.notReceiving
    if (!capabilities.square_api) return OVERVIEW.notSending
    return OVERVIEW.allClear
  }
  const last = parts.pop()
  return `${parts.length ? `${parts.join(", ")} and ${last}` : last}.`
}

export const EMPTY = {
  noMerchant: {
    title: "No Square merchant connected",
    body: "Connect a Square Sandbox merchant from the Square integration settings. Its events, stock and orders show up here once it is linked to Medusa.",
  },
  catalog: { title: "No variations linked yet", body: "Map a storefront sales channel to a Square location to import its products and variations." },
  inventory: { title: "No locations mapped", body: "Map a Square location to a Medusa stock location to choose which side owns its stock." },
  orders: { title: "No Square orders imported", body: "Orders taken on Square POS appear here after Square sends them or an import runs." },
  customers: { title: "No Square customers linked", body: "Customers appear here once customer import is on in Settings and Square sends them." },
  failedInbox: { title: "No failed events", body: "Every Square event Medusa received was applied, skipped as a repeat or held as a conflict." },
  failedOutbox: { title: "No failed updates", body: "Every update Medusa queued for Square was sent or is still waiting its turn." },
  conflicts: { title: "No open conflicts", body: "Nothing needs a decision. Conflicts appear when a Square change cannot be applied as sent." },
  reconciliation: { title: "No orders to reconcile", body: "Reconciliation compares each imported Square order with its payments and refunds. Nothing is imported yet." },
  attention: "Every imported order balances against its payments and refunds.",
  audit: { title: "No sync changes recorded", body: "Connections, mappings, replays and resolved conflicts are recorded here with who made them." },
} as const

export const CATALOG = {
  caption: "Square variations linked to Medusa variants",
  item: "Square item",
  variation: "Square variation",
  sku: "SKU",
  variant: "Medusa variant",
  source: "Linked by",
  updated: "Updated",
  noSku: "No SKU",
  stale: "The Square catalog changed since the last import. New or edited variations are not linked until the next catalog import.",
} as const

export const INVENTORY = {
  caption: "Square locations and the Medusa stock location each one feeds",
  square: "Square location",
  stock: "Medusa stock location",
  owner: "Stock owner",
  note: "Each location has one owner. Counts only move in the direction shown, so a sale is never deducted twice.",
} as const

export const ORDERS = {
  caption: "Orders imported from Square",
  order: "Square order",
  state: "State",
  total: "Total",
  tax: "Tax",
  discount: "Discount",
  medusa: "Medusa order",
  location: "Square location",
  updated: "Updated",
  notCreated: "Not created",
} as const

export const CUSTOMERS = {
  caption: "Square customers and the Medusa customers they link to",
  square: "Square customer",
  medusa: "Medusa customer",
  status: "In Square",
  updated: "Updated",
  unlinked: "Not linked",
  deleted: "Deleted in Square",
  active: "Active",
  privacy: "Medusa stores a hash of each email, never the address, so this list shows ids only.",
} as const

export const FAILED = {
  inboxHeading: "Events from Square that failed",
  inboxCaption: "Square events that failed to apply",
  outboxHeading: "Updates to Square that failed",
  outboxCaption: "Updates Medusa could not send to Square",
  event: "Event",
  received: "Occurred",
  reason: "Reason",
  attempts: "Tries",
  kind: "Update",
  error: "Last error",
  nextTry: "Next try",
  noNextTry: "Not scheduled",
  replay: "Replay",
  replaying: "Replaying…",
  retry: "Retry",
  retrying: "Retrying…",
  action: "Action",
  recentOnly: "Showing failed events among the 50 most recent. This server doesn't list older ones yet.",
  intro: "Replaying an event or retrying an update never applies a change twice. Medusa checks each one against what it already recorded.",
} as const

export const CONFLICTS = {
  caption: "Open conflicts",
  kind: "Problem",
  subject: "Affects",
  occurrences: "Seen",
  updated: "Last seen",
  resolve: "Mark resolved",
  resolving: "Resolving…",
  recentOnly: "Showing up to 50 open conflicts, most recently seen first.",
  times: (n: number) => plural(n, "time", "times"),
  intro: "Fix the cause in Square or Medusa first, then mark the conflict resolved. If Square sends the same problem again, it reopens.",
} as const

export const RECONCILIATION = {
  summary: "Summary",
  attentionHeading: "Orders that need a look",
  attentionCaption: "Imported orders whose payments and refunds do not balance",
  allHeading: "All imported orders",
  allCaption: "Every imported order with its payments and refunds",
  orphans: (n: number) => plural(n, "payment has no imported order yet", "payments have no imported order yet"),
  attention: (n: number) => plural(n, "order needs a look", "orders need a look"),
  order: "Square order",
  total: "Total",
  paid: "Paid",
  refunded: "Refunded",
  payments: "Payments",
  balance: "Balance",
  unknown: "Unknown",
  limit: "Shows the 500 most recent imported orders.",
} as const

export const AUDIT = {
  caption: "Sync changes, newest first",
  when: "When",
  actor: "Who",
  action: "What",
  subject: "Affects",
  system: "Sync job",
} as const

export const SETTINGS = {
  heading: "Sync settings for this merchant",
  intro: "Choose which side owns each kind of record. Changes apply to the next event Medusa processes.",
  catalog: "Products and prices",
  catalogOptions: [
    { value: "medusa", label: "Medusa owns them and pushes to Square" },
    { value: "square", label: "Import from Square and publish new products to mapped storefronts" },
    { value: "none", label: "Do not sync products" },
  ],
  customers: "Customers",
  customerOptions: [
    { value: "link_by_email", label: "Import and link to Medusa customers by email" },
    { value: "none", label: "Do not import customers" },
  ],
  orders: "Square POS orders",
  orderOptions: [
    { value: "import", label: "Import orders, payments and refunds as records" },
    { value: "none", label: "Do not import orders" },
  ],
  save: "Save settings",
  saved: "Sync settings saved.",
} as const

export const PAGER = {
  previous: "Previous page",
  next: "Next page",
  range: (from: number, to: number, count: number) => (count === 0 ? "No rows" : `${from}–${to} of ${count}`),
} as const

export const LOADING = "Loading…"
export const RETRY = "Try again"
export const OFFLINE_BANNER = "You're offline. What you see is from your last connection, and actions are off until you reconnect."

export const DONE = {
  processed: (r: { applied: number; held: number; failed: number; sent: number; paused: boolean }) =>
    [
      `Processed events: ${r.applied} applied, ${r.held} held, ${r.failed} failed.`,
      r.paused ? "Updates to Square stay queued until Medusa has Square credentials." : `${plural(r.sent, "update", "updates")} sent to Square.`,
    ].join(" "),
  replayed: "Event queued again. Process events now to run it straight away.",
  retried: "Update queued to send again.",
  resolved: "Conflict marked resolved. It reopens if Square sends the same problem again.",
} as const

export type FailureContext = "load" | "process" | "replay" | "retry" | "resolve" | "settings"

const ACTION_NAME: Record<Exclude<FailureContext, "load">, string> = {
  process: "Events weren't processed",
  replay: "Event wasn't replayed",
  retry: "Update wasn't retried",
  resolve: "Conflict wasn't resolved",
  settings: "Settings weren't saved",
}

/** Title and body for a failed load or action: what happened, why, what to do. */
export function failureCopy(failure: SyncFailure, context: FailureContext): { title: string; body: string } {
  const title = context === "load" ? "Square sync didn't load" : ACTION_NAME[context]
  const detail = failure.detail ? ` Medusa said: “${failure.detail}”` : ""
  switch (failure.kind) {
    case "offline":
      return { title: context === "load" ? "You're offline" : title, body: "Medusa can't be reached from this browser. Reconnect and try again. Nothing was changed." }
    case "signed_out":
      return { title: "Your session ended", body: "Sign in to Medusa again, then come back to this page." }
    case "forbidden":
      return {
        title: "You don't have access to Square sync",
        body: "Your staff account lacks the POS role that covers sync for this business. Ask an owner or admin to add it.",
      }
    case "missing":
      return context === "load"
        ? { title, body: `Medusa has no answer for this yet. It may be running an older build.${detail}` }
        : { title, body: "That record no longer exists, or it already moved on. Refresh to see the current list." }
    case "conflict":
      if (context === "replay") return { title, body: "That event is already waiting to run, or it was applied in the meantime. Refresh the list." }
      if (context === "retry") return { title, body: "That update is already queued or was sent in the meantime. Refresh the list." }
      return { title, body: `Something changed while you were looking. Refresh and try again.${detail}` }
    case "invalid":
      return { title, body: `Medusa refused the request.${detail || " Check the values and try again."}` }
    case "unavailable":
      return { title, body: `Square isn't reachable from Medusa right now. Medusa may not have Square credentials yet, or Square didn't answer. Try again later.${detail}` }
    default:
      return { title, body: `Medusa returned an error${failure.status ? ` (${failure.status})` : ""}. Try again; if it keeps happening, check the Medusa server logs.${detail}` }
  }
}

/** Shown in place of a table when its list route answers 404 on this server. */
export const UNSUPPORTED = {
  title: (what: string) => `${what} isn't available on this server`,
  body: (what: string) => `This Medusa server doesn't list ${what.toLowerCase()} yet, so there is nothing to show. The table appears here once the server is updated.`,
  developer: (route: string) => `For your developer: GET ${route} answered 404.`,
} as const

export const NOTICE = { dismiss: "Dismiss", dismissName: "Dismiss message" } as const
