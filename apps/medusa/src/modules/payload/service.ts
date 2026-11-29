import { MedusaError } from "@medusajs/framework/utils"

import type {
  PayloadBulkResult,
  PayloadCollectionItem,
  PayloadId,
  PayloadItemResult,
  PayloadModuleOptions,
  PayloadQueryOptions,
  PayloadUpsertData,
} from "./types"

// The Payload module from Medusa's Payload guide
// (https://docs.medusajs.com/resources/integrations/guides/payload, steps 3c
// and 4b), changed where ATELIER differs (Prompt 3, section 1):
// - `serverUrl` already ends in Payload's API route (`/payload-api`), so no
//   `/api` is appended (docs/evidence/P3-0/AUDIT.md, section 3).
// - No `is_from_medusa` query flag. The API key belongs to a service account,
//   and Payload's access rules check that account (law 5).
// - `update` and `delete` act on one document by id, which Payload serves at
//   `PATCH /:collection/:id` and `DELETE /:collection/:id`
//   (payload/dist/collections/endpoints/index.js), so a bad `where` can never
//   touch more than one row.
// - Unconfigured is a state, not a boot failure: the M0 server and CI boot
//   without Payload, and the sync reports "not configured" instead.

const DEFAULT_TIMEOUT_MS = 15_000

/** Payload's REST error body (payload/dist/errors). */
type PayloadErrorBody = { errors?: { message?: string }[]; message?: string }

/** Thrown for a Payload response that is not 2xx; `status` is 0 when Payload could not be reached. */
export class PayloadRequestError extends MedusaError {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(MedusaError.Types.UNEXPECTED_STATE, message)
  }
}

/**
 * Encodes `{ where: { medusaId: { in: "a,b" } } }` as `where[medusaId][in]=a,b`
 * and `{ where: { or: [{ ... }] } }` as `where[or][0][...]`, the bracket form
 * Payload's REST parser (qs) reads. A list of plain values is joined with commas.
 */
export function toQueryString(params: Record<string, unknown>): string {
  const pairs: string[] = []
  const walk = (prefix: string, value: unknown) => {
    if (value === undefined) return
    if (Array.isArray(value) && value.some((item) => item !== null && typeof item === "object")) {
      // `or` and `and` lists: where[or][0][field][op]=value
      value.forEach((item, index) => walk(`${prefix}[${index}]`, item))
      return
    }
    if (value !== null && typeof value === "object" && !Array.isArray(value)) {
      for (const [key, inner] of Object.entries(value)) walk(prefix ? `${prefix}[${key}]` : key, inner)
      return
    }
    const text = Array.isArray(value) ? value.join(",") : String(value)
    pairs.push(`${encodeURIComponent(prefix).replace(/%5B/g, "[").replace(/%5D/g, "]")}=${encodeURIComponent(text)}`)
  }
  walk("", params)
  return pairs.length > 0 ? `?${pairs.join("&")}` : ""
}

export default class PayloadModuleService {
  private readonly baseUrl: string | undefined
  private readonly authorization: string | undefined
  private readonly timeoutMs: number
  private readonly logger: { warn: (message: string) => void } | undefined

  constructor(container: { logger?: { warn: (message: string) => void } }, options: PayloadModuleOptions = {}) {
    this.logger = container.logger
    const serverUrl = options.serverUrl?.trim()
    const apiKey = options.apiKey?.trim()
    if (serverUrl) {
      const url = new URL(serverUrl)
      if (url.protocol !== "https:" && url.protocol !== "http:") {
        throw new MedusaError(MedusaError.Types.INVALID_ARGUMENT, "PAYLOAD_SERVER_URL must be an http(s) URL.")
      }
    }
    this.baseUrl = serverUrl ? serverUrl.replace(/\/+$/, "") : undefined
    this.authorization = apiKey ? `${options.userCollection?.trim() || "service-accounts"} API-Key ${apiKey}` : undefined
    this.timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  }

  /** True when both the server URL and the API key are set. */
  isConfigured(): boolean {
    return this.baseUrl !== undefined && this.authorization !== undefined
  }

