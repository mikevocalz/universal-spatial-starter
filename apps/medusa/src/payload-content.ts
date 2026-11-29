import type { MedusaContainer } from "@medusajs/framework/types"

import { PAYLOAD_MODULE } from "./modules/payload"
import type PayloadModuleService from "./modules/payload/service"
import type { PayloadCollectionItem, PayloadId } from "./modules/payload/types"

// What the Medusa Admin product widget shows (Prompt 3, M3): whether the
// product's Payload document has its copy, how many photographs it has, and
// where its 3D model stands, with links into the Payload admin. Read over
// REST as the sync's service account, the same way the sync reads.

export type ModelState = "missing" | "in-review" | "approved"

export type PayloadContentStatus =
  | { state: "not_configured" }
  /** Payload has no document for this product yet: the sync has not reached it. */
  | { state: "not_synced" }
  | {
      state: "synced"
      document_id: string
      /** True once the product has a published version customers can see. */
      published: boolean
      /** The design note, the one piece of copy every product page needs. */
      copy_present: boolean
      gallery_count: number
      model: { state: ModelState; id: string | null; title: string | null }
      links: { document: string; model: string }
    }

type ProductDoc = PayloadCollectionItem & {
  _status?: string
  designNote?: string | null
  gallery?: unknown[] | null
  spatialModel?: PayloadId | { id: PayloadId } | null
}
type ModelDoc = PayloadCollectionItem & { title?: string; status?: string }

/**
 * The Payload admin's base URL. PAYLOAD_ADMIN_URL when set; otherwise the
 * admin route on PAYLOAD_SERVER_URL's origin, where apps/admin-vite serves
 * both `/admin` and `/payload-api`.
 */
export function payloadAdminUrl(env: NodeJS.ProcessEnv = process.env): string | undefined {
  const explicit = env.PAYLOAD_ADMIN_URL?.trim()
  const base = explicit || (env.PAYLOAD_SERVER_URL?.trim() ? `${new URL(env.PAYLOAD_SERVER_URL.trim()).origin}/admin` : undefined)
  if (!base) return undefined
  const url = new URL(base)
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("PAYLOAD_ADMIN_URL must be an http(s) URL.")
  return url.toString().replace(/\/+$/, "")
}

const idOf = (ref: ProductDoc["spatialModel"]): PayloadId | null =>
  ref === null || ref === undefined ? null : typeof ref === "object" ? ref.id : ref

/** The content status of one Medusa product. Throws when Payload cannot be reached. */
export async function payloadContentStatus(container: MedusaContainer, productId: string): Promise<PayloadContentStatus> {
  const payload = container.resolve<PayloadModuleService>(PAYLOAD_MODULE, { allowUnregistered: true })
  const adminUrl = payloadAdminUrl()
  if (!payload?.isConfigured() || !adminUrl) return { state: "not_configured" }

  const where = { medusaId: { equals: productId } }
  // The newest edit, draft or not, is what the merchant is working on; the
  // read without `draft` is the version customers see.
  const [latest, live] = await Promise.all([
    payload.find<ProductDoc>("products", { where, draft: true, limit: 1, depth: 0 }),
    payload.find<ProductDoc>("products", { where, limit: 1, depth: 0 }),
  ])
  const doc = latest.docs[0]
  if (!doc) return { state: "not_synced" }

  const modelId = idOf(doc.spatialModel)
  let model: { state: ModelState; id: string | null; title: string | null } = { state: "missing", id: null, title: null }
  if (modelId !== null) {
    const found = await payload.find<ModelDoc>("spatial-models", { where: { id: { equals: modelId } }, limit: 1, depth: 0 })
    const row = found.docs[0]
    model = row
      ? { state: row.status === "approved" ? "approved" : "in-review", id: String(row.id), title: row.title ?? null }
      : { state: "missing", id: null, title: null }
  }

  const documentUrl = `${adminUrl}/collections/products/${encodeURIComponent(String(doc.id))}`
  return {
    state: "synced",
    document_id: String(doc.id),
    published: live.docs[0]?._status === "published",
    copy_present: typeof doc.designNote === "string" && doc.designNote.trim() !== "",
    gallery_count: Array.isArray(doc.gallery) ? doc.gallery.length : 0,
    model,
    links: {
      document: documentUrl,
      // No model yet: the product document is where one is picked or uploaded.
      model: model.id ? `${adminUrl}/collections/spatial-models/${encodeURIComponent(model.id)}` : documentUrl,
    },
  }
}
