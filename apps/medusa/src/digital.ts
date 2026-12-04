// Digital fulfilment: downloads and gift cards sold as products. A variant is
// digital by its metadata (src/modules/digital/rules.ts), and its inventory
// item has requires_shipping false, so a bag of only digital lines needs no
// address or shipping method (Medusa: "Configure Selling Products",
// shipping requirements). The order.placed subscriber grants each line once;
// order.canceled revokes the grants and stops the gift cards.
//
// These grants are Medusa orders paid through Medusa checkout. In-app
// purchases and their RevenueCat entitlements never come through here, and
// nothing here writes to RevenueCat.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { updateInventoryItemsWorkflow, updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"

import { DIGITAL_MODULE } from "./modules/digital"
import { digitalFileOf, digitalKindOf, grantUnits } from "./modules/digital/rules"
import type DigitalModuleService from "./modules/digital/service"
import type { DigitalKind, Grant } from "./modules/digital/service"
import { issueGiftCard, storeCredit } from "./store-credit"

export function digital(container: MedusaContainer): DigitalModuleService {
  return container.resolve<DigitalModuleService>(DIGITAL_MODULE)
}

function withOrderLock<T>(container: MedusaContainer, orderId: string, job: () => Promise<T>): Promise<T> {
  return container.resolve(Modules.LOCKING).execute(`digital-order:${orderId}`, job, { timeout: 10 })
}

type Line = {
  id: string
  title?: string | null
  product_title?: string | null
  variant_title?: string | null
  quantity: number
  unit_price: number
  variant_id?: string | null
  variant?: { metadata?: Record<string, unknown> | null } | null
}

type OrderRow = { id: string; customer_id?: string | null; currency_code: string; status?: string; items?: (Line | null)[] | null }

const lineTitle = (l: Line) => [l.product_title ?? l.title, l.variant_title].filter(Boolean).join(", ") || "Digital item"

/** The bag's lines that are downloads or gift cards. */
export async function digitalLinesOf(container: MedusaContainer, variantIds: (string | null | undefined)[]): Promise<Set<string>> {
  const ids = [...new Set(variantIds.filter((id): id is string => Boolean(id)))]
  if (!ids.length) return new Set()
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product_variant", fields: ["id", "metadata"], filters: { id: ids } })
  return new Set((data as { id: string; metadata?: Record<string, unknown> | null }[]).filter((v) => digitalKindOf(v.metadata)).map((v) => v.id))
}

/**
 * A download or gift card is read back from the buyer's account, so a guest
 * cannot buy one: they would have nowhere to read it. Checked as the order
 * is placed (src/workflows/hooks/checkout-guards.ts).
 */
export async function assertDigitalBuyer(
  container: MedusaContainer,
  cart: { customer_id?: string | null; items?: ({ variant_id?: string | null } | null)[] | null },
): Promise<void> {
  const digitalVariants = await digitalLinesOf(container, (cart.items ?? []).map((i) => i?.variant_id))
  if (!digitalVariants.size) return
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = cart.customer_id
    ? await query.graph({ entity: "customer", fields: ["id", "has_account"], filters: { id: cart.customer_id } })
    : { data: [] }
  if (!(data[0] as { has_account?: boolean } | undefined)?.has_account) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Sign in to buy downloads and gift cards. They are kept in your account.")
  }
}

