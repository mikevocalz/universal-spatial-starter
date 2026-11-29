import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { PAYLOAD_MODULE } from "./modules/payload"
import type PayloadModuleService from "./modules/payload/service"
import type { PayloadCollectionItem } from "./modules/payload/types"
import { type SyncProductsToPayloadInput, syncProductsToPayloadWorkflow } from "./workflows/sync-products-to-payload"

// Runs the sync for the subscribers and the "sync all" route. Each run holds
// a lock on the ids it touches (Locking Module, `execute`:
// @medusajs/types dist/locking/index.d.ts), so a product.created and the
// variant events Medusa emits with it cannot both create the same document.

/** Emitted by POST /admin/payload/sync. */
export const PAYLOAD_SYNC_ALL_EVENT = "payload.products.sync-all"

const LOCK_TIMEOUT_SECONDS = 120
const BATCH = 50

export type SyncFailure = { product_id: string; error: string }

export type SyncAllReport = {
  products: number
  created: number
  updated: number
  deleted: number
  /** Products that still failed after one retry each. Never dropped silently (law 4). */
  failed: SyncFailure[]
}

function payloadModule(container: MedusaContainer): PayloadModuleService | undefined {
  const service = container.resolve<PayloadModuleService>(PAYLOAD_MODULE, { allowUnregistered: true })
  return service?.isConfigured() ? service : undefined
}

/** True when PAYLOAD_SERVER_URL and PAYLOAD_API_KEY are both set. */
export function payloadConfigured(container: MedusaContainer): boolean {
  return payloadModule(container) !== undefined
}

/** Syncs these products and options under a lock. Returns null when the Payload module is not configured. */
export async function runPayloadSync(container: MedusaContainer, input: SyncProductsToPayloadInput) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (!payloadModule(container)) {
    logger.warn("payload-sync: PAYLOAD_SERVER_URL or PAYLOAD_API_KEY is not set; skipped.")
    return null
  }
  const keys = [...(input.product_ids ?? []).map((id) => `payload-sync:${id}`), ...(input.option_ids ?? []).map((id) => `payload-sync:${id}`)]
  if (keys.length === 0) return null
  const locking = container.resolve(Modules.LOCKING)
  return locking.execute(
    keys,
    async () => {
      const { result } = await syncProductsToPayloadWorkflow(container).run({ input })
      return result
    },
    { timeout: LOCK_TIMEOUT_SECONDS },
  )
}

/** Every Medusa product id, page by page. */
async function allProductIds(container: MedusaContainer): Promise<string[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ids: string[] = []
  for (let skip = 0; ; skip += 500) {
    const { data } = await query.graph({ entity: "product", fields: ["id"], pagination: { take: 500, skip, order: { id: "ASC" } } })
    ids.push(...data.map((p: { id: string }) => p.id))
    if (data.length < 500) return ids
  }
}

async function allOptionIds(container: MedusaContainer): Promise<Set<string>> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ids = new Set<string>()
  for (let skip = 0; ; skip += 500) {
    const { data } = await query.graph({ entity: "product_option", fields: ["id"], pagination: { take: 500, skip, order: { id: "ASC" } } })
    for (const option of data as { id: string }[]) ids.add(option.id)
    if (data.length < 500) return ids
  }
}

/**
 * The manual full sync. Reconciles every Medusa product in batches (products
 * without `metadata.payload_id` included, which is what Medusa's guide syncs),
 * retries each product of a failed batch on its own, then removes Payload
 * documents whose Medusa record is gone. A second run writes nothing.
 */
export async function syncAllProductsToPayload(container: MedusaContainer): Promise<SyncAllReport> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const payload = payloadModule(container)
  const report: SyncAllReport = { products: 0, created: 0, updated: 0, deleted: 0, failed: [] }
  if (!payload) {
    logger.warn("payload-sync: PAYLOAD_SERVER_URL or PAYLOAD_API_KEY is not set; nothing synced.")
    return report
  }
  const add = (result: Awaited<ReturnType<typeof runPayloadSync>>) => {
    if (!result) return
    report.created += result.created
    report.updated += result.updated
    report.deleted += result.deleted
  }

  const productIds = await allProductIds(container)
  report.products = productIds.length
  for (let at = 0; at < productIds.length; at += BATCH) {
    const batch = productIds.slice(at, at + BATCH)
    try {
      add(await runPayloadSync(container, { product_ids: batch }))
    } catch {
      for (const id of batch) {
        try {
          add(await runPayloadSync(container, { product_ids: [id] }))
        } catch (error) {
          report.failed.push({ product_id: id, error: (error as Error).message })
        }
      }
    }
  }

  // Orphans: Payload documents whose Medusa record no longer exists. Passing
  // their ids to the sync deletes them, because Medusa returns nothing.
  // Skipped after failures: Payload may be down, and the next run prunes.
  if (report.failed.length === 0) {
    const known = new Set(productIds)
    const options = await allOptionIds(container)
    const docs = await payload.findAll<PayloadCollectionItem>("products", { draft: true, where: { medusaId: { exists: true } } })
    const orphanProducts = docs.flatMap((d) => (d.medusaId && !known.has(d.medusaId) ? [d.medusaId] : []))
    const storedOptions = await payload.findAll<PayloadCollectionItem>("product-options")
    const orphanOptions = storedOptions.flatMap((o) => (o.medusaId && !options.has(o.medusaId) ? [o.medusaId] : []))
    // A value whose option survives is pruned by syncing that option.
    const storedValues = await payload.findAll<PayloadCollectionItem & { option?: unknown }>("option-values")
    const byPayloadId = new Map(storedOptions.map((o) => [String(o.id), o.medusaId]))
    const optionsOfValues = storedValues.flatMap((v) => {
      const medusaId = byPayloadId.get(String(v.option))
      return medusaId && options.has(medusaId) ? [medusaId] : []
    })
    const optionIds = [...new Set([...orphanOptions, ...optionsOfValues])]
    for (let at = 0; at < Math.max(orphanProducts.length, optionIds.length); at += BATCH) {
      add(await runPayloadSync(container, { product_ids: orphanProducts.slice(at, at + BATCH), option_ids: optionIds.slice(at, at + BATCH) }))
    }
  }

  if (report.failed.length > 0) {
    logger.error(`payload-sync: ${report.failed.length} product(s) did not sync: ${report.failed.map((f) => `${f.product_id} (${f.error})`).join("; ")}`)
  }
  logger.info(`payload-sync: ${report.products} products; ${report.created} created, ${report.updated} updated, ${report.deleted} deleted in Payload`)
  return report
}
