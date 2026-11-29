import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { runPayloadSync } from "../payload-sync"

// Option events (guide steps 5, 10e and 10f). Options are shared between
// products since Medusa 2.16 (@medusajs/product dist/models/product-option.js,
// `products: manyToMany`), so the option is synced along with every product
// that uses it.
export default async function payloadOptionSync({ event, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_option",
    fields: ["id", "products.id"],
    filters: { id: event.data.id },
    withDeleted: true,
  })
  const products = ((data[0] as { products?: { id: string }[] | null } | undefined)?.products ?? []).map((p) => p.id)
  await runPayloadSync(container, { option_ids: [event.data.id], product_ids: products })
}

export const config: SubscriberConfig = {
  event: ["product-option.created", "product-option.updated", "product-option.deleted"],
  context: { subscriberId: "payload-option-sync" },
}