/** Grants what a placed order bought. Safe to run again: a granted unit is skipped. Returns the grants it created. */
export async function grantOrder(container: MedusaContainer, orderId: string): Promise<Grant[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "status",
      "customer_id",
      "currency_code",
      "items.id",
      "items.title",
      "items.product_title",
      "items.variant_title",
      "items.quantity",
      "items.unit_price",
      "items.variant_id",
      "items.variant.metadata",
    ],
    filters: { id: orderId },
  })
  const order = data[0] as OrderRow | undefined
  if (!order?.customer_id || order.status === "canceled") return []
  const lines = (order.items ?? []).filter((l): l is Line => Boolean(l && digitalKindOf(l.variant?.metadata)))
  if (!lines.length) return []

  const service = digital(container)
  return withOrderLock(container, orderId, async () => {
    const existing = await service.listDigitalGrants({ order_id: orderId })
    const have = new Set(existing.map((g) => `${g.line_item_id}:${g.unit_index}`))
    const created: Grant[] = []
    for (const line of lines) {
      const kind = digitalKindOf(line.variant?.metadata)!
      for (const unit of grantUnits(kind, Number(line.quantity))) {
        if (have.has(`${line.id}:${unit}`)) continue
        const base = { order_id: orderId, line_item_id: line.id, unit_index: unit, customer_id: order.customer_id!, variant_id: line.variant_id ?? null, title: lineTitle(line) }
        if (kind === "download") {
          created.push(await service.createDigitalGrants({ ...base, kind, file_id: digitalFileOf(line.variant?.metadata) }))
          continue
        }
        const { account, code } = await issueGiftCard(container, {
          amount: Number(line.unit_price),
          currency_code: order.currency_code,
          note: `Bought on order ${orderId}`,
        })
        try {
          created.push(await service.createDigitalGrants({ ...base, kind, credit_account_id: account.id, code }))
        } catch (error) {
          // The grant row is what makes the card the buyer's; without it the card must not hold a balance.
          await storeCredit(container).updateCreditAccounts({ id: account.id, disabled_at: new Date() })
          throw error
        }
      }
    }
    return created
  })
}

/** A cancelled order loses its downloads, and its gift cards stop. Returns how many grants it revoked. */
export async function revokeOrder(container: MedusaContainer, orderId: string): Promise<number> {
  const service = digital(container)
  return withOrderLock(container, orderId, async () => {
    const grants = (await service.listDigitalGrants({ order_id: orderId })).filter((g) => !g.revoked_at)
    if (!grants.length) return 0
    const now = new Date()
    const cards = grants.map((g) => g.credit_account_id).filter((id): id is string => Boolean(id))
    if (cards.length) await storeCredit(container).updateCreditAccounts(cards.map((id) => ({ id, disabled_at: now })))
    await service.updateDigitalGrants(grants.map((g) => ({ id: g.id, revoked_at: now })))
    return grants.length
  })
}

export type CustomerGrant = {
  id: string
  order_id: string
  kind: Grant["kind"]
  title: string
  revoked: boolean
  /** Gift cards only: the code, and what is left on it. */
  code: string | null
  balance: number | null
  currency_code: string | null
  created_at: Date | string
}

/** The signed-in customer's downloads and gift cards, newest first. */
export async function customerGrants(container: MedusaContainer, customerId: string): Promise<CustomerGrant[]> {
  const grants = await digital(container).listDigitalGrants({ customer_id: customerId }, { order: { created_at: "DESC" }, take: 200 })
  const cards = grants.map((g) => g.credit_account_id).filter((id): id is string => Boolean(id))
  const credit = storeCredit(container)
  const balances = await credit.balances(cards)
  const accounts = cards.length ? await credit.listCreditAccounts({ id: cards }) : []
  const currency = new Map(accounts.map((a) => [a.id, a.currency_code]))
  return grants.map((g) => ({
    id: g.id,
    order_id: g.order_id,
    kind: g.kind,
    title: g.title,
    revoked: Boolean(g.revoked_at),
    code: g.kind === "gift_card" && !g.revoked_at ? g.code : null,
    balance: g.credit_account_id ? (balances.get(g.credit_account_id) ?? 0) : null,
    currency_code: g.credit_account_id ? (currency.get(g.credit_account_id) ?? null) : null,
    created_at: g.created_at,
  }))
}

/**
 * Where the customer's own download is served from: the File Module's URL for
 * the variant's file. Another customer's grant reads as missing.
 */
