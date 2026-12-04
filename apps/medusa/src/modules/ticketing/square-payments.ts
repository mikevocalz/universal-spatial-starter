// Box-office card payments through Square, Sandbox only.
//
// The Square payment routes planned for the Square POS sync are not on any
// branch yet (the sync records Square payments, it never takes one), so this
// file defines the narrow interface the box office needs and one Sandbox
// implementation of it over Square's REST API:
//   CreatePayment  POST /v2/payments   https://developer.squareup.com/reference/square/payments-api/create-payment
//   GetPayment     GET  /v2/payments/{id}
//   RefundPayment  POST /v2/refunds    https://developer.squareup.com/reference/square/refunds-api/refund-payment
// When the shared payment routes land, they can implement BoxOfficePayments
// and replace createSquareSandboxPayments without touching the box office.
//
// Card details never reach this server: `sourceId` is a token from Square's
// Web Payments SDK, Mobile Payments SDK or a Terminal checkout.
import { createHash } from "node:crypto"

export const SQUARE_API_VERSION = "2026-11-18"
export const SQUARE_SANDBOX_BASE = "https://connect.squareupsandbox.com"

export type Money = { amountMinor: number; currencyCode: string }

export type SquarePaymentView = {
  id: string
  status: string
  amountMinor: number
  currencyCode: string
  locationId: string | null
  referenceId: string | null
  receiptUrl: string | null
}

export type ChargeRequest = {
  businessId: string
  sourceId: string
  idempotencyKey: string
  amount: Money
  /** The hold id: Square keeps it on the payment, and verification checks it. */
  referenceId: string
  buyerEmail?: string | null
}

export type ChargeOutcome =
  | { kind: "created"; paymentId: string }
  | { kind: "declined"; code: string | null }

export type RefundRequest = { businessId: string; paymentId: string; amount: Money; idempotencyKey: string; reason: string }
export type RefundOutcome = { kind: "accepted"; refundId: string; status: string } | { kind: "rejected"; code: string | null }

export interface BoxOfficePayments {
  readonly provider: "square"
  /** The Square location payments for this business are taken at. */
  locationId(businessId: string): Promise<string>
  charge(request: ChargeRequest): Promise<ChargeOutcome>
  /** Reads the payment back from Square. The box office trusts this, never the charge response. */
  retrieve(businessId: string, paymentId: string): Promise<SquarePaymentView>
  refund(request: RefundRequest): Promise<RefundOutcome>
}

export class SquareUnavailableError extends Error {
  constructor(readonly status: number | null, readonly code: string | null) {
    // No response body in the message: it can carry merchant data.
    super(`Square request failed${status ? ` (${status}${code ? ` ${code}` : ""})` : ""}`)
  }
}

/**
 * True only for a payment Square completed for exactly this sale: the
 * amount, currency, location and reference all match what the server asked
 * for. Anything else, including APPROVED (authorised but not captured),
 * issues no ticket.
 */
export function paymentMatches(payment: SquarePaymentView, expected: { amount: Money; referenceId: string; locationId: string }): boolean {
  return (
    payment.status === "COMPLETED" &&
    payment.amountMinor === expected.amount.amountMinor &&
    payment.currencyCode.toLowerCase() === expected.amount.currencyCode.toLowerCase() &&
    payment.locationId === expected.locationId &&
    payment.referenceId === expected.referenceId
  )
}

/** Square idempotency keys are at most 45 characters; this one is stable per hold and attempt. */
export function squareIdempotencyKey(scope: string, clientKey: string): string {
  return createHash("sha256").update(`${scope}:${clientKey}`).digest("hex").slice(0, 40)
}

export type SquareAccess = (businessId: string) => Promise<{ accessToken: string; locationId: string }>

export type FetchLike = (
  url: string,
  init: { method: string; headers: Record<string, string>; body?: string; redirect: "error"; signal: AbortSignal },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : {}
}

function firstErrorCode(body: Record<string, unknown>): string | null {
  const errors = body.errors
  if (!Array.isArray(errors) || !errors.length) return null
  const code = record(errors[0]).code
  return typeof code === "string" ? code : null
}

function paymentView(value: unknown): SquarePaymentView {
  const p = record(value)
  const money = record(p.amount_money)
  if (typeof p.id !== "string" || typeof p.status !== "string" || typeof money.amount !== "number" || typeof money.currency !== "string") {
    throw new SquareUnavailableError(null, "UNEXPECTED_RESPONSE")
  }
  return {
    id: p.id,
    status: p.status,
    amountMinor: money.amount,
    currencyCode: money.currency.toLowerCase(),
    locationId: typeof p.location_id === "string" ? p.location_id : null,
    referenceId: typeof p.reference_id === "string" ? p.reference_id : null,
    receiptUrl: typeof p.receipt_url === "string" ? p.receipt_url : null,
  }
}

