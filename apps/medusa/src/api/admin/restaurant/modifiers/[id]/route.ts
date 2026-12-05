import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { notFound, restaurant } from "../../../../../restaurant"

// POST /admin/restaurant/modifiers/:id { is_available }: mark a choice sold
// out ("86") or back. Bags holding it are refused at checkout while it is out.
export async function POST(req: AuthenticatedMedusaRequest<{ is_available?: unknown }>, res: MedusaResponse) {
  const available = req.body?.is_available
  if (typeof available !== "boolean") throw new MedusaError(MedusaError.Types.INVALID_DATA, "is_available must be true or false.")
  const service = restaurant(req.scope)
  if (!((await service.listModifiers({ id: req.params.id! })) as unknown[]).length) throw notFound("Modifier not found")
  const modifier = await service.updateModifiers({ id: req.params.id!, is_available: available })
  res.json({ modifier })
}
