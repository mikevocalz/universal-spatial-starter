import type { SearchTypes } from "@medusajs/framework/types"

export type MeiliOptions = {
  origin: string
  writeKey: string
  queryKey: string
  prefix: string
  timeoutMs?: number
  pollMs?: number
}

export const STAFF_CATALOG_INDEX = "starters_staff_variants"

export function staffMeiliOptions(env: NodeJS.ProcessEnv = process.env): MeiliOptions | undefined {
  if (!env.MEILISEARCH_STAFF_ORIGIN && !env.MEILISEARCH_STAFF_QUERY_KEY && !env.MEILISEARCH_STAFF_WRITE_KEY) return
  const options = meiliOptions({
    ...env,
    MEILISEARCH_ORIGIN: env.MEILISEARCH_STAFF_ORIGIN,
    MEILISEARCH_QUERY_KEY: env.MEILISEARCH_STAFF_QUERY_KEY,
    MEILISEARCH_WRITE_KEY: env.MEILISEARCH_STAFF_WRITE_KEY,
  })
  const publicOptions = meiliOptions(env)
  if (options.origin === publicOptions.origin ||
      [options.queryKey, options.writeKey].some((key) => key === publicOptions.queryKey || key === publicOptions.writeKey)) {
    throw new Error("Staff catalog search needs a separate Meilisearch deployment and credentials.")
  }
  return options
}

export function isStaffCatalogIndex(index: string, prefix: string) {
  const stem = `${prefix}_${STAFF_CATALOG_INDEX}_v`
  return index.startsWith(stem) && /^[1-9]\d*$/.test(index.slice(stem.length))
}

const fieldName = /^[a-zA-Z][a-zA-Z0-9_.]*$/
const indexName = /^[a-zA-Z0-9_-]{1,100}$/
const publicError = "Catalog search is unavailable"
const maxHits = 1_000

export function searchMode(env: NodeJS.ProcessEnv = process.env) {
  const mode = env.CATALOG_SEARCH_MODE || "off"
  if (mode !== "off" && mode !== "postgres" && mode !== "meilisearch") {
    throw new Error("Set CATALOG_SEARCH_MODE to off, postgres or meilisearch.")
  }
  return mode
}

export function meiliOptions(env: NodeJS.ProcessEnv = process.env): MeiliOptions {
  const origin = env.MEILISEARCH_ORIGIN
  const writeKey = env.MEILISEARCH_WRITE_KEY
  const queryKey = env.MEILISEARCH_QUERY_KEY
  const prefix = env.CATALOG_SEARCH_PREFIX
  if (!origin || !writeKey || !queryKey || writeKey === queryKey || !prefix || !/^[a-z][a-z0-9-]{2,35}$/.test(prefix)) {
    throw new Error("Meilisearch needs an origin, different write/query keys and a per-tenant/environment prefix (3–36 lowercase letters, digits or hyphens).")
  }
  const url = URL.parse(origin)
  if (!url) throw new Error("Invalid Meilisearch origin.")
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && loopback && env.NODE_ENV !== "production")) || url.pathname !== "/" || url.username || url.password || url.search || url.hash) {
    throw new Error("Use a bare HTTPS Meilisearch origin (plain HTTP allowed only on local loopback).")
  }
  return { origin: url.origin, writeKey, queryKey, prefix }
}

type Fields = Record<string, SearchTypes.SearchFieldDefinition>
function flatFields(fields: Fields, parent = ""): [string, SearchTypes.SearchFieldDefinition][] {
  return Object.entries(fields).flatMap(([key, value]) => {
    const path = parent ? `${parent}.${key}` : key
    if (!fieldName.test(path)) throw new Error("Unsupported search field")
    if (value.type === "vector" || value.type === "geo" || value.provider_options) throw new Error("Unsupported search schema")
    if (value.type === "object") {
      if (!value.fields || value.retrievable === false || value.searchable || value.filterable || value.sortable || value.facetable) {
        throw new Error("Unsupported search object definition")
      }
      return flatFields(value.fields, path)
    }
    const facets = value.facetable
    if (facets && (["date", "integer", "float"].includes(value.type)
        ? typeof facets !== "object" || !facets.types || facets.types.some((type) => type !== "value")
        : typeof facets === "object" && facets.types?.some((type) => type !== "value"))) {
      throw new Error("Only value facets are supported")
    }
    return [[path, value] as [string, SearchTypes.SearchFieldDefinition]]
  })
}

