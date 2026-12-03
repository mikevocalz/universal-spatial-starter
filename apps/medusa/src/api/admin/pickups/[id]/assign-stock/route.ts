// POST /admin/pickups/:id/assign-stock: after the merchant moves stock to the
// pickup location (an inventory change in Medusa Admin), this moves the
// order's reservations there and clears "needs transfer" when it can.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import type { Pickup } from "../../../../../modules/pickup/service"
import { assignPickupStock, describePickups, pickups, withPickupLock } from "../../../../../pickup"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = pickups(req.scope)
  const pickup = await withPickupLock(req.scope, `pickup:${req.params.id}`, async () => {
    const [row] = (await service.listPickupOrders({ id: req.params.id })) as unknown as Pickup[]
    if (!row) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Pickup not found")
    if (row.status === "collected" || row.status === "canceled") return row
    const needsTransfer = await assignPickupStock(req.scope, row.order_id, row.location_id)
    return (await service.updatePickupOrders({ id: row.id, needs_transfer: needsTransfer })) as unknown as Pickup
  })
  const [described] = await describePickups(req.scope, [pickup])
  res.json({ pickup: described })
}
