import { MedusaService } from "@medusajs/framework/utils"

import { B2BQuote } from "./models/b2b-quote"
import { BusinessAccount } from "./models/business-account"
import { BusinessBuyer } from "./models/business-buyer"

export type PaymentTerms = "prepaid" | "net_15" | "net_30" | "net_60"
export type BuyerRole = "buyer" | "approver" | "admin"

export type Account = {
  id: string
  name: string
  customer_group_id: string
  status: "pending" | "approved" | "suspended"
  payment_terms: PaymentTerms
  po_required: boolean
  approved_by: string | null
  approved_at: Date | string | null
}

export type Buyer = { id: string; account_id: string; customer_id: string; role: BuyerRole }

export type QuoteLine = { item_id: string; variant_id: string | null; quantity: number; unit_price: number }

export type Quote = {
  id: string
  draft_order_id: string
  account_id: string
  customer_id: string
  currency_code: string
  lines: QuoteLine[]
  agreed_subtotal: number
  payment_terms: PaymentTerms
  expires_at: Date | string
  status: "issued" | "converted" | "withdrawn"
  issued_by: string
  order_id: string | null
  po_number: string | null
  accepted_by_customer_id: string | null
  converted_at: Date | string | null
}

// CRUD (listBusinessAccounts, createB2BQuotes, ...) from Medusa's service
// factory (https://docs.medusajs.com/learn/fundamentals/modules/service-factory).
// The rules that span modules (customer groups, draft orders) live in src/b2b.
class B2BModuleService extends MedusaService({ BusinessAccount, BusinessBuyer, B2BQuote }) {}

export default B2BModuleService
