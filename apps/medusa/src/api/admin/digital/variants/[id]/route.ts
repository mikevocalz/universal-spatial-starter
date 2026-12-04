// GET /admin/digital/variants/:id: whether the variant is a download, a gift
// card, or a shipped piece. POST { kind: "download" | "gift_card" | "none",
// file_id? } changes it (src/digital.ts configureVariantDigital). The file
// is uploaded first through Medusa's POST /admin/uploads.
import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { configureVariantDigital, variantDigital } from "../../../../../digital"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ digital: await variantDigital(req.scope, req.params.id!) })
}

export async function POST(req: MedusaRequest<{ kind?: unknown; file_id?: unknown }>, res: MedusaResponse) {
  const body = (req.body ?? {}) as { kind?: unknown; file_id?: unknown }
  res.json({ digital: await configureVariantDigital(req.scope, req.params.id!, body) })
}
