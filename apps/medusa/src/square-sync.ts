import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import type { SquareCapability, SquareCapabilityName } from "@acme/commerce/square-pos" with { "resolution-mode": "import" }

import { createSquareApi, SquareAccessError, type FetchLike, type SquareApi } from "./modules/square-sync/api"
import { squareEnvironment } from "./modules/square-sync/environment"
import { hideMissingSquareItems, squareItemKey, syncSquareItem } from "./modules/square-sync/inbound-products"
import type { MedusaPorts } from "./modules/square-sync/engine"
import { knexDb, type SyncDb } from "./modules/square-sync/sql"

// Medusa-side wiring for the Square sync engine and the point of sale
// (src/modules/square-sync).

type Resolver = Pick<MedusaContainer, "resolve" | "hasRegistration">

/** The engine's SQL on Medusa's own knex connection, so it shares Medusa's database and pool. */
export function squareSyncDb(container: Resolver): SyncDb {
  return knexDb(container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as never)
}

/** Registration key for a Square API client that tests (or a host) register instead of the token route. */
export const SQUARE_SYNC_API = "squareSyncApi"

// ------------------------------------------------------------------ tokens

/**
 * Where Medusa gets a merchant's OAuth token: Payload's Square host, which
 * owns the encrypted tokens (packages/payload/src/auth/square, square-host).
 * POST <SQUARE_ACCESS_TOKEN_URL> with SQUARE_SERVICE_SECRET answers the token
 * for one organization, its expected merchant and the scopes the call needs,
 * or 403. Medusa keeps a token in memory for at most five minutes and never
 * stores it.
 */
export type SquareTokenRouteConfig = { url: string; secret: string }

export function squareTokenRouteConfig(env: NodeJS.ProcessEnv = process.env): SquareTokenRouteConfig | null {
  const url = env.SQUARE_ACCESS_TOKEN_URL?.trim()
  const secret = env.SQUARE_SERVICE_SECRET?.trim()
  if (!url && !secret) return null
  if (!url || !secret) throw new Error("SQUARE_ACCESS_TOKEN_URL and SQUARE_SERVICE_SECRET are set together")
  if (secret.length < 32) throw new Error("SQUARE_SERVICE_SECRET must be at least 32 characters")
  // Its own secret: the scheduler's bearer and the sync webhook's signature key
  // must not open the token route (Payload refuses the same reuse on its side).
  const others = [env.SQUARE_REFRESH_SECRET, env.SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY].map((value) => value?.trim())
  if (others.includes(secret)) throw new Error("SQUARE_SERVICE_SECRET must differ from every other Square secret")
  const parsed = new URL(url)
  if (parsed.protocol !== "https:" || parsed.pathname !== "/payload-api/square/access-token" || parsed.search || parsed.hash || parsed.username || parsed.password) {
    throw new Error("SQUARE_ACCESS_TOKEN_URL must be the HTTPS /payload-api/square/access-token route of Payload's Square host")
  }
  return { url, secret }
}

type Grant = { accessToken: string; merchantId: string; scopes: string[]; expiresAt: string }
type CachedGrant = Grant & { until: number }

export type TokenBroker = {
  token(merchantId: string, scopes: readonly string[]): Promise<string>
  /** Scopes the merchant granted, as Payload's host reported them. */
  grantedScopes(merchantId: string): Promise<string[]>
  /**
   * A 24-hour token holding only MERCHANT_PROFILE_READ, PAYMENTS_WRITE and
   * PAYMENTS_WRITE_IN_PERSON, for one staff device's Mobile Payments SDK
   * (Payload's /payload-api/square/device-token). Never cached, logged or stored.
   */
  deviceToken(merchantId: string): Promise<{ accessToken: string; expiresAt: string }>
}