export async function downloadFor(container: MedusaContainer, customerId: string, grantId: string): Promise<{ url: string; title: string }> {
  const [grant] = await digital(container).listDigitalGrants({ id: grantId, customer_id: customerId })
  if (!grant || grant.kind !== "download") throw new MedusaError(MedusaError.Types.NOT_FOUND, "This download was not found.")
  if (grant.revoked_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order was cancelled, so its download is closed.")
  if (!grant.file_id) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The file for this download is not ready yet. Contact the store.")
  const file = await container.resolve(Modules.FILE).retrieveFile(grant.file_id)
  return { url: file.url, title: grant.title }
}

export type VariantDigital = { variant_id: string; kind: DigitalKind | null; file_id: string | null; file_url: string | null; requires_shipping: boolean }

async function variantRow(container: MedusaContainer, variantId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "metadata", "product.shipping_profile.id", "inventory_items.inventory_item_id", "inventory_items.inventory.requires_shipping"],
    filters: { id: variantId },
  })
  const row = data[0] as
    | {
        id: string
        metadata?: Record<string, unknown> | null
        product?: { shipping_profile?: { id?: string } | null } | null
        inventory_items?: ({ inventory_item_id: string; inventory?: { requires_shipping?: boolean } | null } | null)[] | null
      }
    | undefined
  if (!row) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Variant not found")
  return row
}

/** How a variant is delivered, for the admin widget (src/admin/widgets/digital-variant.tsx). */
export async function variantDigital(container: MedusaContainer, variantId: string): Promise<VariantDigital> {
  const row = await variantRow(container, variantId)
  const fileId = digitalFileOf(row.metadata)
  const file = fileId ? await container.resolve(Modules.FILE).retrieveFile(fileId).catch(() => null) : null
  const items = (row.inventory_items ?? []).filter((i): i is NonNullable<typeof i> => Boolean(i))
  return {
    variant_id: row.id,
    kind: digitalKindOf(row.metadata),
    file_id: fileId,
    file_url: file?.url ?? null,
    requires_shipping: Boolean(row.product?.shipping_profile?.id) || items.some((i) => i.inventory?.requires_shipping !== false),
  }
}

/**
 * Sets a variant to a download, a gift card, or back to a shipped piece. Its
 * metadata says which; its inventory items' requires_shipping is set to
 * match. Medusa ships a cart line when its product has a shipping profile or
 * any of its inventory items requires shipping
 * (@medusajs/core-flows dist/cart/utils/prepare-line-item-data.js), so a
 * digital variant must sit on a product with no shipping profile.
 */
export async function configureVariantDigital(
  container: MedusaContainer,
  variantId: string,
  input: { kind?: unknown; file_id?: unknown },
): Promise<VariantDigital> {
  const kind = input.kind === "download" || input.kind === "gift_card" ? input.kind : input.kind === null || input.kind === "none" ? null : undefined
  if (kind === undefined) throw new MedusaError(MedusaError.Types.INVALID_DATA, "kind must be download, gift_card or none.")
  const fileId = typeof input.file_id === "string" && input.file_id.trim() ? input.file_id.trim() : null
  if (kind === "download") {
    if (!fileId) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Upload the file customers will download.")
    await container.resolve(Modules.FILE).retrieveFile(fileId)
  }
  const row = await variantRow(container, variantId)
  const items = (row.inventory_items ?? []).filter((i): i is NonNullable<typeof i> => Boolean(i))
  if (kind && row.product?.shipping_profile?.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "This product has a shipping profile, so Medusa ships every variant of it. Sell downloads and gift cards as a product with no shipping profile.",
    )
  }
  const { digital: _kind, digital_file_id: _file, ...rest } = row.metadata ?? {}
  const metadata = kind ? { ...rest, digital: kind, ...(kind === "download" ? { digital_file_id: fileId } : {}) } : rest
  await updateProductVariantsWorkflow(container).run({ input: { selector: { id: variantId }, update: { metadata } } })
  if (items.length) {
    await updateInventoryItemsWorkflow(container).run({
      input: { updates: items.map((i) => ({ id: i.inventory_item_id, requires_shipping: !kind })) },
    })
  }
  return variantDigital(container, variantId)
}
