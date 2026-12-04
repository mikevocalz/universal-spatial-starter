import { MedusaService } from "@medusajs/framework/utils"

import { CommissionEntry } from "./models/commission-entry"
import { Vendor } from "./models/vendor"
import { VendorAdmin } from "./models/vendor-admin"

export type VendorRow = { id: string; handle: string; name: string; commission_rate_bps: number; status: "active" | "suspended" }
export type VendorAdminRow = {
  id: string
  vendor_id: string
  email: string
  auth_identity_id?: string | null
  invite_token_hash?: string | null
  invite_expires_at?: Date | string | null
}
export type Entry = {
  id: string
  vendor_id: string
  order_id: string
  line_item_id: string
  kind: "accrual" | "reversal"
  reference: string
  quantity: number
  currency_code: string
  gross_amount: number
  rate_bps: number
  commission_amount: number
  created_at?: Date | string
}

// CRUD from Medusa's service factory; the cross-module rules are in src/marketplace.
class MarketplaceModuleService extends MedusaService({ Vendor, VendorAdmin, CommissionEntry }) {}

export default MarketplaceModuleService
