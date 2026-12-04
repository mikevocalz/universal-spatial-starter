import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, QueryContext } from "@medusajs/framework/utils"
import { businessGroupIds, entitledBusinessGroups } from "./accounts"

// Negotiated prices are Medusa price lists on customer groups, and Medusa
// prices a line when it enters the bag (getVariantsAndItemsWithPrices reads
// `cart.customer.groups`). It does not price it again at checkout
// (completeCartWorkflow creates the order from the stored unit prices), so a
// buyer whose account is suspended after filling a bag could still pay
// wholesale. Before the order exists, this hook prices every line again for
// the customer's groups as of now, keeping a business group only while its
// account is approved, and refuses a line that is cheaper than that.
// Medusa takes one handler per hook, so completeCartWorkflow's `validate`
// handler in src/workflows/hooks/white-glove-guard.ts calls this first.

type CartLine = { id: string; variant_id: string | null; quantity: number; unit_price: number; is_custom_price?: boolean | null }
type CartShape = {
  id: string
  customer_id: string | null
  currency_code: string
  region_id: string | null
  customer?: { groups?: ({ id: string } | null)[] | null } | null
  items?: (CartLine | null)[] | null
}

const minor = (amount: number | string) => Math.round(Number(amount) * 100)

export async function assertEntitledPrices(container: MedusaContainer, cartId: string): Promise<void> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const {
    data: [cart],
  } = await query.graph({
    entity: "cart",
    fields: ["id", "customer_id", "currency_code", "region_id", "customer.groups.id", "items.id", "items.variant_id", "items.quantity", "items.unit_price", "items.is_custom_price"],
    filters: { id: cartId },
  })
  const c = cart as CartShape | undefined
  // A guest bag carries no customer group, so Medusa priced it at retail.
  if (!c?.customer_id) return

  const business = await businessGroupIds(container)
  const entitled = await entitledBusinessGroups(container, c.customer_id)
  const groups = (c.customer?.groups ?? [])
    .map((g) => g?.id)
    .filter((id): id is string => Boolean(id) && (!business.has(id!) || entitled.has(id!)))
    .map((id) => ({ id }))

  for (const line of c.items ?? []) {
    if (!line?.variant_id || line.is_custom_price) continue
    const {
      data: [variant],
    } = await query.graph({
      entity: "variant",
      fields: ["id", "calculated_price.calculated_amount"],
      filters: { id: line.variant_id },
      context: {
        calculated_price: QueryContext({
          currency_code: c.currency_code,
          region_id: c.region_id,
          customer: { groups },
          quantity: Number(line.quantity),
        }),
      },
    })
    const amount = (variant as { calculated_price?: { calculated_amount?: number | string | null } | null } | undefined)?.calculated_price
      ?.calculated_amount
    if (amount === null || amount === undefined) continue
    if (minor(line.unit_price) < minor(amount)) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Prices in your bag changed: business pricing no longer applies to this account. Update your bag before you pay.",
      )
    }
  }
}
