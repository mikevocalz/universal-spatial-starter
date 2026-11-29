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