  private async makeRequest<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    if (!this.baseUrl || !this.authorization) {
      throw new PayloadRequestError(0, "The Payload module is not configured: set PAYLOAD_SERVER_URL and PAYLOAD_API_KEY.")
    }
    const method = init.method ?? "GET"
    let response: Response
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          Accept: "application/json",
          Authorization: this.authorization,
          ...(init.body === undefined ? {} : { "Content-Type": "application/json" }),
        },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: AbortSignal.timeout(this.timeoutMs),
        // A redirect is never followed: the next hop would get the request again.
        redirect: "error",
      })
    } catch (error) {
      // Only the cause's message: the request carried the API key.
      throw new PayloadRequestError(0, `Payload is unreachable (${method} ${path.split("?")[0]}): ${(error as Error).message}`)
    }
    if (!response.ok) {
      const body = (await response.json().catch(() => ({}))) as PayloadErrorBody
      const detail = body.errors?.map((e) => e.message).filter(Boolean).join("; ") || body.message || response.statusText
      throw new PayloadRequestError(response.status, `Payload answered ${response.status} to ${method} ${path.split("?")[0]}: ${detail}`)
    }
    return (await response.json()) as T
  }

  async create<T extends PayloadCollectionItem = PayloadCollectionItem>(
    collection: string,
    data: PayloadUpsertData,
    options: PayloadQueryOptions = {},
  ): Promise<PayloadItemResult<T>> {
    return this.makeRequest(`/${collection}${toQueryString({ depth: 0, ...options })}`, { method: "POST", body: data })
  }

  async update<T extends PayloadCollectionItem = PayloadCollectionItem>(
    collection: string,
    id: PayloadId,
    data: PayloadUpsertData,
    options: PayloadQueryOptions = {},
  ): Promise<PayloadItemResult<T>> {
    return this.makeRequest(`/${collection}/${encodeURIComponent(String(id))}${toQueryString({ depth: 0, ...options })}`, { method: "PATCH", body: data })
  }

  /** Deletes one document. A document that is already gone counts as deleted. */
  async delete(collection: string, id: PayloadId): Promise<void> {
    try {
      await this.makeRequest(`/${collection}/${encodeURIComponent(String(id))}`, { method: "DELETE" })
    } catch (error) {
      if (error instanceof PayloadRequestError && error.status === 404) return
      throw error
    }
  }

  async find<T extends PayloadCollectionItem = PayloadCollectionItem>(
    collection: string,
    options: PayloadQueryOptions = {},
  ): Promise<PayloadBulkResult<T>> {
    return this.makeRequest(`/${collection}${toQueryString({ depth: 0, ...options })}`)
  }

  /** Every document matching `where`, reading page by page. */
  async findAll<T extends PayloadCollectionItem = PayloadCollectionItem>(collection: string, options: PayloadQueryOptions = {}): Promise<T[]> {
    const docs: T[] = []
    for (let page = 1; ; page++) {
      const result = await this.find<T>(collection, { limit: 200, ...options, page })
      docs.push(...result.docs)
      if (!result.hasNextPage) return docs
    }
  }

  /**
   * The read-only `payload_product` link's loader (guide step 4b): Medusa calls
   * it with the product ids it is returning. Only published documents are
   * read, the same as an anonymous storefront visitor sees.
   */
  async list(filter: { product_id?: string | string[] }): Promise<(PayloadCollectionItem & { product_id: string })[]> {
    if (!this.isConfigured() || filter.product_id === undefined) return []
    const ids = (Array.isArray(filter.product_id) ? filter.product_id : [filter.product_id]).filter(Boolean)
    if (ids.length === 0) return []
    try {
      const docs = await this.findAll("products", {
        where: { and: [{ medusaId: { in: ids.join(",") } }, { _status: { equals: "published" } }] },
        depth: 2,
      })
      return docs.map((doc) => ({ ...doc, product_id: String(doc.medusaId) }))
    } catch (error) {
      // A shopper still gets the product from Medusa when Payload is down;
      // `payload_product` is then empty instead of the whole request failing.
      this.logger?.warn(`payload: product content unavailable: ${(error as Error).message}`)
      return []
    }
  }
}
