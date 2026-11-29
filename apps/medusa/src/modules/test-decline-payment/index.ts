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

// A card that is always declined, for the failed-payment tests. Built like
// Medusa's own system provider (@medusajs/payment dist/providers/system.js),
// except that authorizePayment answers "error": the Payment Module then
// refuses the session (dist/services/payment-module.js, authorizePaymentSession:
// "was not authorized with the provider") and completeCartWorkflow compensates.
// medusa-config.ts loads it only under Jest (NODE_ENV=test) on a local database, so the
// production build carries the file but never registers it. Its id is pp_decline_decline.
class DeclinePaymentProvider extends AbstractPaymentProvider {
  static identifier = "decline"

  // Widens AbstractPaymentProvider's protected constructor, which ModuleProvider's type refuses.
  // eslint-disable-next-line @typescript-eslint/no-useless-constructor
  constructor(cradle: Record<string, unknown>, options?: Record<string, unknown>) {
    super(cradle, options)
  }

  async initiatePayment(_: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    return { id: `decline_${Date.now()}`, data: {} }
  }
  async authorizePayment(_: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    return { status: PaymentSessionStatus.ERROR, data: { decline_code: "card_declined" } }
  }
  async getPaymentStatus(_: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    return { status: PaymentSessionStatus.ERROR }
  }
  async retrievePayment(_: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return {}
  }
  async updatePayment(_: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return { data: {} }
  }
  async deletePayment(_: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: {} }
  }
  async capturePayment(_: CapturePaymentInput): Promise<CapturePaymentOutput> {
    throw new Error("A declined payment cannot be captured.")
  }
  async refundPayment(_: RefundPaymentInput): Promise<RefundPaymentOutput> {
    return { data: {} }
  }
  async cancelPayment(_: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return { data: {} }
  }
  async getWebhookActionAndData(_: ProviderWebhookPayload["payload"]): Promise<WebhookActionResult> {
    return { action: PaymentActions.NOT_SUPPORTED }
  }
}

export default ModuleProvider(Modules.PAYMENT, { services: [DeclinePaymentProvider] })
