import type { ExecArgs } from "@medusajs/framework/types"

import { runReconcile } from "../reconcile/run"

// `pnpm --filter medusa reconcile`: the nightly reconcile, run now. Writes a
// report like the job does and prints its id. Reads Medusa and Payload only.
export default async function reconcilePayload({ container }: ExecArgs) {
  const outcome = await runReconcile(container)
  console.log(outcome.id ? `payload-reconcile: report ${outcome.id}, state ${outcome.state}` : "payload-reconcile: another run is in progress; nothing written.")
}
