import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { productHandles, productTags, revalidateStorefront, revalidateTarget } from "../storefront-cache"

// Product and variant changes in Medusa (title, status, prices, options)
// drop the storefront's cached product page by tag. Event names from
// @medusajs/utils dist/product/events.js (`ProductEvents`).
export default async function storefrontRevalidate({ event, container }: SubscriberArgs<{ id: string }>) {
  const target = revalidateTarget()
  if (!target) return
  const variant = event.name.startsWith("product-variant.")
  const handles = await productHandles(container, variant ? { variantIds: [event.data.id] } : { id: [event.data.id] })
  await revalidateStorefront(productTags(handles), container.resolve(ContainerRegistrationKeys.LOGGER), target)
}

export const config: SubscriberConfig = {
  event: [
    "product.created",
    "product.updated",
    "product.deleted",
    "product-variant.created",
    "product-variant.updated",
    "product-variant.deleted",
  ],
  context: { subscriberId: "storefront-revalidate" },
}
