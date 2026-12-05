import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getOrderDetailWorkflow } from "@medusajs/medusa/core-flows"

import { completedCartOrder, receiptNotFound } from "../../completed-cart-order"

// The completed cart ID remains the guest capability, as on the Store Cart
// API (../../completed-cart-order.ts). This deliberately is not a guest order
// lookup: no order ID, email, address, line items, or shipping details are
// accepted from the caller.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.set("Cache-Control", "private, no-store")
  const { orderId, customerId, salesChannelId } = await completedCartOrder(req, req.params.id)
  // Use the same authoritative aggregate as Medusa's standard order read.
  const { result: order } = await getOrderDetailWorkflow(req.scope).run({
    input: {
      order_id: orderId,
      fields: ["id", "display_id", "status", "total", "currency_code", "sales_channel_id"],
      filters: { is_draft_order: false, customer_id: customerId },
    },
  })
  if (order.sales_channel_id !== salesChannelId) throw receiptNotFound()
  res.json({
    order: {
      id: order.id,
      display_id: order.display_id,
      status: order.status,
      payment_status: order.payment_status,
      total: order.total,
      currency_code: order.currency_code,
    },
  })
}
