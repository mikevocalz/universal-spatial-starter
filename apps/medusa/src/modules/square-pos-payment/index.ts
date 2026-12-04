import { createHmac, timingSafeEqual } from "node:crypto"

import { AbstractPaymentProvider, ModuleProvider, Modules, PaymentActions, PaymentSessionStatus } from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"

// Records a point-of-sale payment that Square already took, so Medusa's own
// completeCartWorkflow can turn the cart into an order. It moves no money.
// The session data carries the checkout id, the Square payment ids, the
// amount and an HMAC over them with a server-only key; authorizePayment
// answers "captured" only when that proof matches. The point-of-sale route
// writes the proof after Square confirmed the payment (src/modules/square-sync/pos.ts),
// so a shopper who creates a session for this provider through the Store API
// cannot forge one. Refunds are made at Square by the point of sale and only
// recorded here; src/api/middlewares.ts refuses the Admin refund route for
// these payments so a dashboard refund cannot skip Square.

export const SQUARE_POS_PROVIDER_ID = "pp_square-pos_square-pos"

export type SquarePosProofData = {
  checkout_id: string
  square_payment_ids: string[]
  amount_minor: number
  currency: string
  proof: string
}

export function squarePosProof(key: string, data: Omit<SquarePosProofData, "proof">): string {
  const message = [data.checkout_id, data.square_payment_ids.join(","), String(data.amount_minor), data.currency.toUpperCase()].join("|")
  return createHmac("sha256", key).update(message).digest("hex")
}

export function verifySquarePosProof(key: string, data: Record<string, unknown> | undefined): data is SquarePosProofData {
  if (!data || typeof data.checkout_id !== "string" || typeof data.proof !== "string" || typeof data.currency !== "string") return false
  if (!Array.isArray(data.square_payment_ids) || !data.square_payment_ids.every((id) => typeof id === "string")) return false
  if (typeof data.amount_minor !== "number" || !Number.isSafeInteger(data.amount_minor)) return false
  const expected = Buffer.from(squarePosProof(key, { checkout_id: data.checkout_id, square_payment_ids: data.square_payment_ids as string[], amount_minor: data.amount_minor, currency: data.currency }), "hex")
  const given = Buffer.from(data.proof, "hex")
  return given.length === expected.length && timingSafeEqual(given, expected)
}

type Options = { proofKey: string }

class SquarePosPaymentProvider extends AbstractPaymentProvider<Options> {
  static identifier = "square-pos"
  private readonly proofKey: string

  constructor(cradle: Record<string, unknown>, options: Options) {
    super(cradle, options)
    if (!options?.proofKey || options.proofKey.length < 32) throw new Error("The Square POS payment provider needs its proof key")
    this.proofKey = options.proofKey
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    const data = input.data ?? {}
    const id = typeof data.checkout_id === "string" ? data.checkout_id : `sqpos_${Date.now()}`
    return { id, data }
  }
  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    if (!verifySquarePosProof(this.proofKey, input.data)) return { status: PaymentSessionStatus.ERROR, data: { error: "unverified_square_payment" } }
    return { status: PaymentSessionStatus.CAPTURED, data: input.data }
  }
  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    return { status: verifySquarePosProof(this.proofKey, input.data) ? PaymentSessionStatus.CAPTURED : PaymentSessionStatus.ERROR }
  }
  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return input.data ?? {}
  }
  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return { data: input.data ?? {} }
  }
  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data ?? {} }
  }
  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data: input.data ?? {} }
  }
  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    return { data: input.data ?? {} }
  }
  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return { data: input.data ?? {} }
  }
  async getWebhookActionAndData(_: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    return { action: PaymentActions.NOT_SUPPORTED }
  }
}

export default ModuleProvider(Modules.PAYMENT, { services: [SquarePosPaymentProvider] })
