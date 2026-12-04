// Response shapes of this app's admin routes, kept beside the screens that
// read them. The server types live in src/payload-sync-status.ts and
// src/payload-content.ts; these mirror them for the browser bundle, which
// cannot import server code.

export type SyncFailure = { product_id: string; error: string }

export type SyncRun = {
  state: "running" | "succeeded" | "failed" | "not_configured" | "error"
  started_at: string
  finished_at: string | null
  report: { products: number; created: number; updated: number; deleted: number; failed: SyncFailure[] } | null
  error: string | null
}

export type SyncStatusResponse = { configured: boolean; last_run: SyncRun | null }

export type ContentStatus =
  | { state: "not_configured" }
  | { state: "not_synced" }
  | {
      state: "synced"
      document_id: string
      published: boolean
      copy_present: boolean
      gallery_count: number
      model: { state: "missing" | "in-review" | "approved"; id: string | null; title: string | null }
      links: { document: string; model: string }
    }

// GET /admin/payload/reconcile and /admin/payload/reconcile/:id (src/reconcile/store.ts).
export type ReconcileFinding =
  | { kind: "missing_in_payload"; medusa_id: string; handle: string }
  | { kind: "orphaned_in_payload"; payload_id: string; medusa_id: string | null; handle: string | null }
  | {
      kind: "variant_mismatch"
      medusa_id: string
      payload_id: string
      handle: string
      missing_variant_ids: string[]
      extra_variant_ids: (string | null)[]
      title_mismatches: { variant_id: string; medusa_title: string; payload_title: string | null }[]
    }

export type ReconcileReportSummary = {
  id: string
  state: "succeeded" | "drift" | "failed" | "not_configured"
  started_at: string
  finished_at: string
  medusa_products: number
  payload_documents: number
  missing_in_payload: number
  orphaned_in_payload: number
  variant_mismatches: number
  truncated: boolean
  error: string | null
}

export type ReconcileReport = ReconcileReportSummary & { findings: ReconcileFinding[] }

/** A row of GET /admin/pickups (src/pickup.ts describePickups). */
export type PickupRow = {
  id: string
  order_id: string
  location_id: string
  mode: "pickup" | "curbside"
  status: "preparing" | "ready" | "arrived" | "collected" | "canceled"
  vehicle: string | null
  needs_transfer: boolean
  ready_at: string | null
  arrived_at: string | null
  collected_at: string | null
  created_at: string
  location: { id: string; name: string } | null
  order: { id: string; display_id: number; email: string | null; status: string } | null
}

/** A gift card from GET /admin/gift-cards (src/store-credit.ts describeAccounts). */
export type GiftCardRow = {
  id: string
  code_last4: string | null
  currency_code: string
  note: string | null
  disabled_at: string | null
  created_at: string
  balance: number
}

/** GET and POST /admin/digital/variants/:id (src/digital.ts VariantDigital). */
export type VariantDigital = {
  variant_id: string
  kind: "download" | "gift_card" | null
  file_id: string | null
  file_url: string | null
  requires_shipping: boolean
}

/** One store credit account as GET /admin/customers/:id/store-credit describes it (src/store-credit.ts describeAccounts). */
export type CreditAccountRow = {
  id: string
  kind: "gift_card" | "store_credit"
  currency_code: string
  balance: number
  entries: { id: string; amount: number; kind: string; note: string | null; created_at: string }[]
}