/** Turns a merchant id into its organization (active binding) and asks Payload for the token. */
export function createTokenBroker(db: SyncDb, config: SquareTokenRouteConfig, fetchImpl: FetchLike = defaultFetch, now = () => Date.now()): TokenBroker {
  const cache = new Map<string, CachedGrant>()
  async function grant(merchantId: string, scopes: readonly string[]): Promise<Grant> {
    const environment = squareEnvironment()
    const wanted = [...new Set(scopes)].sort()
    const key = `${environment}|${merchantId}|${wanted.join(",")}`
    const hit = cache.get(key)
    if (hit && hit.until > now()) return hit
    const [binding] = await db.query<{ organization_id: string }>(
      `SELECT organization_id FROM square_binding WHERE merchant_id = $1 AND environment = $2 AND state = 'active' AND deleted_at IS NULL`,
      [merchantId, environment]
    )
    if (!binding) throw new SquareAccessError("not_connected")
    const response = await fetchImpl(config.url, {
      method: "POST",
      headers: { authorization: `Bearer ${config.secret}`, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ organizationId: binding.organization_id, merchantId, scopes: wanted }),
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    })
    if (response.status === 403) throw new SquareAccessError(wanted.length ? "missing_permission" : "not_connected")
    if (!response.ok) throw new SquareAccessError("unavailable")
    const body = (await response.json()) as Partial<Grant> & { environment?: string }
    if ((body.environment ?? "sandbox") !== environment) throw new SquareAccessError("unavailable")
    if (typeof body.accessToken !== "string" || body.merchantId !== merchantId || !Array.isArray(body.scopes) || typeof body.expiresAt !== "string") {
      throw new SquareAccessError("unavailable")
    }
    const value: CachedGrant = {
      accessToken: body.accessToken,
      merchantId,
      scopes: body.scopes,
      expiresAt: body.expiresAt,
      until: Math.min(now() + 5 * 60_000, Date.parse(body.expiresAt) - 60_000),
    }
    cache.set(key, value)
    return value
  }
  const deviceURL = new URL("/payload-api/square/device-token", config.url).href
  return {
    async token(merchantId, scopes) {
      return (await grant(merchantId, scopes)).accessToken
    },
    async grantedScopes(merchantId) {
      return (await grant(merchantId, [])).scopes
    },
    async deviceToken(merchantId) {
      const [binding] = await db.query<{ organization_id: string }>(
        `SELECT organization_id FROM square_binding WHERE merchant_id = $1 AND state = 'active' AND deleted_at IS NULL`,
        [merchantId]
      )
      if (!binding) throw new SquareAccessError("not_connected")
      const response = await fetchImpl(deviceURL, {
        method: "POST",
        headers: { authorization: `Bearer ${config.secret}`, "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ organizationId: binding.organization_id, merchantId }),
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      })
      // 403: the grant is inactive, belongs to another merchant or lacks a device scope.
      if (response.status === 403) throw new SquareAccessError("missing_permission")
      if (!response.ok) throw new SquareAccessError("unavailable")
      const body = (await response.json()) as { accessToken?: unknown; merchantId?: unknown; expiresAt?: unknown }
      if (typeof body.accessToken !== "string" || body.merchantId !== merchantId || typeof body.expiresAt !== "string" || !(Date.parse(body.expiresAt) > now())) {
        throw new SquareAccessError("unavailable")
      }
      return { accessToken: body.accessToken, expiresAt: body.expiresAt }
    },
  }
}

const defaultFetch: FetchLike = async (url, init) => {
  const response = await fetch(url, init)
  return { ok: response.ok, status: response.status, json: () => response.json() }
}

/** Registration key for a token broker (tests register one; production builds it from the token route). */
export const SQUARE_TOKEN_BROKER = "squareTokenBroker"

export function squareTokenBroker(container: Resolver): TokenBroker | null {
  return squareEnvironment() === "production" ? null : squareCatalogBroker(container)
}

export function squareCatalogBroker(container: Resolver): TokenBroker | null {
  if (container.hasRegistration(SQUARE_TOKEN_BROKER)) return (container.resolve(SQUARE_TOKEN_BROKER) as TokenBroker | undefined) ?? null
  const config = squareTokenRouteConfig()
  return config ? createTokenBroker(squareSyncDb(container), config) : null
}

/**
 * The Square API client, or null when Medusa has no way to a merchant token.
 * Without one, imports and outbound writes stay queued (fail closed).
 */
export function squareCatalogApi(container: Resolver): SquareApi | null {
  if (squareEnvironment() === "sandbox") return squareSyncApi(container)
  const broker = squareCatalogBroker(container)
  return broker ? createSquareApi({ liveCatalog: true, getAccessToken: (merchant, scopes) => broker.token(merchant, scopes) }) : null
}

export function squareSyncApi(container: Resolver): SquareApi | null {
  if (squareEnvironment() === "production") return null
  if (container.hasRegistration(SQUARE_SYNC_API)) return (container.resolve(SQUARE_SYNC_API) as SquareApi | undefined) ?? null
  const broker = squareTokenBroker(container)
  return broker ? createSquareApi({ getAccessToken: (merchantId, scopes) => broker.token(merchantId, scopes) }) : null
}

