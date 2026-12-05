export const CATALOG_PAGE = 12
export const CATALOG_MAX = 960
const id = /^[a-zA-Z0-9_-]{1,120}$/
export type CatalogSearchInput = {
  q: string
  offset: number
  sort: "relevance" | "newest" | "name-asc" | "name-desc"
  categoryId?: string
}
const keys = new Set(["q", "offset", "sort", "categoryId"])
export function parseCatalogSearchInput(value: unknown): CatalogSearchInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  const input = value as Record<string, unknown>
  if (Object.keys(input).some((key) => !keys.has(key))) return null
  const { q, offset = 0, sort = "relevance", categoryId } = input
  if (typeof q !== "string" || q.length > 120 || Array.from(q).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) || q.trim().length < 2
      || typeof offset !== "number" || !Number.isSafeInteger(offset) || offset < 0 || offset % CATALOG_PAGE !== 0 || offset >= CATALOG_MAX
      || (sort !== "relevance" && sort !== "newest" && sort !== "name-asc" && sort !== "name-desc")
      || (categoryId !== undefined && (typeof categoryId !== "string" || !id.test(categoryId)))) return null
  return { q: q.trim(), offset, sort, categoryId }
}

// Bounded per-worker burst protection. Configure a shared edge limiter in a
// horizontally scaled deployment; never trust client-supplied forwarded IPs.
export function catalogSearchLimiter(clock = Date.now, capacity = 4096) {
  const clients = new Map<string, { reset: number; hits: number }>()
  return (key: string) => {
    const now = clock()
    let window = clients.get(key)
    if (!window || window.reset <= now) {
      if (clients.size >= capacity) {
        for (const [known, entry] of clients) if (entry.reset <= now) clients.delete(known)
        if (clients.size >= capacity) return 60
      }
      window = { reset: now + 60_000, hits: 0 }
      clients.set(key, window)
    }
    return ++window.hits <= 60 ? 0 : Math.ceil((window.reset - now) / 1_000)
  }
}

type LiveProduct = {
  id: string
  status: string
  sales_channels?: { id: string }[]
  categories?: { id: string; is_active: boolean; is_internal: boolean }[]
}
export function publicCandidateIds(ordered: readonly string[], products: LiveProduct[], allowed: ReadonlySet<string>, categoryId?: string) {
  const allowedIds = new Set(products.filter((p) =>
    p.status === "published" &&
    p.sales_channels?.some((c) => allowed.has(c.id)) &&
    (!categoryId || p.categories?.some((c) => c.id === categoryId && c.is_active && !c.is_internal)),
  ).map((p) => p.id))
  return [...new Set(ordered)].filter((id) => allowedIds.has(id))
}
