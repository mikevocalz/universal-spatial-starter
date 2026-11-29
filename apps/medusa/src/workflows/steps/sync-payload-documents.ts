import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { PAYLOAD_MODULE } from "../../modules/payload"
import type PayloadModuleService from "../../modules/payload/service"
import type { PayloadCollectionItem, PayloadId } from "../../modules/payload/types"

// Brings Payload's copy of some Medusa products and options in line with
// Medusa: one step, so the compensation journal below covers every write.
//
// Idempotent (Prompt 3, law 4): every document is found by its Medusa id
// first, and a write is sent only when a stored value differs from Medusa's.
// Running it twice, or after a crash halfway through, converges on the same
// documents with no duplicates: Payload's unique index on `medusaId` refuses
// a second copy, and the next run finds the first one.

export type MedusaOptionValue = { id: string; value: string }
export type MedusaOption = { id: string; title: string; values?: MedusaOptionValue[] | null }
export type MedusaVariant = { id: string; title: string | null; options?: { id: string }[] | null }
export type MedusaProduct = {
  id: string
  title: string
  handle: string
  metadata?: Record<string, unknown> | null
  options?: MedusaOption[] | null
  variants?: MedusaVariant[] | null
}

export type SyncPayloadDocumentsInput = {
  /** Products as Medusa holds them now. */
  products: MedusaProduct[]
  /** Product ids that were asked for but no longer exist in Medusa. */
  deleted_product_ids: string[]
  /** Options as Medusa holds them now (beyond the products' own). */
  options: MedusaOption[]
  /** Option ids that were asked for but no longer exist in Medusa. */
  deleted_option_ids: string[]
}

export type SyncPayloadDocumentsResult = {
  /** Medusa product id to Payload document id, for every product that synced. */
  payload_ids: Record<string, string>
  created: number
  updated: number
  deleted: number
}

type Doc = PayloadCollectionItem & { medusaId?: string | null }
type ProductDoc = Doc & {
  handle?: string
  _status?: string
  options?: PayloadId[] | null
  variants?: { title?: string | null; medusaId?: string | null; optionValues?: PayloadId[] | null }[] | null
}
type ValueDoc = Doc & { value?: string; option?: PayloadId }

type Journal = {
  created: { collection: string; id: PayloadId }[]
  updated: { collection: string; id: PayloadId; previous: Record<string, unknown> }[]
}

const idsOf = (rows: { id: PayloadId }[]) => rows.map((r) => r.id)

/** The fields of `current` that differ from `desired`, compared as JSON. */
function changes(current: Record<string, unknown>, desired: Record<string, unknown>): Record<string, unknown> {
  const diff: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(desired)) {
    if (JSON.stringify(current[key] ?? null) !== JSON.stringify(value ?? null)) diff[key] = value
  }
  return diff
}

// Query returns a product's variants and options in no fixed order, so both
// sides are sorted by id before they are compared or written. Without this a
// second sync rewrote about a third of the catalog.
const byId = <T extends PayloadId>(a: T, b: T) => String(a).localeCompare(String(b))
const refId = (ref: unknown): PayloadId => (typeof ref === "object" && ref !== null ? (ref as { id: PayloadId }).id : (ref as PayloadId))

/** A product's variants as Payload stores them: title, Medusa id and value ids, ordered by Medusa id. */
function variantRows(product: MedusaProduct, valueIds: Map<string, PayloadId>) {
  return (product.variants ?? [])
    .map((variant) => ({
      title: variant.title ?? variant.id,
      medusaId: variant.id,
      optionValues: (variant.options ?? []).flatMap((value) => valueIds.get(value.id) ?? []).sort(byId),
    }))
    .sort((a, b) => a.medusaId.localeCompare(b.medusaId))
}

/** Stored variant rows reduced to the fields the sync writes, so a row's own id never counts as a change. */
function storedVariants(doc: ProductDoc) {
  return (doc.variants ?? [])
    .map((row) => ({ title: row.title ?? null, medusaId: row.medusaId ?? null, optionValues: (row.optionValues ?? []).map(refId).sort(byId) }))
    .sort((a, b) => String(a.medusaId).localeCompare(String(b.medusaId)))
}

