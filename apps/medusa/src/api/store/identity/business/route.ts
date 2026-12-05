import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError, Modules } from "@medusajs/framework/utils"

export const GET = async (req: AuthenticatedMedusaRequest, res: MedusaResponse) => {
  const customerId = req.auth_context?.actor_id
  if (!customerId || req.auth_context.actor_type !== "customer") {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in to check business buying eligibility.")
  }

  // The server's group and the persisted customer relation are the authority.
  // A request cannot choose a customer or an approval group.
  const groupId = process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID?.trim()
  res.set("Cache-Control", "no-store")
  if (!groupId) return res.json({ enabled: false, approved: false })

  const [customer] = await req.scope.resolve(Modules.CUSTOMER).listCustomers(
    { id: [customerId], has_account: true, groups: { id: [groupId] } },
    { select: ["id"], take: 1 },
  )
  return res.json({ enabled: true, approved: customer?.id === customerId })
}
