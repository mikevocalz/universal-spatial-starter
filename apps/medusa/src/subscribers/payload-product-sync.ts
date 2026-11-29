import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { runPayloadSync } from "../payload-sync"

// product.created, product.updated and product.deleted, as Medusa's Payload
// guide subscribes to them (steps 8 and 10a, 10g). Event names from
// @medusajs/utils dist/product/events.js (`ProductEvents`).
export default async function payloadProductSync({ event, container }: SubscriberArgs<{ id: string }>) {
  await runPayloadSync(container, { product_ids: [event.data.id] })
}

export const config: SubscriberConfig = {
  event: ["product.created", "product.updated", "product.deleted"],
  context: { subscriberId: "payload-product-sync" },
}
