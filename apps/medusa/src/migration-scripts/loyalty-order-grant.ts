import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { ORDER_GRANT_SCHEMA, type OrderGrantQuery } from "../loyalty/order-grants"

export default async function createLoyaltyOrderGrant({ container }: { container: MedusaContainer }) {
  const db = container.resolve<{ raw: OrderGrantQuery }>(ContainerRegistrationKeys.PG_CONNECTION)
  await db.raw(ORDER_GRANT_SCHEMA)
}
