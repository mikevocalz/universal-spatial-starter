import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { SearchTypes } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

import { searchMode, staffMeiliOptions, STAFF_CATALOG_INDEX } from "../../../../modules/search-meilisearch/engine"

const PROBE_CHANNEL = "atelier_health_check_no_sales_channel"
type Check = "disabled" | "invalid" | "responding" | "unavailable"

async function check(req: MedusaRequest, entity: string, storefront = false): Promise<Check> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const search = req.scope.resolve<SearchTypes.ISearchModuleService>(Modules.SEARCH)
    const probe = await Promise.race([
      search.search({
        entity,
        fields: ["id"],
        // Exercise the configured search key, versioned index and channel
        // filter without looking up a customer's query or any real location.
        filters: { sales_channel_ids: PROBE_CHANNEL, ...(storefront ? { status: "published" } : {}) },
        pagination: { skip: 0, take: 1 },
        search_options: { count: "none" },
      }),
      new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), 2_500) }),
    ])
    return probe && Array.isArray(probe.hits) && probe.hits.length === 0 ? "responding" : "unavailable"
  } catch {
    return "unavailable"
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

// Medusa's /admin authentication applies. This route returns fixed status
// values only. It cannot set a search query, read results or rebuild an index.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "private, no-store")
  let mode: ReturnType<typeof searchMode>
  try {
    mode = searchMode()
  } catch {
    res.json({ mode: "invalid", storefront: "invalid", pos: "invalid" })
    return
  }
  const pos = async (): Promise<Check> => {
    if (mode !== "meilisearch") return "disabled"
    try {
      return staffMeiliOptions() ? await check(req, STAFF_CATALOG_INDEX) : "disabled"
    } catch {
      return "invalid"
    }
  }
  const [storefront, staff] = await Promise.all([
    mode === "off" ? "disabled" : check(req, "starters_catalog", true),
    pos(),
  ])
  res.json({ mode, storefront, pos: staff })
}
