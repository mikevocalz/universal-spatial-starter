import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"

import { PAYLOAD_SYNC_ALL_EVENT, syncAllProductsToPayload } from "../payload-sync"

// Runs the full sync the admin route asks for (guide step 7b), off the request.
export default async function payloadSyncAll({ container }: SubscriberArgs<Record<string, never>>) {
  await syncAllProductsToPayload(container)
}

export const config: SubscriberConfig = {
  event: PAYLOAD_SYNC_ALL_EVENT,
  context: { subscriberId: "payload-sync-all" },
}
