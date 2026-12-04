// The box-office sale, refund and recovery flows.
//
// Sale: staff hold tickets (capacity.ts) -> Square takes the card -> the
// server reads the payment back from Square and checks status, amount,
// currency, location and reference -> the hold is confirmed and the payment
// recorded in one transaction -> the Medusa order is created once -> one
// credential per ticket is issued and the delivery queued. A declined,
// pending or mismatched payment issues nothing.
import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { refundPaymentWorkflow } from "@medusajs/medusa/core-flows"
import { createHash } from "node:crypto"

import { applyRefund, confirmHold, getHold, planRefund, recordPayment, ticketingError, type Hold } from "./modules/ticketing/capacity"
import { signCredential } from "./modules/ticketing/credentials"
import { paymentMatches, squareIdempotencyKey, SquareUnavailableError, type BoxOfficePayments } from "./modules/ticketing/square-payments"
import { int, text } from "./modules/ticketing/sql"
import { boxOfficePayments, credentialKeys, ensureBoxOfficeOrder, ticketingDb, toMajor } from "./ticketing"

const holdLock = (holdId: string) => `ticketing-hold:${holdId}`

function withHoldLock<T>(container: MedusaContainer, holdId: string, job: () => Promise<T>): Promise<T> {
  return container.resolve(Modules.LOCKING).execute(holdLock(holdId), job, { timeout: 30 })
}

function payments(container: MedusaContainer): BoxOfficePayments {
  const gateway = boxOfficePayments(container)
  if (!gateway) {
    throw ticketingError(MedusaError.Types.NOT_ALLOWED, "square_not_connected", "Card payments at the box office need a connected Square account. Connect Square in Integrations, then try again.")
  }
  return gateway
}

export type IssuedTicket = { credentialId: string; qrPayload: string; admits: number }
/** squarePaymentId is null for a sale of comps only, which takes no payment. */
export type BoxOfficeSale = { hold: Hold; orderId: string; squarePaymentId: string | null; tickets: IssuedTicket[] }

async function issuedTickets(container: MedusaContainer, hold: Hold): Promise<IssuedTicket[]> {
  const { rows } = await ticketingDb(container).raw(
    `select c.id, c.admits from ticketing_credential c join ticketing_reservation r on r.id = c.reservation_id
      where r.hold_id = ? and c.status = 'active' order by c.created_at, c.id`,
    [hold.id],
  )
  const keys = credentialKeys()
  return rows.map((row) => ({
    credentialId: text(row, "id"),
    admits: int(row, "admits"),
    qrPayload: signCredential(keys, { credentialId: text(row, "id"), sessionId: hold.sessionId, businessId: hold.businessId }),
  }))
}

async function saleOf(container: MedusaContainer, businessId: string, holdId: string): Promise<BoxOfficeSale> {
  const hold = await ensureBoxOfficeOrder(container, businessId, holdId)
  const { rows } = await ticketingDb(container).raw(`select provider_payment_id from ticketing_payment where hold_id = ?`, [holdId])
  if (!hold.orderId) throw new Error(`Hold ${holdId} has no order after ensureBoxOfficeOrder`)
  return { hold, orderId: hold.orderId, squarePaymentId: rows[0] ? text(rows[0], "provider_payment_id") : null, tickets: await issuedTickets(container, hold) }
}

/**
 * Takes the card for a box-office hold and, once Square confirms the money,
 * sells the tickets. `idempotencyKey` comes from the register for this
 * attempt: a double tap sends the same key and Square returns the same
 * payment; a second card after a decline sends a new one.
 */
