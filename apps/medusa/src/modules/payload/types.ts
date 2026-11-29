// Types for the Payload module, after the module in Medusa's Payload guide
// (https://docs.medusajs.com/resources/integrations/guides/payload, step 3b).

export interface PayloadModuleOptions {
  /** Payload's REST base, including its API route: `https://cms.example.com/payload-api`. */
  serverUrl?: string
  /** The service account's API key. Never logged. */
  apiKey?: string
  /** The auth collection the key belongs to. ATELIER: `service-accounts`. */
  userCollection?: string
  /** Per-request timeout in milliseconds. */
  timeoutMs?: number
}

export type PayloadId = number | string

export interface PayloadCollectionItem {
  id: PayloadId
  createdAt?: string
  updatedAt?: string
  medusaId?: string | null
  [key: string]: unknown
}

export type PayloadUpsertData = Record<string, unknown>

/** Query parameters Payload's REST API reads (payload/dist/collections/endpoints). */
export interface PayloadQueryOptions {
  depth?: number
  limit?: number
  page?: number
  sort?: string
  draft?: boolean
  pagination?: boolean
  where?: Record<string, unknown>
}

export interface PayloadItemResult<T = PayloadCollectionItem> {
  doc: T
  message?: string
}

export interface PayloadBulkResult<T = PayloadCollectionItem> {
  docs: T[]
  totalDocs: number
  limit: number
  page?: number
  totalPages: number
  hasNextPage: boolean
  hasPrevPage: boolean
}