type Filter = SearchTypes.SearchFilters
function operand(value: unknown): string {
  if (value instanceof Date) return JSON.stringify(value.toISOString())
  if (typeof value === "number" && Number.isFinite(value)) return String(value)
  if (typeof value === "boolean") return String(value)
  if (typeof value === "string" && !Array.from(value).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) && value.length <= 200) return JSON.stringify(value)
  throw new Error("Unsupported search operand")
}

/** Model DSL only, never raw filter strings from callers. Empty boolean groups fail closed. */
export function compileFilter(filter: Filter, allowed?: ReadonlySet<string>, budget = { remaining: 150 }, depth = 0): string {
  if (!filter || typeof filter !== "object" || Array.isArray(filter) || depth > 8) throw new Error("Invalid search filter")
  const terms: string[] = []
  for (const [key, value] of Object.entries(filter)) {
    if (--budget.remaining < 0) throw new Error("Search filter is too large")
    if (key === "$and" || key === "$or") {
      if (!Array.isArray(value) || !value.length) throw new Error("Empty search group")
      const group = value.map((child) => compileFilter(child as Filter, allowed, budget, depth + 1))
      if (group.some((child) => !child)) throw new Error("Empty search group")
      terms.push(`(${group.join(key === "$and" ? " AND " : " OR ")})`)
      continue
    }
    if (key === "$not") {
      const group = compileFilter(value as Filter, allowed, budget, depth + 1)
      if (!group) throw new Error("Empty search group")
      terms.push(`NOT (${group})`)
      continue
    }
    if (!fieldName.test(key) || (allowed && !allowed.has(key))) throw new Error("Unsupported search filter field")
    const one = (symbol: string, item: unknown) => item === null
      ? (symbol === "=" ? `${key} IS NULL` : symbol === "!=" ? `${key} IS NOT NULL` : operand(item))
      : `${key} ${symbol} ${operand(item)}`
    const many = (symbol: string, items: unknown) => {
      if (!Array.isArray(items) || !items.length || items.length > 150) throw new Error("Invalid search filter values")
      budget.remaining -= items.length
      if (budget.remaining < 0) throw new Error("Search filter is too large")
      return `${key} ${symbol} [${items.map(operand).join(", ")}]`
    }
    if (Array.isArray(value)) terms.push(many("IN", value))
    else if (value === null || typeof value !== "object" || value instanceof Date) terms.push(one("=", value))
    else {
      const entries = Object.entries(value)
      if (!entries.length) throw new Error("Empty search operator")
      for (const [op, item] of entries) {
        if (--budget.remaining < 0) throw new Error("Search filter is too large")
        switch (op) {
          case "$eq": terms.push(one("=", item)); break
          case "$ne": terms.push(one("!=", item)); break
          case "$lt": case "$lte": case "$gt": case "$gte":
            // Meilisearch's order comparisons are numeric, not ISO-date/string ordering.
            if (typeof item !== "number") throw new Error("Expected a number for search ordering")
            terms.push(one({ $lt: "<", $lte: "<=", $gt: ">", $gte: ">=" }[op]!, item)); break
          case "$in": case "$overlaps": terms.push(many("IN", item)); break
          case "$nin": terms.push(many("NOT IN", item)); break
          case "$contains": {
            const list = Array.isArray(item) ? item : [item]
            if (!list.length || (budget.remaining -= list.length) < 0) throw new Error("Invalid search filter values")
            terms.push(...list.map((entry) => one("=", entry)))
            break
          }
          case "$exists":
            if (typeof item !== "boolean") throw new Error("Invalid existence filter")
            terms.push(`${key} ${item ? "EXISTS" : "NOT EXISTS"}`); break
          default: throw new Error("Unsupported search filter operation")
        }
      }
    }
  }
  return terms.join(" AND ")
}