export const syncPayloadDocumentsStep = createStep(
  "sync-payload-documents",
  async (input: SyncPayloadDocumentsInput, { container }) => {
    const payload: PayloadModuleService = container.resolve(PAYLOAD_MODULE)
    const journal: Journal = { created: [], updated: [] }
    const result: SyncPayloadDocumentsResult = { payload_ids: {}, created: 0, updated: 0, deleted: 0 }
    // Payload splits `in` on commas, so a value with a comma would match more
    // than itself. Medusa ids and handles never contain one; refuse any that do.
    const inList = (ids: string[]) => {
      const bad = ids.find((id) => id.includes(","))
      if (bad !== undefined) throw new Error(`Refusing to sync "${bad}": ids and handles cannot contain a comma.`)
      return { in: ids.join(",") }
    }

    try {
      // Every option the products use, plus any asked for directly.
      const options = new Map<string, MedusaOption>()
      for (const option of [...input.options, ...input.products.flatMap((p) => p.options ?? [])]) options.set(option.id, option)
      const optionIds = [...options.keys()]

      // Payload's current copies.
      const productMedusaIds = [...input.products.map((p) => p.id), ...input.deleted_product_ids]
      const handles = input.products.map((p) => p.handle)
      const storedProducts = await findAny<ProductDoc>(payload, "products", [
        productMedusaIds.length > 0 && { medusaId: inList(productMedusaIds) },
        handles.length > 0 && { handle: inList(handles) },
      ])
      // Options the deleted products pointed at may be gone from Medusa too.
      const deletedProductDocs = storedProducts.filter((doc) => doc.medusaId && input.deleted_product_ids.includes(doc.medusaId))
      const staleOptionPayloadIds = new Set(deletedProductDocs.flatMap((doc) => (doc.options ?? []).map(String)))
      const allOptionIds = [...optionIds, ...input.deleted_option_ids]
      const storedOptions = await findAny<Doc>(payload, "product-options", [
        allOptionIds.length > 0 && { medusaId: inList(allOptionIds) },
        staleOptionPayloadIds.size > 0 && { id: inList([...staleOptionPayloadIds]) },
      ])
      const optionByMedusaId = new Map(storedOptions.filter((o) => o.medusaId).map((o) => [o.medusaId!, o]))
      const valueIdsWanted = [...options.values()].flatMap((o) => (o.values ?? []).map((v) => v.id))
      // By option (to find values Medusa dropped) and by Medusa id (a value
      // whose option document was lost in a crash is still found).
      const storedValues = await findAny<ValueDoc>(payload, "option-values", [
        storedOptions.length > 0 && { option: inList(idsOf(storedOptions).map(String)) },
        valueIdsWanted.length > 0 && { medusaId: inList(valueIdsWanted) },
      ])
      const valueByMedusaId = new Map(storedValues.filter((v) => v.medusaId).map((v) => [v.medusaId!, v]))

      const create = async <T extends Doc>(collection: string, data: Record<string, unknown>, draft = false): Promise<T> => {
        const { doc } = await payload.create<T>(collection, data, draft ? { draft: true } : {})
        journal.created.push({ collection, id: doc.id })
        result.created++
        return doc
      }
      const update = async <T extends Doc>(collection: string, current: T, diff: Record<string, unknown>): Promise<T> => {
        if (Object.keys(diff).length === 0) return current
        const previous = Object.fromEntries(Object.keys(diff).map((key) => [key, current[key] ?? null]))
        const doc = await write<T>(payload, collection, current.id, diff)
        journal.updated.push({ collection, id: current.id, previous })
        result.updated++
        return doc
      }

      // 1. Options and their values.
      const optionPayloadIds = new Map<string, PayloadId>()
      const valuePayloadIds = new Map<string, PayloadId>()
      for (const option of options.values()) {
        const stored = optionByMedusaId.get(option.id)
        const doc = stored ? await update("product-options", stored, changes(stored, { title: option.title })) : await create("product-options", { medusaId: option.id, title: option.title })
        optionPayloadIds.set(option.id, doc.id)
        for (const value of option.values ?? []) {
          const storedValue = valueByMedusaId.get(value.id)
          const desired = { value: value.value, option: doc.id }
          const valueDoc = storedValue
            ? await update("option-values", storedValue, changes(storedValue, desired))
            : await create("option-values", { medusaId: value.id, ...desired })
          valuePayloadIds.set(value.id, valueDoc.id)
        }
      }

      // 2. Products. A document the content seed wrote before the sync ran
      // (same handle, no Medusa id yet) is adopted, not duplicated.
      const productByMedusaId = new Map(storedProducts.filter((d) => d.medusaId).map((d) => [d.medusaId!, d]))
      for (const product of input.products) {
        const desired = {
          handle: product.handle,
          options: (product.options ?? []).flatMap((o) => optionPayloadIds.get(o.id) ?? []).sort(byId),
          variants: variantRows(product, valuePayloadIds),
        }
        let stored = productByMedusaId.get(product.id)
        if (!stored) {
          const sameHandle = storedProducts.find((d) => d.handle === product.handle)
          if (sameHandle?.medusaId) {
            throw new Error(`Payload product ${sameHandle.id} already uses the handle "${product.handle}" for Medusa product ${sameHandle.medusaId}.`)
          }
          stored = sameHandle
        }
        let doc: ProductDoc
        if (!stored) {
          // A draft: the copy, photographs and dimensions an editor adds are
          // required before it can be published.
          doc = await create<ProductDoc>("products", { medusaId: product.id, title: product.title, ...desired }, true)
        } else {
          const current = { ...stored, options: (stored.options ?? []).map(refId).sort(byId), variants: storedVariants(stored) }
          const diff = changes(current, { medusaId: product.id, ...desired })
          doc = await update<ProductDoc>("products", stored, diff)
        }
        result.payload_ids[product.id] = String(doc.id)
      }

      // 3. Deletes run last, so nothing after them in this step can fail and
      // leave a half-undone delete. Values go before their option: the
      // option relationship is required.
      // An option a deleted product used goes only if Medusa no longer has
      // it: options are shared, and another product may still use it.
      const candidates = storedOptions.flatMap((o) => (staleOptionPayloadIds.has(String(o.id)) && o.medusaId && !options.has(o.medusaId) ? [o.medusaId] : []))
      const stillInMedusa = new Set<string>()
      if (candidates.length > 0) {
        const query = container.resolve(ContainerRegistrationKeys.QUERY)
        const { data } = await query.graph({ entity: "product_option", fields: ["id"], filters: { id: candidates } })
        for (const option of data as { id: string }[]) stillInMedusa.add(option.id)
      }
      const deletedOptions = storedOptions.filter(
        (o) =>
          (o.medusaId && input.deleted_option_ids.includes(o.medusaId)) ||
          (o.medusaId !== undefined && o.medusaId !== null && candidates.includes(o.medusaId) && !stillInMedusa.has(o.medusaId)),
      )
      // Values Medusa no longer has under a synced option.
      const keptValueIds = new Set([...valuePayloadIds.values()].map(String))
      const syncedOptionIds = new Set([...optionPayloadIds.values()].map(String))
      const staleValues = storedValues.filter(
        (v) => (syncedOptionIds.has(String(v.option)) && !keptValueIds.has(String(v.id))) || deletedOptions.some((o) => String(o.id) === String(v.option)),
      )
      for (const doc of deletedProductDocs) {
        await payload.delete("products", doc.id)
        result.deleted++
      }
      for (const value of staleValues) {
        await payload.delete("option-values", value.id)
        result.deleted++
      }
      for (const option of deletedOptions) {
        await payload.delete("product-options", option.id)
        result.deleted++
      }
    } catch (error) {
      // Undo this run's writes before failing (law 4). If Payload is down
      // the undo fails too, and the next run converges instead.
      await undo(payload, journal).catch(() => undefined)
      throw error
    }

    return new StepResponse(result, journal)
  },
  async (journal, { container }) => {
    if (!journal) return
    await undo(container.resolve<PayloadModuleService>(PAYLOAD_MODULE), journal)
  },
)