// Square answers a declined card with 400 or 402 and an error code such as
// CARD_DECLINED or CVV_FAILURE (https://developer.squareup.com/docs/payments-api/error-codes).
const DECLINE_STATUSES = new Set([400, 402])

export function createSquareSandboxPayments(options: { access: SquareAccess; fetch?: FetchLike; timeoutMs?: number; baseUrl?: string }): BoxOfficePayments {
  const base = options.baseUrl ?? SQUARE_SANDBOX_BASE
  if (base !== SQUARE_SANDBOX_BASE) throw new Error("Box-office payments only talk to the Square Sandbox")
  const doFetch: FetchLike = options.fetch ?? ((url, init) => fetch(url, init))
  const timeoutMs = options.timeoutMs ?? 30_000

  async function call(businessId: string, method: "GET" | "POST", path: string, body?: unknown): Promise<{ ok: boolean; status: number; body: Record<string, unknown> }> {
    const { accessToken } = await options.access(businessId)
    let response: Awaited<ReturnType<FetchLike>>
    try {
      response = await doFetch(`${base}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${accessToken}`,
          "square-version": SQUARE_API_VERSION,
          "content-type": "application/json",
          accept: "application/json",
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch {
      throw new SquareUnavailableError(null, "NETWORK")
    }
    let json: unknown
    try {
      json = await response.json()
    } catch {
      json = undefined
    }
    return { ok: response.ok, status: response.status, body: record(json) }
  }

  return {
    provider: "square",
    async locationId(businessId) {
      return (await options.access(businessId)).locationId
    },
    async charge(request) {
      const { locationId } = await options.access(request.businessId)
      const result = await call(request.businessId, "POST", "/v2/payments", {
        source_id: request.sourceId,
        idempotency_key: request.idempotencyKey,
        amount_money: { amount: request.amount.amountMinor, currency: request.amount.currencyCode.toUpperCase() },
        location_id: locationId,
        reference_id: request.referenceId,
        autocomplete: true,
        ...(request.buyerEmail ? { buyer_email_address: request.buyerEmail } : {}),
      })
      if (result.ok) return { kind: "created", paymentId: paymentView(result.body.payment).id }
      if (DECLINE_STATUSES.has(result.status)) return { kind: "declined", code: firstErrorCode(result.body) }
      throw new SquareUnavailableError(result.status, firstErrorCode(result.body))
    },
    async retrieve(businessId, paymentId) {
      const result = await call(businessId, "GET", `/v2/payments/${encodeURIComponent(paymentId)}`)
      if (!result.ok) throw new SquareUnavailableError(result.status, firstErrorCode(result.body))
      return paymentView(result.body.payment)
    },
    async refund(request) {
      const result = await call(request.businessId, "POST", "/v2/refunds", {
        idempotency_key: request.idempotencyKey,
        payment_id: request.paymentId,
        amount_money: { amount: request.amount.amountMinor, currency: request.amount.currencyCode.toUpperCase() },
        reason: request.reason.slice(0, 192),
      })
      if (!result.ok) {
        if (DECLINE_STATUSES.has(result.status)) return { kind: "rejected", code: firstErrorCode(result.body) }
        throw new SquareUnavailableError(result.status, firstErrorCode(result.body))
      }
      const refund = record(result.body.refund)
      if (typeof refund.id !== "string" || typeof refund.status !== "string") throw new SquareUnavailableError(null, "UNEXPECTED_RESPONSE")
      // PENDING and COMPLETED are both accepted refunds; REJECTED and FAILED are not.
      if (refund.status === "REJECTED" || refund.status === "FAILED") return { kind: "rejected", code: refund.status }
      return { kind: "accepted", refundId: refund.id, status: refund.status }
    },
  }
}

/**
 * The Sandbox seller credentials a local box office uses until Medusa can
 * read a business's OAuth token from Payload: SQUARE_ENVIRONMENT=sandbox,
 * SQUARE_SANDBOX_ACCESS_TOKEN, SQUARE_SANDBOX_LOCATION_ID and
 * TICKETING_SANDBOX_BUSINESS_ID (the one business they belong to). Honoured
 * only when the environment is not strict, so production fails closed.
 */
export function sandboxAccessFromEnv(env: NodeJS.ProcessEnv, strict: boolean): SquareAccess | null {
  if (strict || env.SQUARE_ENVIRONMENT?.trim() !== "sandbox") return null
  const accessToken = env.SQUARE_SANDBOX_ACCESS_TOKEN?.trim()
  const locationId = env.SQUARE_SANDBOX_LOCATION_ID?.trim()
  const businessId = env.TICKETING_SANDBOX_BUSINESS_ID?.trim()
  if (!accessToken || !locationId || !businessId) return null
  return async (requested) => {
    if (requested !== businessId) throw new SquareUnavailableError(null, "NOT_CONNECTED")
    return { accessToken, locationId }
  }
}