type Task = SearchTypes.SearchTask
type Index = SearchTypes.ResolvedSearchIndexDefinition
type TaskResponse = { uid?: number; taskUid?: number; indexUid?: string; status: string; error?: { code?: string } }
type MeiliIndex = { uid: string; primaryKey: string; createdAt: string; updatedAt: string }
type MeiliSearch = {
  hits: Record<string, unknown>[]
  totalHits?: number
  estimatedTotalHits?: number
  processingTimeMs?: number
  facetDistribution?: Record<string, Record<string, number>>
}

function safeCode(code: unknown): string | undefined {
  return typeof code === "string" && /^[a-z0-9_]{1,80}$/.test(code) ? code : undefined
}

class SearchEngineError extends Error {
  constructor(readonly code?: string, readonly status?: number, readonly retry_after?: string) { super(publicError) }
}

export class MeiliEngine {
  readonly timeoutMs: number
  readonly pollMs: number
  constructor(readonly options: MeiliOptions, readonly transport: typeof fetch = fetch) {
    this.timeoutMs = options.timeoutMs ?? 20_000
    this.pollMs = options.pollMs ?? 100
  }

  private path(index: string) {
    if (!indexName.test(index) || !index.startsWith(`${this.options.prefix}_`)) throw new Error("Search index outside configured namespace")
    return `/indexes/${index}`
  }