// ------------------------------------------------------------------ capabilities

const CAPABILITY_SCOPES: Record<SquareCapabilityName, string[]> = {
  catalog_read: ["ITEMS_READ"],
  catalog_sync: ["ITEMS_READ", "ITEMS_WRITE"],
  inventory_read: ["INVENTORY_READ"],
  inventory_sync: ["INVENTORY_READ", "INVENTORY_WRITE"],
  orders: ["ORDERS_READ", "ORDERS_WRITE"],
  payments_card: ["ORDERS_WRITE", "PAYMENTS_READ", "PAYMENTS_WRITE"],
  payments_cash: ["ORDERS_WRITE", "PAYMENTS_READ", "PAYMENTS_WRITE"],
  payments_terminal: ["ORDERS_WRITE", "PAYMENTS_READ", "PAYMENTS_WRITE", "DEVICES_READ", "DEVICE_CREDENTIAL_MANAGEMENT"],
  payments_mobile_sdk: ["MERCHANT_PROFILE_READ", "ORDERS_WRITE", "PAYMENTS_READ", "PAYMENTS_WRITE", "PAYMENTS_WRITE_IN_PERSON"],
  payments_gift_card: ["ORDERS_WRITE", "PAYMENTS_READ", "PAYMENTS_WRITE", "GIFTCARDS_READ"],
  split_tender: ["ORDERS_WRITE", "PAYMENTS_READ", "PAYMENTS_WRITE"],
  refunds: ["PAYMENTS_READ", "PAYMENTS_WRITE"],
  register_sessions: [],
  cash_drawer_shifts: ["CASH_DRAWER_READ"],
  customers: ["CUSTOMERS_READ"],
  gift_cards: ["GIFTCARDS_READ"],
  webhooks: [],
}

/** Each capability on or off from the merchant's granted scopes and this server's settings. Pure. */
export function squareCapabilities(input: { connected: boolean; granted: readonly string[]; webhookConfigured: boolean; apiAvailable: boolean }): SquareCapability[] {
  return (Object.keys(CAPABILITY_SCOPES) as SquareCapabilityName[]).map((name) => {
    const required = CAPABILITY_SCOPES[name]
    const missing = required.filter((s) => !input.granted.includes(s))
    let reason: string | null = null
    if (!input.connected) reason = "not_connected"
    else if (name === "webhooks" && !input.webhookConfigured) reason = "not_configured"
    else if (required.length && !input.apiAvailable) reason = "not_configured"
    else if (missing.length) reason = "missing_scopes"
    return { name, enabled: reason === null, required_scopes: required, missing_scopes: missing, reason }
  })
}

/** Square's Web Payments SDK script for the server's environment (https://developer.squareup.com/docs/web-payments/take-card-payment). */
export const WEB_PAYMENTS_SANDBOX_SCRIPT = "https://sandbox.web.squarecdn.com/v1/square.js"

/** The Square application id for the Web Payments SDK: a public identifier, served only by the authenticated capabilities route. */
export function squareApplicationId(env: NodeJS.ProcessEnv = process.env): string | null {
  const id = env.SQUARE_APPLICATION_ID?.trim()
  return id && /^sandbox-sq0idb-[A-Za-z0-9_-]{1,100}$/.test(id) ? id : null
}

// ------------------------------------------------------------------ webhooks

export type SquareWebhookConfig = { notificationUrl: string; signatureKey: string }

/** The Medusa sync webhook subscription; null (route closed) unless both settings are present and valid. */
export function squareSyncWebhookConfig(env: NodeJS.ProcessEnv = process.env): SquareWebhookConfig | null {
  const url = env.SQUARE_SYNC_WEBHOOK_URL?.trim()
  const key = env.SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY?.trim()
  if (!url && !key) return null
  if (!url || !key) throw new Error("SQUARE_SYNC_WEBHOOK_URL and SQUARE_SYNC_WEBHOOK_SIGNATURE_KEY are set together")
  const parsed = new URL(url)
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || parsed.hash) {
    throw new Error("SQUARE_SYNC_WEBHOOK_URL must be the exact HTTPS subscription URL")
  }
  return { notificationUrl: url, signatureKey: key }
}

