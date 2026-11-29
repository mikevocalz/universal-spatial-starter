import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { runPayloadSync } from "../payload-sync"

// Variant events (guide steps 10b to 10d). The event carries the variant id
// only, so the product is read with `withDeleted`: a deleted variant is
// soft-deleted and still names its product.
export default async function payloadVariantSync({ event, container }: SubscriberArgs<{ id: string }>) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "product_id"],
    filters: { id: event.data.id },
    withDeleted: true,
  })
  const productId = (data[0] as { product_id?: string | null } | undefined)?.product_id
  if (productId) await runPayloadSync(container, { product_ids: [productId] })
}

export const config: SubscriberConfig = {
  event: ["product-variant.created", "product-variant.updated", "product-variant.deleted"],
  context: { subscriberId: "payload-variant-sync" },
}
