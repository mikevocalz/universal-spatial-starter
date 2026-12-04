import { MedusaService } from "@medusajs/framework/utils"

import { DigitalGrant } from "./models/digital-grant"

export type DigitalKind = "download" | "gift_card"

export type Grant = {
  id: string
  order_id: string
  line_item_id: string
  unit_index: number
  customer_id: string
  variant_id: string | null
  kind: DigitalKind
  title: string
  file_id: string | null
  credit_account_id: string | null
  code: string | null
  revoked_at: Date | string | null
  created_at: Date | string
}

// CRUD methods (listDigitalGrants, createDigitalGrants, ...) come from
// MedusaService. Grants are written by src/digital.ts under the order's lock.
class DigitalModuleService extends MedusaService({ DigitalGrant }) {}

export default DigitalModuleService
