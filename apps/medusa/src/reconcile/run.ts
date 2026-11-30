import { randomUUID } from "node:crypto"

import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { PAYLOAD_MODULE } from "../modules/payload"
import type PayloadModuleService from "../modules/payload/service"
import type { PayloadCollectionItem } from "../modules/payload/types"
import { diffCatalog, type MedusaCatalogProduct, type PayloadCatalogDoc } from "./diff"
import { type ReconcileState, saveReport } from "./store"

// The nightly reconcile (Prompt 3, M7). Reads every Medusa product and every
// Payload product document, compares them (diff.ts) and stores the report.
// It only reads Medusa and Payload: it creates, changes and deletes nothing in
// either. Fixing drift is the full sync's job (Settings > Payload > Sync now).

const PAGE = 200
/** One run at a time across every Medusa process (Locking Module `acquire`, @medusajs/locking dist/services/locking-module.d.ts). */
const LOCK_KEY = "payload-reconcile"
const LOCK_TIMEOUT_SECONDS = 1800

type ProductDoc = PayloadCollectionItem & {
  handle?: string | null
  variants?: { medusaId?: string | null; title?: string | null }[] | null
}

async function medusaCatalog(container: MedusaContainer): Promise<MedusaCatalogProduct[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const products: MedusaCatalogProduct[] = []
  for (let skip = 0; ; skip += PAGE) {
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "variants.id", "variants.title"],
      pagination: { take: PAGE, skip, order: { id: "ASC" } },
    })
    for (const p of data as { id: string; handle: string; variants?: { id: string; title: string | null }[] | null }[]) {
      products.push({ id: p.id, handle: p.handle, variants: (p.variants ?? []).map((v) => ({ id: v.id, title: v.title ?? null })) })
    }
    if (data.length < PAGE) return products
  }
}

async function payloadCatalog(payload: PayloadModuleService): Promise<PayloadCatalogDoc[]> {
  // `draft: true` reads the latest version, so an unpublished document the
  // sync created still counts as present.
  const docs = await payload.findAll<ProductDoc>("products", { draft: true, depth: 0 })
  return docs.map((doc) => ({
    id: String(doc.id),
    handle: doc.handle ?? null,
    medusaId: doc.medusaId ?? null,
    variants: (doc.variants ?? []).map((row) => ({ medusaId: row.medusaId ?? null, title: row.title ?? null })),
  }))
}

/**
 * The stored error is shown to admins. PayloadRequestError messages carry no
 * credentials (modules/payload/service.ts), but a database or fetch error
 * could carry a URL with a password or an Authorization value.
 */
export function redact(message: string): string {
  return message.replace(/(Bearer|API-Key)\s+\S+/gi, "$1 [redacted]").replace(/\/\/[^/@\s]+@/g, "//[redacted]@")
}

export type ReconcileOutcome = { id: string; state: ReconcileState } | { id: null; state: "skipped" }

/**
 * Runs one reconcile and stores its report. A run that cannot reach Payload
 * is stored as `failed` with the reason, so a quiet night never looks like a
 * clean one. Returns `skipped` when another process holds the lock.
 */
export async function runReconcile(container: MedusaContainer, now: () => Date = () => new Date()): Promise<ReconcileOutcome> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const locking = container.resolve(Modules.LOCKING)
  // A per-run owner, so a second run is refused instead of sharing the lock.
  const ownerId = `payload-reconcile-${randomUUID()}`
  try {
    await locking.acquire(LOCK_KEY, { ownerId, expire: LOCK_TIMEOUT_SECONDS })
  } catch {
    logger.info("payload-reconcile: another run holds the lock; skipped.")
    return { id: null, state: "skipped" }
  }
  try {
    return await reconcileOnce(container, now)
  } finally {
    await locking.release(LOCK_KEY, { ownerId }).catch(() => undefined)
  }
}

async function reconcileOnce(container: MedusaContainer, now: () => Date): Promise<{ id: string; state: ReconcileState }> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const started_at = now().toISOString()
  const empty = { medusa_products: 0, payload_documents: 0, missing_in_payload: 0, orphaned_in_payload: 0, variant_mismatches: 0 }
  const payload = container.resolve<PayloadModuleService>(PAYLOAD_MODULE, { allowUnregistered: true })

  if (!payload?.isConfigured()) {
    logger.warn("payload-reconcile: PAYLOAD_SERVER_URL or PAYLOAD_API_KEY is not set; nothing compared.")
    const id = await saveReport(container, { state: "not_configured", started_at, finished_at: now().toISOString(), ...empty, findings: [], error: null })
    return { id, state: "not_configured" }
  }

  try {
    const [medusa, docs] = await Promise.all([medusaCatalog(container), payloadCatalog(payload)])
    const { counts, findings } = diffCatalog(medusa, docs)
    const state: ReconcileState = findings.length > 0 ? "drift" : "succeeded"
    const id = await saveReport(container, { state, started_at, finished_at: now().toISOString(), ...counts, findings, error: null })
    const line = `payload-reconcile: ${counts.medusa_products} Medusa products, ${counts.payload_documents} Payload documents; ${counts.missing_in_payload} missing in Payload, ${counts.orphaned_in_payload} orphaned in Payload, ${counts.variant_mismatches} variant mismatches (report ${id}).`
    if (state === "drift") logger.warn(line)
    else logger.info(line)
    return { id, state }
  } catch (error) {
    const message = redact((error as Error).message ?? String(error)).slice(0, 2000)
    logger.error(`payload-reconcile: the run stopped: ${message}`)
    try {
      const id = await saveReport(container, { state: "failed", started_at, finished_at: now().toISOString(), ...empty, findings: [], error: message })
      return { id, state: "failed" }
    } catch (saveError) {
      // Usually the table is missing: `pnpm --filter medusa db:migrate` has not run.
      logger.error(`payload-reconcile: could not store the failed report: ${redact((saveError as Error).message)}`)
      throw saveError
    }
  }
}