// ------------------------------------------------------------------ Medusa ports for the sync engine

export function medusaPorts(container: MedusaContainer): MedusaPorts {
  return {
    syncItem: (binding, item, locations, mapped, refs) => syncSquareItem(container, binding, item, locations, mapped, refs),
    hideMissingItems: (binding, ids) => hideMissingSquareItems(container, binding, new Set([...ids].map(id => squareItemKey(binding, id)))),
    async setStockedQuantity(inventoryItemId, stockLocationId, quantity) {
      const inventory = container.resolve(Modules.INVENTORY)
      const [level] = await inventory.listInventoryLevels({ inventory_item_id: inventoryItemId, location_id: stockLocationId }, { take: 1 })
      if (level) {
        await inventory.updateInventoryLevels([{ inventory_item_id: inventoryItemId, location_id: stockLocationId, stocked_quantity: quantity }])
      } else {
        await inventory.createInventoryLevels([{ inventory_item_id: inventoryItemId, location_id: stockLocationId, stocked_quantity: quantity }])
      }
    },
    async getStockedQuantities(pairs) {
      const result = new Map<string, number>()
      if (!pairs.length) return result
      const inventory = container.resolve(Modules.INVENTORY)
      const levels = await inventory.listInventoryLevels({ inventory_item_id: [...new Set(pairs.map((p) => p.inventoryItemId))] })
      for (const level of levels) result.set(`${level.inventory_item_id}@${level.location_id}`, Number(level.stocked_quantity))
      return result
    },
    async findVariantsBySku(skus, salesChannels) {
      const found = new Map<string, { variantId: string; inventoryItemId: string | null }>()
      if (!skus.length) return found
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({
        entity: "product_variant",
        fields: ["id", "sku", "inventory_items.inventory_item_id", ...(salesChannels?.length ? ["product.sales_channels.id"] : [])],
        pagination: { take: skus.length },
        filters: { sku: skus },
      })
      for (const variant of data as { id: string; sku: string | null; product?: { sales_channels?: { id: string }[] }; inventory_items?: { inventory_item_id: string }[] | null }[]) {
        if (salesChannels?.length && !variant.product?.sales_channels?.some(c => salesChannels.includes(c.id))) continue
        if (!variant.sku || found.has(variant.sku)) continue
        found.set(variant.sku, { variantId: variant.id, inventoryItemId: variant.inventory_items?.[0]?.inventory_item_id ?? null })
      }
      return found
    },
    async findCustomerIdByEmail(email) {
      const customers = container.resolve(Modules.CUSTOMER)
      const [customer] = await customers.listCustomers({ email: email.trim().toLowerCase() }, { take: 1 })
      return customer?.id ?? null
    },
    async findCategoriesByName(names) {
      const found = new Map<string, string>()
      if (!names.length) return found
      const products = container.resolve(Modules.PRODUCT)
      const categories = await products.listProductCategories({ name: names }, { select: ["id", "name"] })
      for (const c of categories) if (!found.has(c.name)) found.set(c.name, c.id)
      return found
    },
    async listProductsForExport(options) {
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({
        entity: "product",
        fields: ["id", "title", "description", "status", "categories.id", "categories.name", "variants.id", "variants.title", "variants.sku", "variants.prices.amount", "variants.prices.currency_code"],
        filters: { status: "published" },
        pagination: { skip: options.offset, take: options.limit, order: { id: "ASC" } },
      })
      return (data as ExportProductRow[]).map((p) => ({
        id: p.id,
        title: p.title,
        description: p.description ?? null,
        categories: (p.categories ?? []).flatMap((c) => (c ? [{ id: c.id, name: c.name }] : [])),
        variants: (p.variants ?? []).flatMap((v) =>
          v
            ? [
                {
                  id: v.id,
                  title: v.title ?? null,
                  sku: v.sku ?? null,
                  prices: (v.prices ?? []).flatMap((pr) => (pr ? [{ amount: Number(pr.amount), currency: String(pr.currency_code).toUpperCase() }] : [])),
                },
              ]
            : []
        ),
      }))
    },
  }
}

type ExportProductRow = {
  id: string
  title: string
  description?: string | null
  categories?: ({ id: string; name: string } | null)[] | null
  variants?: ({ id: string; title?: string | null; sku?: string | null; prices?: ({ amount: number | string; currency_code: string } | null)[] | null } | null)[] | null
}