  private async request<T>(path: string, method = "GET", body?: unknown, query = false): Promise<T> {
    let response: Response
    try {
      response = await this.transport(this.options.origin + path, {
        method,
        redirect: "error",
        headers: {
          Authorization: `Bearer ${query ? this.options.queryKey : this.options.writeKey}`,
          ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(Math.min(this.timeoutMs, 5_000)),
      })
    } catch { throw new SearchEngineError() }
    const result = await response.json().catch(() => undefined)
    if (!response.ok || result === undefined) throw new SearchEngineError(safeCode(result?.code), response.status, response.headers.get("retry-after") ?? undefined)
    return result as T
  }

  private async write(index: string, method: string, path: string, body?: unknown): Promise<Task> {
    this.path(index)
    const next = await this.request<TaskResponse>(path, method, body)
    if (!Number.isSafeInteger(next.taskUid) || next.indexUid !== index) throw new SearchEngineError()
    return { id: String(next.taskUid), index, status: "enqueued" }
  }

  async waitForTask(task: Task): Promise<Task> {
    if (!task.id || !task.index || !/^\d{1,16}$/.test(task.id)) throw new Error("Invalid search task")
    this.path(task.index)
    const until = Date.now() + this.timeoutMs
    do {
      const state: TaskResponse = await this.request<TaskResponse>(`/tasks/${task.id}`)
      if (state.indexUid !== task.index || String(state.uid) !== task.id) throw new SearchEngineError()
      if (state.status === "succeeded") return { ...task, status: "succeeded" }
      if (state.status === "failed" || state.status === "canceled") {
        return { ...task, status: "failed", error: { message: publicError, code: safeCode(state.error?.code) } }
      }
      if (state.status !== "enqueued" && state.status !== "processing") throw new SearchEngineError()
      await new Promise((resolve) => setTimeout(resolve, this.pollMs))
    } while (Date.now() < until)
    throw new SearchEngineError("task_timeout")
  }

  async upsertIndex({ index }: { index: Index }): Promise<Task> {
    const name = index.physical_name
    const path = this.path(name)
    const fields = flatFields(index.fields)
    const opts = index.settings
    if (!fieldName.test(index.primary_key) || opts.provider_options) throw new Error("Unsupported search schema")
    const weight = (field: SearchTypes.SearchFieldDefinition) => typeof field.searchable === "object" ? field.searchable.weight ?? 1 : 1
    const searchable = fields.filter(([, field]) => field.searchable).sort((a, b) => weight(b[1]) - weight(a[1])).map(([key]) => key)
    const filterable = fields.filter(([, field]) => field.filterable || field.facetable).map(([key]) => key)
    const typo = opts.typo_tolerance
    const existing = await this.request<MeiliIndex>(path).catch((error: unknown) => {
      if (error instanceof SearchEngineError && error.code === "index_not_found") return null
      throw error
    })
    if (existing && existing.primaryKey !== index.primary_key) throw new Error("Search index primary key mismatch")
    if (!existing) {
      const created = await this.waitForTask(await this.write(name, "POST", "/indexes", { uid: name, primaryKey: index.primary_key }))
      if (created.status !== "succeeded") {
        // A concurrent bootstrap can create it first. Reject any other failure.
        if (created.error?.code !== "index_already_exists" || (await this.request<MeiliIndex>(path)).primaryKey !== index.primary_key) {
          throw new SearchEngineError(created.error?.code)
        }
      }
    }
    return this.write(name, "PATCH", path + "/settings", {
      displayedAttributes: [...new Set([index.primary_key, ...fields.filter(([, field]) => field.retrievable !== false).map(([key]) => key)])],
      searchableAttributes: searchable,
      filterableAttributes: [...new Set([index.primary_key, ...filterable])],
      sortableAttributes: fields.filter(([, field]) => field.sortable).map(([key]) => key),
      distinctAttribute: opts.distinct_attribute ?? null,
      pagination: { maxTotalHits: maxHits },
      faceting: { maxValuesPerFacet: 100 },
      typoTolerance: {
        enabled: typo?.enabled ?? true,
        minWordSizeForTypos: { oneTypo: typo?.min_word_size_for_one_typo ?? 5, twoTypos: typo?.min_word_size_for_two_typos ?? 9 },
        disableOnAttributes: typo?.disabled_on_attributes ?? [],
      },
    })
  }

  async listIndexes(): Promise<SearchTypes.SearchIndexInfo[]> {
    const result: SearchTypes.SearchIndexInfo[] = []
    for (let offset = 0; ; offset += 50) {
      const page = await this.request<{ results: MeiliIndex[] }>(`/indexes?limit=50&offset=${offset}`)
      const own = page.results.filter((i) => i.uid.startsWith(`${this.options.prefix}_`))
      for (const i of own) {
        const stats = await this.request<{ numberOfDocuments: number }>(this.path(i.uid) + "/stats").catch((error: unknown) => {
          if (error instanceof SearchEngineError && error.code === "index_not_found") return null
          throw error
        })
        if (stats) result.push({ name: i.uid, provider: "meilisearch", document_count: stats.numberOfDocuments, created_at: new Date(i.createdAt), updated_at: new Date(i.updatedAt) })
      }
      if (page.results.length < 50) return result
    }
  }

  async deleteIndex({ index }: { index: string }): Promise<Task> {
    const path = this.path(index)
    try { return await this.write(index, "DELETE", path) } catch (error) {
      if (error instanceof SearchEngineError && error.code === "index_not_found") return { index, status: "succeeded" }
      throw error
    }
  }

  upsertDocuments({ index, definition, documents }: { index: string; definition: Index; documents: SearchTypes.SearchDocument[] }): Promise<Task> {
    // Project the declared structure, even if an event supplies extra fields.
    const project = (doc: Record<string, unknown>, fields: Fields): Record<string, unknown> => {
      const result: Record<string, unknown> = {}
      for (const [key, field] of Object.entries(fields)) {
        if (!Object.hasOwn(doc, key)) continue
        const value = doc[key]
        const scalar = (part: unknown): unknown => {
          if (part === null || part === undefined) return part
          if (field.type === "object" && field.fields && typeof part === "object" && !Array.isArray(part)) return project(part as Record<string, unknown>, field.fields)
          if (field.type === "boolean" && typeof part === "boolean") return part
          if (["integer", "float"].includes(field.type) && typeof part === "number" && Number.isFinite(part)) return part
          if (["keyword", "text", "date"].includes(field.type) && typeof part === "string") return part
          if (field.type === "date" && part instanceof Date) return part.toISOString()
          throw new Error("Invalid search field data")
        }
        result[key] = value === null ? null : field.array && Array.isArray(value) ? value.map(scalar) : scalar(value)
      }
      return result
    }
    const safe = documents.map((d) => project(d, definition.fields))
    if (safe.some((doc) => typeof doc[definition.primary_key] !== "string")) throw new Error("Missing search document ID")
    return this.write(index, "POST", this.path(index) + "/documents", safe)
  }

  deleteDocuments({ index, filters }: SearchTypes.SearchDeleteDocumentsInput): Promise<Task> {
    const filter = compileFilter(filters)
    if (!filter) throw new Error("Refusing an unfiltered search delete")
    return this.write(index, "POST", this.path(index) + "/documents/delete", { filter })
  }

  clearIndex({ index }: { index: string }): Promise<Task> {
    return this.write(index, "DELETE", this.path(index) + "/documents")
  }

  async search(input: SearchTypes.ProviderSearchQuery): Promise<SearchTypes.SearchResult> {
    const { index, q, search_options: opts, pagination } = input
    const skip = pagination?.skip ?? 0
    const take = pagination?.take ?? 20
    if (pagination?.cursor || !Number.isSafeInteger(skip) || !Number.isSafeInteger(take) || skip < 0 || take < 1 || take > 100 || skip + take > maxHits) throw new Error("Invalid search pagination")
    if ((q?.length ?? 0) > 160 || opts?.match_strategy === "any" || opts?.highlight || opts?.vector || opts?.provider_options || opts?.distinct || opts?.typo_tolerance === false || opts?.locales?.length) throw new Error("Unsupported search request")
    const fields = new Map(flatFields(index.fields))
    const filter = compileFilter(input.filters ?? {}, new Set([...fields].filter(([, f]) => f.filterable || f.facetable).map(([k]) => k)))
    const sort: string[] = []
    for (const [field, order] of Object.entries(pagination?.order ?? {})) {
      if (!fields.get(field)?.sortable || (order !== "ASC" && order !== "DESC")) throw new Error("Unsupported search sorting")
      sort.push(`${field}:${order.toLowerCase()}`)
    }
    const facets = (opts?.facets ?? []).map((request) => {
      const facet = typeof request === "string" ? { field: request, type: "value" as const } : request
      if ((facet.type && facet.type !== "value") || !fields.get(facet.field)?.facetable || facet.query || (facet.limit !== undefined && (!Number.isSafeInteger(facet.limit) || facet.limit < 1 || facet.limit > 100))) throw new Error("Unsupported search facet")
      return facet
    })
    if (opts?.attributes_to_search_on?.some((name) => !fields.get(name)?.searchable)) throw new Error("Unsupported search attribute")
    const exact = opts?.count === "exact"
    if (exact && skip % take !== 0) throw new Error("Exact count requires page-aligned offset")
    const attributes = input.attributes_to_retrieve.filter((key) => fields.has(key) && fields.get(key)?.retrievable !== false)
    const result = await this.request<MeiliSearch>(this.path(index.physical_name) + "/search", "POST", {
      q: q ?? "",
      ...(exact ? { page: skip / take + 1, hitsPerPage: take } : { offset: skip, limit: take }),
      attributesToRetrieve: [...new Set([index.primary_key, ...attributes])],
      matchingStrategy: opts?.match_strategy ?? "all",
      ...(filter ? { filter } : {}),
      ...(sort.length ? { sort } : {}),
      ...(facets.length ? { facets: facets.map((facet) => facet.field) } : {}),
      ...(opts?.attributes_to_search_on ? { attributesToSearchOn: opts.attributes_to_search_on } : {}),
      ...(opts?.include_score ? { showRankingScore: true } : {}),
      ...(opts?.min_score !== undefined ? { rankingScoreThreshold: opts.min_score } : {}),
    }, true)
    const hits = result.hits.map((hit) => {
      const id = hit[index.primary_key]
      if (typeof id !== "string") throw new SearchEngineError()
      const { _rankingScore, ...rest } = hit
      if (!attributes.includes(index.primary_key)) delete rest[index.primary_key]
      return { id, document: rest, ...(opts?.include_score && typeof _rankingScore === "number" ? { score: _rankingScore } : {}) }
    })
    const facetEntries = facets.map((facet): [string, SearchTypes.SearchFacetResult] => {
      const values = Object.entries(result.facetDistribution?.[facet.field] ?? {}).map(([value, count]) => ({ value, count }))
      values.sort((a, b) => facet.sort === "alpha" ? a.value.localeCompare(b.value) : b.count - a.count || a.value.localeCompare(b.value))
      return [facet.field, { type: "value", values: values.slice(0, facet.limit ?? values.length) }]
    })
    return {
      hits,
      ...(facets.length ? { facets: Object.fromEntries(facetEntries) } : {}),
      metadata: { skip, take, count: opts?.count === "none" ? null : result.totalHits ?? result.estimatedTotalHits ?? null, query: q, processing_time_ms: result.processingTimeMs },
    }
  }
}