/** Fields Payload computes or the sync must not copy between versions. */
const NOT_CONTENT = new Set(["id", "createdAt", "updatedAt", "createdBy", "updatedBy", "_status", "modelFit"])
const contentOf = (doc: Record<string, unknown>) => Object.fromEntries(Object.entries(doc).filter(([key]) => !NOT_CONTENT.has(key)))

/**
 * Writes the sync's fields to one document. Products have drafts, and a
 * plain write publishes the latest draft merged with the change
 * (packages/payload content.integration.test.ts, "publishes a pending draft
 * with any non-draft write"). So:
 * - never published: the change goes into the draft;
 * - published, no draft pending: the change is published;
 * - published with an editor's draft pending: the published copy gets the
 *   change on top of its own content, then the editor's draft is saved
 *   again with the change, so the storefront updates and the draft stays a
 *   draft.
 */
async function write<T extends Doc>(payload: PayloadModuleService, collection: string, id: PayloadId, fields: Record<string, unknown>): Promise<T> {
  if (collection !== "products") return (await payload.update<T>(collection, id, fields)).doc
  const latest = (await payload.find<T>(collection, { draft: true, where: { id: { equals: id } }, limit: 1 })).docs[0]
  if (!latest) throw new Error(`Payload product ${id} disappeared during the sync.`)
  // `_status` is sent explicitly: without it Payload takes the status of the
  // latest version, and a write over a pending draft unpublished the product.
  if (latest._status === "published") return (await payload.update<T>(collection, id, { ...fields, _status: "published" })).doc
  const published = (await payload.find<T>(collection, { where: { and: [{ id: { equals: id } }, { _status: { equals: "published" } }] }, limit: 1 })).docs[0]
  if (!published) return (await payload.update<T>(collection, id, fields, { draft: true })).doc
  await payload.update<T>(collection, id, { ...contentOf(published), ...fields, _status: "published" })
  return (await payload.update<T>(collection, id, { ...contentOf(latest), ...fields }, { draft: true })).doc
}

/** Documents matching any of `conditions`; none when every condition is empty. */
async function findAny<T extends Doc>(payload: PayloadModuleService, collection: string, conditions: (Record<string, unknown> | false)[]): Promise<T[]> {
  const or = conditions.filter((c): c is Record<string, unknown> => c !== false)
  if (or.length === 0) return []
  return payload.findAll<T>(collection, { draft: collection === "products", where: { or } })
}

/** Restores updated documents and removes created ones, newest first. */
async function undo(payload: PayloadModuleService, journal: Journal): Promise<void> {
  for (const entry of [...journal.updated].reverse()) {
    await write(payload, entry.collection, entry.id, entry.previous)
  }
  for (const entry of [...journal.created].reverse()) {
    await payload.delete(entry.collection, entry.id)
  }
  journal.updated.length = 0
  journal.created.length = 0
}
