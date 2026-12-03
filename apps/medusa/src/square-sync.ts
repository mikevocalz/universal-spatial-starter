import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

import type { SquareApi } from "./modules/square-sync/api"
import type { MedusaPorts } from "./modules/square-sync/engine"
import { knexDb, type SyncDb } from "./modules/square-sync/sql"

// Medusa-side wiring for the Square sync engine (src/modules/square-sync/engine.ts).

type Resolver = Pick<MedusaContainer, "resolve" | "hasRegistration">

/** The engine's SQL on Medusa's own knex connection, so it shares Medusa's database and pool. */
export function squareSyncDb(container: Resolver): SyncDb {
  return knexDb(container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as never)
}

/** Registration key for the Square API client. */
export const SQUARE_SYNC_API = "squareSyncApi"

/**
 * The Square API client, or null. Merchant OAuth tokens live only in
 * Payload's private schema (packages/payload/src/auth/square), and no
 * server-to-server credential bridge from Medusa exists yet, so production
 * registers none: imports and outbound writes stay queued (fail closed) until
 * a reviewed bridge registers a client under SQUARE_SYNC_API.
 */
export function squareSyncApi(container: Resolver): SquareApi | null {
  return container.hasRegistration(SQUARE_SYNC_API) ? ((container.resolve(SQUARE_SYNC_API) as SquareApi | undefined) ?? null) : null
}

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

export function medusaPorts(container: Resolver): MedusaPorts {
  return {
    async setStockedQuantity(inventoryItemId, stockLocationId, quantity) {
      const inventory = container.resolve(Modules.INVENTORY)
      const [level] = await inventory.listInventoryLevels({ inventory_item_id: inventoryItemId, location_id: stockLocationId }, { take: 1 })
      if (level) {
        await inventory.updateInventoryLevels([{ inventory_item_id: inventoryItemId, location_id: stockLocationId, stocked_quantity: quantity }])
      } else {
        await inventory.createInventoryLevels([{ inventory_item_id: inventoryItemId, location_id: stockLocationId, stocked_quantity: quantity }])
      }
    },
    async findVariantsBySku(skus) {
      const found = new Map<string, { variantId: string; inventoryItemId: string | null }>()
      if (!skus.length) return found
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data } = await query.graph({
        entity: "product_variant",
        fields: ["id", "sku", "inventory_items.inventory_item_id"],
        filters: { sku: skus },
      })
      for (const variant of data as { id: string; sku: string | null; inventory_items?: { inventory_item_id: string }[] | null }[]) {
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
  }
}
