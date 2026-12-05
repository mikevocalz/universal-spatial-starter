import type { PayloadCollectionItem, PayloadId } from "../modules/payload/types"

const kindKeys = ["category", "collection", "tag", "product"] as const
export type Kind = (typeof kindKeys)[number]
type Key = `${Kind}:${string}`
type RecordData = { rank: number; parentKey: Key | null; active: boolean; internal: boolean } |
  Record<string, never> |
  { categories: Key[]; collection: Key | null; tags: Key[]; mediaIds: string[] }
export type TaxonomyProjection = { externalKey: Key; kind: Kind; sourceId: string; label: string; handle: string | null; projection: RecordData }
type Ref = { id: string }
export type CatalogSnapshot = {
  categories: Array<Ref & { name: string; handle: string; parent_category_id: string | null; rank: number; is_active: boolean; is_internal: boolean }>
  collections: Array<Ref & { title: string; handle: string }>
  tags: Array<Ref & { value: string }>
  products: Array<Ref & {
    title: string
    handle: string
    status: string
    collection_id: string | null
    categories?: Ref[]
    tags?: Ref[]
    images?: Ref[]
  }>
}

const validId = /^[A-Za-z0-9_-]{1,120}$/
const knownKind = (value: unknown): value is Kind => typeof value === "string" && kindKeys.some((kind) => kind === value)
const key = (kind: Kind, id: string): Key => {
  if (!validId.test(id)) throw new Error("Invalid catalog taxonomy source ID")
  return `${kind}:${id}`
}

function record(kind: Kind, sourceId: string, label: string, handle: string | null, projection: RecordData): TaxonomyProjection {
  if (!label.trim() || label.length > 255 || (handle !== null && (!handle || handle.length > 255))) {
    throw new Error("Invalid catalog taxonomy label or handle")
  }
  return { externalKey: key(kind, sourceId), kind, sourceId, label, handle, projection }
}

function rejectDuplicates<T extends Ref>(items: T[]): Map<string, T> {
  const known = new Map(items.map((row) => [row.id, row]))
  if (known.size !== items.length) throw new Error("Duplicate catalog taxonomy source ID")
  return known
}

export function projectTaxonomy(snapshot: CatalogSnapshot): TaxonomyProjection[] {
  // Validate the complete snapshot before any writes. A transient missing
  // relation must wait for repair or the next run, not erase an old projection.
  const categories = rejectDuplicates(snapshot.categories)
  const collections = rejectDuplicates(snapshot.collections)
  const tags = rejectDuplicates(snapshot.tags)
  rejectDuplicates(snapshot.products)
  const out: TaxonomyProjection[] = []
  const done = new Set<string>()
  const visit = (category: CatalogSnapshot["categories"][number], stack: ReadonlySet<string> = new Set()) => {
    if (done.has(category.id)) return
    if (stack.has(category.id) || stack.size > 100) throw new Error("Invalid catalog category hierarchy")
    if (category.parent_category_id) {
      const parent = categories.get(category.parent_category_id)
      if (!parent) throw new Error("Missing catalog category parent")
      visit(parent, new Set([...stack, category.id]))
    }
    if (!Number.isSafeInteger(category.rank) || typeof category.is_active !== "boolean" || typeof category.is_internal !== "boolean") throw new Error("Invalid category ordering")
    out.push(record("category", category.id, category.name, category.handle, {
      rank: category.rank, parentKey: category.parent_category_id ? key("category", category.parent_category_id) : null,
      active: category.is_active, internal: category.is_internal,
    }))
    done.add(category.id)
  }
  snapshot.categories.forEach((category) => visit(category))
  snapshot.collections.forEach((collection) => out.push(record("collection", collection.id, collection.title, collection.handle, {})))
  snapshot.tags.forEach((tag) => out.push(record("tag", tag.id, tag.value, null, {})))
  const links = (kind: Kind, refs: Ref[], existing: ReadonlyMap<string, Ref>) =>
    [...new Set(refs.map(({ id }) => {
      if (!existing.has(id)) throw new Error("Missing catalog relation")
      return key(kind, id)
    }))].sort()
  for (const product of snapshot.products) {
    if (product.status !== "published") continue
    const collection = product.collection_id
    if (collection && !collections.has(collection)) throw new Error("Missing catalog product collection")
    const images = (product.images ?? []).map(({ id }) => {
      if (!validId.test(id)) throw new Error("Invalid Medusa media identifier")
      return id
    })
    out.push(record("product", product.id, product.title, product.handle, {
      categories: links("category", product.categories ?? [], categories),
      collection: collection ? key("collection", collection) : null,
      tags: links("tag", product.tags ?? [], tags),
      mediaIds: [...new Set(images)].sort(),
    }))
  }
  return out
}

export interface TaxonomyTarget {
  create(collection: string, row: TaxonomyProjection): Promise<unknown>
  update(collection: string, id: PayloadId, row: TaxonomyProjection): Promise<unknown>
  delete(collection: string, id: PayloadId): Promise<void>
}
export type TaxonomyReport = { created: number; updated: number; deleted: number; unchanged: number }
const COLLECTION = "catalog-taxonomy"
function stable(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? ""
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]"
  return "{" + Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([key, part]) => JSON.stringify(key) + ":" + stable(part)).join(",") + "}"
}

export async function reconcileTaxonomyProjection(
  target: TaxonomyTarget,
  snapshot: CatalogSnapshot,
  existing: PayloadCollectionItem[],
): Promise<TaxonomyReport> {
  const projected = projectTaxonomy(snapshot)
  const old = new Map<string, PayloadCollectionItem>()
  for (const row of existing) {
    if (!knownKind(row.kind) || typeof row.sourceId !== "string" || typeof row.externalKey !== "string" || row.externalKey !== key(row.kind, row.sourceId) || old.has(row.externalKey)) {
      throw new Error("Invalid existing catalog taxonomy projection")
    }
    old.set(row.externalKey, row)
  }
  const report = { created: 0, updated: 0, deleted: 0, unchanged: 0 }
  for (const row of projected) {
    const current = old.get(row.externalKey)
    if (!current) {
      await target.create(COLLECTION, row)
      report.created++
    } else if (current.label === row.label && (current.handle ?? null) === row.handle && stable(current.projection) === stable(row.projection)) {
      report.unchanged++
    } else {
      await target.update(COLLECTION, current.id, row)
      report.updated++
    }
    old.delete(row.externalKey)
  }
  // Only the service-owned projection collection can be pruned. Remove
  // dependent product rows first. Do not prune after an incomplete write.
  const stale = [...old.values()].sort((a, b) => Number(b.kind === "product") - Number(a.kind === "product"))
  for (const orphan of stale) {
    await target.delete(COLLECTION, orphan.id)
    report.deleted++
  }
  return report
}
