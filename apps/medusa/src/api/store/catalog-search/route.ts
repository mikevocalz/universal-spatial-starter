import type { MedusaStoreRequest, MedusaResponse } from "@medusajs/framework/http"
import type { SearchTypes } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import { searchMode } from "../../../modules/search-meilisearch/engine"
import { CATALOG_MAX, CATALOG_PAGE, catalogSearchLimiter, parseCatalogSearchInput, publicCandidateIds } from "./input"

const rateLimit = catalogSearchLimiter()
const ordering: Partial<Record<NonNullable<ReturnType<typeof parseCatalogSearchInput>>["sort"], Record<string, SearchTypes.SearchOrderBy>>> = {
  newest: { created: "DESC", id: "ASC" },
  "name-asc": { title: "ASC", id: "ASC" },
  "name-desc": { title: "DESC", id: "ASC" },
}

// Discover the optional feature before querying. This keeps an older
// deployment's built-in Store Products filter usable, without retrying
// after an available provider fails a search.
export async function GET(_req: MedusaStoreRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store")
  res.json({ mode: searchMode() })
}

export async function POST(req: MedusaStoreRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store")
  const mode = searchMode()
  if (mode === "off") {
    res.status(404).json({ code: "catalog_search_disabled", message: "Catalog search is not enabled" })
    return
  }
  const parsed = parseCatalogSearchInput(req.body)
  const channels = [...new Set(req.publishable_key_context?.sales_channel_ids ?? [])]
  if (!parsed || channels.length === 0 || channels.length > 100) {
    res.status(400).json({ message: "Invalid catalog search" })
    return
  }
  const retry = rateLimit(req.ip ?? req.socket.remoteAddress ?? "unknown")
  if (retry) {
    res.setHeader("Retry-After", String(retry))
    res.status(429).json({ message: "Too many catalog searches" })
    return
  }

  const { q, offset, sort, categoryId } = parsed
  try {
    const index = req.scope.resolve<SearchTypes.ISearchModuleService>(Modules.SEARCH)
    const graph = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const result = await index.search({
      entity: "starters_catalog",
      fields: ["id"],
      filters: { q, status: "published", sales_channel_ids: channels, ...(categoryId ? { category_ids: categoryId } : {}) },
      pagination: { skip: offset, take: CATALOG_PAGE, order: ordering[sort] },
      search_options: { count: "none" },
    })
    const candidates = result.hits.map((hit) => hit.id)
    const { data } = candidates.length ? await graph.graph({
      entity: "product",
      fields: ["id", "status", "sales_channels.id", "categories.id", "categories.is_active", "categories.is_internal"],
      filters: { id: candidates },
    }) : { data: [] }
    const ids = publicCandidateIds(candidates, data as Parameters<typeof publicCandidateIds>[1], new Set(channels), categoryId)
    // Region/currency prices and availability are never taken from an index.
    // The shared client hydrates these IDs through Medusa's Store Products API.
    const next = offset + CATALOG_PAGE
    res.json({ ids, nextOffset: candidates.length === CATALOG_PAGE && next < CATALOG_MAX ? next : null, mode })
  } catch {
    // Search engines may include request text, credentials and topology in
    // errors. The public API reports only a generic retryable error.
    res.status(503).json({ message: "Catalog search is temporarily unavailable" })
  }
}
