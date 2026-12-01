import type { ExecArgs } from "@medusajs/framework/types"
import { payloadConfigured, syncAllProductsToPayload } from "../payload-sync"

// One-off: run the full product sync into Payload in-process (same body the
// payload-sync-all subscriber runs), for local recovery when the admin route
// is not reachable.
export default async function syncAllNow({ container }: ExecArgs) {
  if (!payloadConfigured(container)) {
    console.error("payload-sync: not configured")
    return
  }
  const report = await syncAllProductsToPayload(container)
  console.log("payload-sync report:", JSON.stringify(report).slice(0, 600))
}