export async function checkoutBoxOffice(
  container: MedusaContainer,
  input: { businessId: string; holdId: string; sourceId: string; idempotencyKey: string; email?: string | null },
): Promise<BoxOfficeSale> {
  const db = ticketingDb(container)
  return withHoldLock(container, input.holdId, async () => {
    const hold = await getHold(db, input.businessId, input.holdId)
    if (hold.channel !== "box_office") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This hold belongs to an online cart.")
    if (hold.status === "confirmed") return saleOf(container, input.businessId, hold.id)
    if (hold.status !== "held" || hold.expiresAt.getTime() <= Date.now()) {
      throw ticketingError(MedusaError.Types.NOT_ALLOWED, "hold_expired", "This hold has run out and no card was charged. Start the sale again.")
    }
    if (input.email) await db.raw(`update ticketing_hold set email = ? where id = ?`, [input.email, hold.id])

    // A sale of comps only costs nothing: there is no payment to take or verify.
    if (hold.amountMinor === 0 && !hold.addOns.length) {
      await db.transaction((trx) => confirmHold(trx, input.businessId, hold.id))
      return saleOf(container, input.businessId, hold.id)
    }

    const gateway = payments(container)
    const amount = { amountMinor: hold.amountMinor, currencyCode: hold.currencyCode }
    const locationId = await gateway.locationId(input.businessId)
    let outcome
    try {
      outcome = await gateway.charge({
        businessId: input.businessId,
        sourceId: input.sourceId,
        idempotencyKey: squareIdempotencyKey(hold.id, input.idempotencyKey),
        amount,
        referenceId: hold.id,
        buyerEmail: input.email ?? hold.email,
      })
    } catch (error) {
      if (error instanceof SquareUnavailableError) {
        throw ticketingError(MedusaError.Types.UNEXPECTED_STATE, "square_unavailable", "Square did not answer. Check the Square status page, then retry with the same card.")
      }
      throw error
    }
    if (outcome.kind === "declined") {
      throw ticketingError(
        MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR,
        "payment_declined",
        `The card was declined${outcome.code ? ` (${outcome.code})` : ""}. Ask for another card or payment method. The tickets stay held until the hold runs out.`,
      )
    }

    // The charge response is not trusted: read the payment back and match it.
    const payment = await gateway.retrieve(input.businessId, outcome.paymentId)
    if (!paymentMatches(payment, { amount, referenceId: hold.id, locationId })) {
      if (payment.status === "COMPLETED") {
        await gateway.refund({
          businessId: input.businessId,
          paymentId: payment.id,
          amount: { amountMinor: payment.amountMinor, currencyCode: payment.currencyCode },
          idempotencyKey: squareIdempotencyKey(`mismatch:${payment.id}`, "1"),
          reason: "Payment did not match the box-office sale",
        })
      }
      throw ticketingError(MedusaError.Types.PAYMENT_AUTHORIZATION_ERROR, "payment_unverified", "Square has not completed this payment, so no tickets were issued. Try the card again.")
    }

    try {
      await db.transaction(async (trx) => {
        await confirmHold(trx, input.businessId, hold.id)
        await recordPayment(trx, input.businessId, hold.id, {
          provider: "square",
          providerPaymentId: payment.id,
          amountMinor: payment.amountMinor,
          currencyCode: payment.currencyCode,
        })
      })
    } catch (error) {
      // Paid, but the places are gone (the hold ran out mid-payment and they
      // sold): give the money back before reporting the failure.
      if (error instanceof MedusaError && error.type === MedusaError.Types.NOT_ALLOWED) {
        await gateway.refund({
          businessId: input.businessId,
          paymentId: payment.id,
          amount,
          idempotencyKey: squareIdempotencyKey(`lapsed:${payment.id}`, "1"),
          reason: "Tickets sold out before the payment completed",
        })
      }
      throw error
    }
    return saleOf(container, input.businessId, hold.id)
  })
}

/**
 * Confirmed box-office holds without an order: a worker stopped between the
 * payment and the order. Creates the missing orders. Called by the sweep job.
 */
export async function completeConfirmedHolds(container: MedusaContainer, limit = 20): Promise<number> {
  const { rows } = await ticketingDb(container).raw(
    `select h.id, h.business_id from ticketing_hold h
      where h.status = 'confirmed' and h.order_id is null and h.channel = 'box_office' and h.cart_id is null
        and (h.amount_minor = 0 or exists (select 1 from ticketing_payment p where p.hold_id = h.id))
        and h.updated_at < now() - interval '1 minute'
      order by h.updated_at limit ?`,
    [limit],
  )
  for (const row of rows) {
    await withHoldLock(container, text(row, "id"), () => ensureBoxOfficeOrder(container, text(row, "business_id"), text(row, "id")))
  }
  return rows.length
}

/**
 * Refunds tickets and revokes their credentials. Box-office sales are refunded
 * through Square, online sales through Medusa's own payment provider. The
 * credentials change only after the provider accepts the refund.
 */
export async function refundTickets(
  container: MedusaContainer,
  input: { businessId: string; credentialIds: string[]; staffUserId: string; reason: string },
): Promise<{ refundId: string; amountMinor: number; credentialIds: string[] }> {
  const db = ticketingDb(container)
  const plan = await planRefund(db, input.businessId, input.credentialIds)
  return withHoldLock(container, plan.holdId, async () => {
    const current = await planRefund(db, input.businessId, input.credentialIds)
    const scope = createHash("sha256").update([...current.credentialIds].sort().join(",")).digest("hex")
    let providerRefundId: string
    if (current.provider === "square") {
      const outcome = await payments(container).refund({
        businessId: input.businessId,
        paymentId: current.providerPaymentId,
        amount: { amountMinor: current.amountMinor, currencyCode: current.currencyCode },
        idempotencyKey: squareIdempotencyKey(`refund:${current.paymentId}`, scope),
        reason: input.reason,
      })
      if (outcome.kind === "rejected") {
        throw ticketingError(MedusaError.Types.NOT_ALLOWED, "refund_rejected", `Square refused the refund${outcome.code ? ` (${outcome.code})` : ""}. The tickets are still valid.`)
      }
      providerRefundId = outcome.refundId
    } else {
      await refundPaymentWorkflow(container).run({
        input: { payment_id: current.providerPaymentId, amount: toMajor(current.amountMinor), created_by: input.staffUserId, note: input.reason },
      })
      providerRefundId = `medusa:${current.providerPaymentId}:${scope}`
    }
    const { refundId } = await applyRefund(db, input.businessId, current, providerRefundId, input.staffUserId)
    return { refundId, amountMinor: current.amountMinor, credentialIds: current.credentialIds }
  })
}
