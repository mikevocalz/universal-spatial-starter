import { defineSearchIndex, graphConsume, graphSeed, search } from "@medusajs/framework/utils"

import { searchMode, staffMeiliOptions, STAFF_CATALOG_INDEX } from "../modules/search-meilisearch/engine"

const productFields = search.define({
  id: search.keyword().filterable().sortable(),
  title: search.text().searchable({ weight: 3 }).sortable(),
  description: search.text().searchable(),
  created: search.integer().sortable(),
  status: search.keyword().filterable().retrievable(false),
  sales_channel_ids: search.keyword().array().filterable().retrievable(false),
  category_ids: search.keyword().array().filterable().facetable(),
  collection_id: search.keyword().filterable().facetable(),
  tag_ids: search.keyword().array().filterable(),
})

type ProductRow = {
  id: string
  title: string
  description?: string | null
  created_at: string | Date
  status: string
  sales_channels?: { id: string }[]
  categories?: { id: string; is_active: boolean; is_internal: boolean }[]
  collection_id?: string | null
  tags?: { id: string }[]
}

const productSource = {
  fields: ["id", "title", "description", "created_at", "status", "sales_channels.id", "categories.id", "categories.is_active", "categories.is_internal", "collection_id", "tags.id"],
  transform: (rows: ProductRow[]) => rows.flatMap((row) => {
    const channels = [...new Set(row.sales_channels?.map((c) => c.id) ?? [])].sort()
    if (row.status !== "published" || !channels.length) return []
    const created = new Date(row.created_at).getTime()
    if (!Number.isSafeInteger(created)) throw new Error("Invalid catalog timestamp")
    return [{
      id: row.id,
      title: row.title,
      description: row.description ?? null,
      created,
      status: row.status,
      sales_channel_ids: channels,
      category_ids: [...new Set(row.categories?.filter((c) => c.is_active && !c.is_internal).map((c) => c.id) ?? [])].sort(),
      collection_id: row.collection_id ?? null,
      tag_ids: [...new Set(row.tags?.map((tag) => tag.id) ?? [])].sort(),
    }]
  }),
}

const taxonomyFields = search.define({
  id: search.keyword().filterable(),
  name: search.text().searchable().sortable(),
  handle: search.keyword().filterable(),
})

const categorySource = {
  fields: ["id", "name", "handle", "is_active", "is_internal"],
  transform: (rows: { id: string; name: string; handle: string; is_active: boolean; is_internal: boolean }[]) =>
    rows.filter((row) => row.is_active && !row.is_internal).map(({ id, name, handle }) => ({ id, name, handle })),
}
const collectionSource = {
  fields: ["id", "title", "handle"],
  transform: (rows: { id: string; title: string; handle: string }[]) =>
    rows.map(({ id, title, handle }) => ({ id, name: title, handle })),
}

// The loader imports this file for its side effect. Nothing is registered in
// off mode. Do not expose these through generic /store/search: storefront
// searches must perform a fresh graph visibility check even if an index lags.
const mode = searchMode()
if (mode !== "off") {
  const provider = mode === "postgres" ? "search-postgres" : "meilisearch"
  defineSearchIndex({
    name: "starters_catalog", entity: "product", provider, fields: productFields,
    events: ["product.created", "product.updated", "product.deleted"],
    consume: graphConsume<typeof productFields, ProductRow>({ ...productSource, is_delete: () => false }),
    seed: graphSeed<typeof productFields, ProductRow>(productSource),
  })
  defineSearchIndex({
    name: "starters_categories", entity: "product_category", provider, fields: taxonomyFields,
    events: ["product-category.created", "product-category.updated", "product-category.deleted"],
    consume: graphConsume<typeof taxonomyFields, Parameters<typeof categorySource.transform>[0][number]>({ ...categorySource, is_delete: () => false }),
    seed: graphSeed<typeof taxonomyFields, Parameters<typeof categorySource.transform>[0][number]>(categorySource),
  })
  defineSearchIndex({
    name: "starters_collections", entity: "product_collection", provider, fields: taxonomyFields,
    events: ["product-collection.created", "product-collection.updated", "product-collection.deleted"],
    consume: graphConsume<typeof taxonomyFields, Parameters<typeof collectionSource.transform>[0][number]>({ ...collectionSource, is_delete: () => false }),
    seed: graphSeed<typeof taxonomyFields, Parameters<typeof collectionSource.transform>[0][number]>(collectionSource),
  })
}

const staffVariantFields = search.define({
  id: search.keyword().filterable(),
  title: search.text().searchable(),
  product_title: search.text().searchable({ weight: 3 }),
  sku: search.text().searchable({ weight: 5 }).retrievable(false),
  barcode: search.text().searchable({ weight: 5 }).retrievable(false),
  sales_channel_ids: search.keyword().array().filterable().retrievable(false),
})

type StaffVariant = {
  id: string
  title?: string | null
  sku?: string | null
  barcode?: string | null
  product?: { title: string; sales_channels?: { id: string }[] } | null
}

const staffVariantSource = {
  fields: ["id", "title", "sku", "barcode", "product.title", "product.sales_channels.id"],
  transform: (rows: StaffVariant[]) => rows.map((row) => ({
    id: row.id,
    title: row.title ?? null,
    product_title: row.product?.title ?? null,
    sku: row.sku ?? null,
    barcode: row.barcode ?? null,
    sales_channel_ids: row.product?.sales_channels?.map(({ id }) => id) ?? [],
  })),
}

if (mode === "meilisearch" && staffMeiliOptions()) {
  defineSearchIndex({
    name: STAFF_CATALOG_INDEX,
    entity: "product_variant",
    provider: "meilisearch",
    fields: staffVariantFields,
    settings: { typo_tolerance: { disabled_on_attributes: ["sku", "barcode"] } },
    events: ["product-variant.created", "product-variant.updated", "product-variant.deleted", "product.updated"],
    consume: graphConsume<typeof staffVariantFields, StaffVariant>({
      ...staffVariantSource,
      is_delete: () => false,
      resolve_ids: async (event, { container }) => {
        const id = event.data?.id
        if (event.name !== "product.updated") return id
        const ids = (Array.isArray(id) ? id : [id]).filter((value): value is string => typeof value === "string" && value.length > 0)
        if (!ids.length) return []
        // The staff document embeds its parent title. Resolve only the affected
        // product's live variants; the standard consumer then reads each variant
        // again and applies the provider's normal update/delete lifecycle.
        const { data } = await container.query.graph({
          entity: "product",
          fields: ["id", "variants.id"],
          filters: { id: ids },
        })
        const products = data as { variants?: ({ id: string } | null)[] | null }[]
        return [...new Set(products.flatMap(({ variants }) => (variants ?? []).flatMap((variant) => variant ? [variant.id] : [])))]
      },
    }),
    seed: graphSeed<typeof staffVariantFields, StaffVariant>(staffVariantSource),
  })
}
