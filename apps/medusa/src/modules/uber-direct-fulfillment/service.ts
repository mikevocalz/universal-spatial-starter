import { AbstractFulfillmentProviderService, MedusaError } from "@medusajs/framework/utils"
import type {
  CalculatedShippingOptionPrice,
  CalculateShippingOptionPriceDTO,
  CreateFulfillmentResult,
  FulfillmentOption,
  ValidateFulfillmentDataContext,
} from "@medusajs/framework/types"

import type { UberDirectConfig } from "../delivery-providers/config"
import { isDeliveryProviderError } from "../delivery-providers/errors"
import { minorToMajor, quoteProblem, verifyQuote } from "../delivery-providers/quote-token"
import { createUberDirectClient, uberAccessTokenSource, type UberDirectClient } from "../delivery-providers/uber-direct"

export const UBER_DIRECT_OPTION = "uber-direct-courier"

export type UberDirectProviderOptions = { uber: UberDirectConfig; quoteSecret: string; request?: typeof fetch }

/** Data a dispatched courier fulfillment carries (fulfillment.data). */
export type CourierFulfillmentData = {
  dispatch_id: string
  provider_delivery_id: string
  quote_id: string | null
  tracking_url: string | null
}

type Ctx = { id?: string; currency_code?: string } & Record<string, unknown>

/**
 * Uber Direct as a Medusa Fulfillment Module provider
 * (https://docs.medusajs.com/resources/references/fulfillment/provider).
 * Prices come only from a quote signed for this cart (src/api/store/carts/[id]/delivery-quote).
 * Booking the courier is not done here: src/delivery/dispatch.ts books it
 * under a durable, idempotent dispatch record and then creates the Medusa
 * fulfillment with the result, which this provider checks.
 */
class UberDirectFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "uber-direct"

  private readonly options_: UberDirectProviderOptions
  private readonly client: UberDirectClient

  constructor(_container: Record<string, unknown>, options: UberDirectProviderOptions) {
    super()
    this.options_ = options
    this.client = createUberDirectClient({
      customerId: options.uber.customerId,
      baseUrl: options.uber.apiBaseUrl,
      request: options.request,
      getAccessToken: uberAccessTokenSource({
        clientId: options.uber.clientId,
        clientSecret: options.uber.clientSecret,
        tokenUrl: options.uber.tokenUrl,
        request: options.request,
      }),
    })
  }

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [{ id: UBER_DIRECT_OPTION, name: "Courier delivery (Uber Direct, test mode)" }]
  }

  async validateOption(data: Record<string, unknown>): Promise<boolean> {
    return data.id === UBER_DIRECT_OPTION
  }

  async canCalculate(): Promise<boolean> {
    return true
  }

  private checkQuote(data: Record<string, unknown>, context: Ctx) {
    const check = verifyQuote(data.quote_token, this.options_.quoteSecret, {
      cartId: typeof context.id === "string" ? context.id : undefined,
      currency: typeof context.currency_code === "string" ? context.currency_code : undefined,
      now: new Date(),
    })
    if (!check.ok) throw new MedusaError(MedusaError.Types.INVALID_DATA, quoteProblem(check.reason))
    return check.claims
  }

  async validateFulfillmentData(
    _optionData: Record<string, unknown>,
    data: Record<string, unknown>,
    context: ValidateFulfillmentDataContext,
  ): Promise<Record<string, unknown>> {
    const claims = this.checkQuote(data, context as unknown as Ctx)
    // Only the token is kept: every other field is read back from it, signed.
    return { quote_token: data.quote_token, quote_id: claims.quoteId, expires_at: claims.expiresAt }
  }

  async calculatePrice(
    _optionData: CalculateShippingOptionPriceDTO["optionData"],
    data: CalculateShippingOptionPriceDTO["data"],
    context: CalculateShippingOptionPriceDTO["context"],
  ): Promise<CalculatedShippingOptionPrice> {
    const claims = this.checkQuote(data, context as unknown as Ctx)
    return { calculated_amount: minorToMajor(claims.amountMinor, claims.currency), is_calculated_price_tax_inclusive: false }
  }

  async createFulfillment(
    data: Record<string, unknown>,
    _items: unknown,
    _order: unknown,
    _fulfillment: unknown,
    additionalData?: Record<string, unknown>,
  ): Promise<CreateFulfillmentResult> {
    const dispatch = additionalData?.delivery_dispatch as Partial<CourierFulfillmentData> | undefined
    if (!dispatch?.dispatch_id || !dispatch.provider_delivery_id) {
      // The dashboard's "Create fulfillment" would otherwise mark a courier
      // order fulfilled with no courier booked.
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Courier orders are dispatched from the delivery dispatch queue, which books the courier first.",
      )
    }
    const result: CourierFulfillmentData = {
      dispatch_id: dispatch.dispatch_id,
      provider_delivery_id: dispatch.provider_delivery_id,
      quote_id: typeof data.quote_id === "string" ? data.quote_id : dispatch.quote_id ?? null,
      tracking_url: dispatch.tracking_url ?? null,
    }
    return {
      data: result,
      labels: result.tracking_url
        ? [{ tracking_number: result.provider_delivery_id, tracking_url: result.tracking_url, label_url: result.tracking_url }]
        : [],
    }
  }

  /**
   * Medusa's own cancel. A delivery the queue already cancelled is a no-op.
   * One with no courier yet is cancelled at Uber. One with a courier on the
   * way may cost a fee, so it is refused here: the queue discloses the fee
   * and asks staff to confirm first (src/api/admin/delivery-dispatches/[id]/cancel).
   */
  async cancelFulfillment(data: Record<string, unknown>): Promise<Record<string, unknown>> {
    const deliveryId = typeof data.provider_delivery_id === "string" ? data.provider_delivery_id : undefined
    if (!deliveryId) return {}
    try {
      const delivery = await this.client.getDelivery(deliveryId)
      if (delivery.status === "canceled" || delivery.status === "returned") return { provider_status: delivery.status }
      if (delivery.status !== "pending" || delivery.courierAssigned) {
        throw new MedusaError(
          MedusaError.Types.NOT_ALLOWED,
          "A courier is already assigned. Cancel from the delivery dispatch queue, which shows the courier fee first.",
        )
      }
      const cancelled = await this.client.cancelDelivery(deliveryId)
      return { provider_status: cancelled.status }
    } catch (error) {
      if (isDeliveryProviderError(error)) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, error.message)
      throw error
    }
  }

  async createReturnFulfillment(): Promise<CreateFulfillmentResult> {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Courier delivery has no return leg. Use a parcel or white-glove return.")
  }
}

export default UberDirectFulfillmentService
