import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"

import { MARKETPLACE_MODULE } from "../modules/marketplace"
import type MarketplaceModuleService from "../modules/marketplace/service"
import type { VendorAdminRow, VendorRow } from "../modules/marketplace/service"
import { assertRate } from "./commission"
import { newInvite } from "./vendor-invites"

// Vendor ownership. A vendor's products are those linked to it; its orders
// are those with a ledger entry for it (src/marketplace/ledger.ts), so what a
// vendor sees of an order is fixed when the order is placed, not by who owns
// the product today.

export const marketplace = (container: MedusaContainer) => container.resolve<MarketplaceModuleService>(MARKETPLACE_MODULE)

/** What a vendor may read of its own products. */
export const VENDOR_PRODUCT_FIELDS = ["id", "title", "handle", "status", "variants.id", "variants.title", "variants.sku"]

export const HANDLE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/

export async function createVendor(container: MedusaContainer, input: { handle: string; name: string; commission_rate_bps: number }): Promise<VendorRow> {
  try {
    assertRate(input.commission_rate_bps)
  } catch (error) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, (error as Error).message)
  }
  const [taken] = await marketplace(container).listVendors({ handle: input.handle })
  if (taken) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "A vendor already uses that handle.")
  return (await marketplace(container).createVendors(input)) as unknown as VendorRow
}

/** Adds a vendor person with a fresh invite. The invite token is returned once and only its hash is kept. */
export async function addVendorAdmin(
  container: MedusaContainer,
  vendorId: string,
  email: string,
): Promise<{ vendor_admin: VendorAdminRow; invite_token: string; invite_expires_at: Date }> {
  await retrieveVendor(container, vendorId)
  const [taken] = await marketplace(container).listVendorAdmins({ email })
  if (taken) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "That email already works for a vendor.")
  const invite = newInvite()
  const vendorAdmin = await marketplace(container).createVendorAdmins({
    vendor_id: vendorId,
    email,
    invite_token_hash: invite.hash,
    invite_expires_at: invite.expires_at,
  })
  return { vendor_admin: vendorAdmin, invite_token: invite.token, invite_expires_at: invite.expires_at }
}

export async function retrieveVendor(container: MedusaContainer, id: string): Promise<VendorRow> {
  const [vendor] = (await marketplace(container).listVendors({ id })) as unknown as VendorRow[]
  if (!vendor) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Vendor not found.")
  return vendor
}

/** The vendor a vendor token acts for; an unknown person or a suspended vendor is refused. */
export async function vendorForActor(container: MedusaContainer, actorId: string | undefined): Promise<VendorRow> {
  const refused = () => new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in as a vendor first.")
  if (!actorId) throw refused()
  const [admin] = (await marketplace(container).listVendorAdmins({ id: actorId })) as unknown as VendorAdminRow[]
  if (!admin) throw refused()
  const vendor = await retrieveVendor(container, admin.vendor_id)
  if (vendor.status !== "active") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This vendor is suspended.")
  return vendor
}

/** Product id -> vendor id, for the products that have one. */
export async function ownersOf(container: MedusaContainer, productIds: string[]): Promise<Map<string, string>> {
  const ids = [...new Set(productIds.filter(Boolean))]
  if (!ids.length) return new Map()
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "product",
    fields: ["id", "vendor.id"],
    filters: { id: ids },
  })
  const owners = new Map<string, string>()
  for (const product of data as { id: string; vendor?: { id: string } | null }[]) {
    if (product.vendor?.id) owners.set(product.id, product.vendor.id)
  }
  return owners
}

export async function vendorProductIds(container: MedusaContainer, vendorId: string): Promise<string[]> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "vendor",
    fields: ["id", "products.id"],
    filters: { id: vendorId },
  })
  return ((data[0] as { products?: ({ id: string } | null)[] } | undefined)?.products ?? []).flatMap((p) => (p ? [p.id] : []))
}

/** Gives products to a vendor. A product that already has another vendor is refused. */
export async function assignProducts(container: MedusaContainer, vendorId: string, productIds: string[]): Promise<string[]> {
  await retrieveVendor(container, vendorId)
  return container.resolve(Modules.LOCKING).execute(
    productIds.map((id) => `vendor-product:${id}`),
    async () => {
      const products = await container.resolve(Modules.PRODUCT).listProducts({ id: productIds }, { select: ["id"] })
      if (products.length !== new Set(productIds).size) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Some products were not found.")
      const owners = await ownersOf(container, productIds)
      const other = productIds.find((id) => owners.has(id) && owners.get(id) !== vendorId)
      if (other) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Product ${other} already belongs to another vendor.`)
      const missing = productIds.filter((id) => !owners.has(id))
      if (missing.length) {
        await container.resolve(ContainerRegistrationKeys.LINK).create(
          missing.map((product_id) => ({ [MARKETPLACE_MODULE]: { vendor_id: vendorId }, [Modules.PRODUCT]: { product_id } })),
        )
      }
      return vendorProductIds(container, vendorId)
    },
    { timeout: 5 },
  )
}
