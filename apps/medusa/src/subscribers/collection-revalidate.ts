import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { collectionHandles, collectionTags, revalidateStorefront, revalidateTarget } from "../storefront-cache"

// A collection's title or handle changing in Medusa drops the storefront's
// cached collection landing (apps/web/app/(shell)/collections/[slug]/page.tsx).
// Moving a product in or out of a collection arrives as `product.updated`,
// which storefront-revalidate.ts already turns into the `products` tag the
// landing is also cached under. Event names from @medusajs/utils
// dist/core-flows/events.d.ts (`ProductCollectionWorkflowEvents`).
export default async function collectionRevalidate({ event, container }: SubscriberArgs<{ id: string }>) {
  const target = revalidateTarget()
  if (!target) return
  const handles = await collectionHandles(container, [event.data.id])
  await revalidateStorefront(collectionTags(handles), container.resolve(ContainerRegistrationKeys.LOGGER), target)
}

export const config: SubscriberConfig = {
  event: ["product-collection.created", "product-collection.updated", "product-collection.deleted"],
  context: { subscriberId: "storefront-collection-revalidate" },
}
