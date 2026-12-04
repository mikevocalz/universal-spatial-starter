import type { MedusaContainer } from "@medusajs/framework/types"

import { SquareAccessError, SquareApiError, type SquarePaymentRecord } from "./modules/square-sync/api"
import { squareKey } from "./modules/square-sync/pos"
import type { SyncDb } from "./modules/square-sync/sql"
import { squareSyncApi, squareSyncDb } from "./square-sync"

// Square card payments for the box office, through the same merchant token,
// client and Sandbox-only rule as the point of sale. The shape is the box
// office's BoxOfficePayments interface (apps/medusa/src/modules/ticketing/square-payments.ts
// on the ticketing branch), repeated here structurally so this file does not
// depend on that module. `businessId` is the organization id of the Square
// binding. The box office trusts only `retrieve`, which reads the payment back
// from Square.

export type BoxOfficeMoney = { amountMinor: number; currencyCode: string }
export type BoxOfficePaymentView = {
  id: string
  status: string
  amountMinor: number
  currencyCode: string
  locationId: string | null
  referenceId: string | null
  receiptUrl: string | null
}
export type BoxOfficeChargeRequest = { businessId: string; sourceId: string; idempotencyKey: string; amount: BoxOfficeMoney; referenceId: string; buyerEmail?: string | null }
export type BoxOfficeChargeOutcome = { kind: "created"; paymentId: string } | { kind: "declined"; code: string | null }
export type BoxOfficeRefundRequest = { businessId: string; paymentId: string; amount: BoxOfficeMoney; idempotencyKey: string; reason: string }
export type BoxOfficeRefundOutcome = { kind: "accepted"; refundId: string; status: string } | { kind: "rejected"; code: string | null }
export interface SquareBoxOfficePayments {
  readonly provider: "square"
  locationId(businessId: string): Promise<string>
  charge(request: BoxOfficeChargeRequest): Promise<BoxOfficeChargeOutcome>
  retrieve(businessId: string, paymentId: string): Promise<BoxOfficePaymentView>
  refund(request: BoxOfficeRefundRequest): Promise<BoxOfficeRefundOutcome>
}

/** The active binding and its first mapped Square location for an organization. */
export async function bindingForOrganization(db: SyncDb, organizationId: string): Promise<{ bindingId: string; merchantId: string; locationId: string }> {
  const [row] = await db.query<{ id: string; merchant_id: string; square_location_id: string | null }>(
    `SELECT b.id, b.merchant_id,
       (SELECT l.square_location_id FROM square_location_map l WHERE l.binding_id = b.id AND l.deleted_at IS NULL ORDER BY l.created_at, l.id LIMIT 1) AS square_location_id
     FROM square_binding b WHERE b.organization_id = $1 AND b.state = 'active' AND b.deleted_at IS NULL`,
    [organizationId]
  )
  if (!row?.square_location_id) throw new SquareAccessError("not_connected")
  return { bindingId: row.id, merchantId: row.merchant_id, locationId: row.square_location_id }
}

/** The organization a Medusa admin user works for at the point of sale (one role row). Null when none or several. */
export async function posStaffOrganization(db: SyncDb, userId: string): Promise<string | null> {
  const rows = await db.query<{ organization_id: string }>(`SELECT organization_id FROM square_pos_staff WHERE user_id = $1 AND deleted_at IS NULL`, [userId])
  return rows.length === 1 ? rows[0]!.organization_id : null
}

const view = (p: SquarePaymentRecord): BoxOfficePaymentView => ({
  id: p.id,
  status: p.status,
  amountMinor: p.amount_money?.amount ?? 0,
  currencyCode: (p.amount_money?.currency ?? "").toLowerCase(),
  locationId: p.location_id ?? null,
  referenceId: p.reference_id ?? null,
  receiptUrl: p.receipt_url ?? null,
})

/** Box-office payments for this container, or null while Medusa has no Square client (card sales are then refused). */
export function squareBoxOfficePayments(container: Pick<MedusaContainer, "resolve" | "hasRegistration">): SquareBoxOfficePayments | null {
  const api = squareSyncApi(container)
  if (!api) return null
  const db = squareSyncDb(container)
  return {
    provider: "square",
    async locationId(businessId) {
      return (await bindingForOrganization(db, businessId)).locationId
    },
    async charge(request) {
      const { merchantId, locationId } = await bindingForOrganization(db, request.businessId)
      try {
        const payment = await api.createPayment(merchantId, {
          idempotency_key: squareKey("box-office", request.idempotencyKey),
          source_id: request.sourceId,
          amount_money: { amount: request.amount.amountMinor, currency: request.amount.currencyCode.toUpperCase() },
          location_id: locationId,
          reference_id: request.referenceId,
          autocomplete: true,
          ...(request.buyerEmail ? { buyer_email_address: request.buyerEmail } : {}),
        })
        return { kind: "created", paymentId: payment.id }
      } catch (error) {
        if (error instanceof SquareApiError && error.status < 500 && error.status !== 401 && error.status !== 403) return { kind: "declined", code: error.code ?? null }
        throw error
      }
    },
    async retrieve(businessId, paymentId) {
      const { merchantId } = await bindingForOrganization(db, businessId)
      return view(await api.getPayment(merchantId, paymentId))
    },
    async refund(request) {
      const { merchantId } = await bindingForOrganization(db, request.businessId)
      try {
        const refund = await api.refundPayment(merchantId, {
          idempotency_key: squareKey("box-office-refund", request.idempotencyKey),
          payment_id: request.paymentId,
          amount_money: { amount: request.amount.amountMinor, currency: request.amount.currencyCode.toUpperCase() },
          reason: request.reason.slice(0, 192),
        })
        if (refund.status === "REJECTED" || refund.status === "FAILED") return { kind: "rejected", code: refund.status }
        return { kind: "accepted", refundId: refund.id, status: refund.status }
      } catch (error) {
        if (error instanceof SquareApiError && error.status < 500 && error.status !== 401 && error.status !== 403) return { kind: "rejected", code: error.code ?? null }
        throw error
      }
    },
  }
}
