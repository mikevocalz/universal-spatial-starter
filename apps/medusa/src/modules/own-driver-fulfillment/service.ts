import { AbstractFulfillmentProviderService, MedusaError } from "@medusajs/framework/utils"
import type { CreateFulfillmentResult, FulfillmentOption } from "@medusajs/framework/types"

export const OWN_DRIVER_OPTION = "own-driver-local"

/**
 * The merchant's own drivers as a Medusa fulfillment provider. Flat-priced
 * (the shipping option carries the price); creating the fulfillment opens a
 * dispatch awaiting a driver, which staff assign from the delivery queue.
 * Nothing leaves the building until a driver is assigned.
 */
class OwnDriverFulfillmentService extends AbstractFulfillmentProviderService {
  static identifier = "own-driver"

  async getFulfillmentOptions(): Promise<FulfillmentOption[]> {
    return [{ id: OWN_DRIVER_OPTION, name: "Local delivery (own drivers)" }]
  }

  async validateOption(data: Record<string, unknown>): Promise<boolean> {
    return data.id === OWN_DRIVER_OPTION
  }

  async canCalculate(): Promise<boolean> {
    return false
  }

  async validateFulfillmentData(): Promise<Record<string, unknown>> {
    return {}
  }

  async createFulfillment(
    _data: Record<string, unknown>,
    _items: unknown,
    _order: unknown,
    _fulfillment: unknown,
    additionalData?: Record<string, unknown>,
  ): Promise<CreateFulfillmentResult> {
    const dispatch = additionalData?.delivery_dispatch
    const dispatchId = typeof dispatch === "object" && dispatch !== null && "dispatch_id" in dispatch ? dispatch.dispatch_id : undefined
    if (typeof dispatchId !== "string" || !dispatchId) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Local deliveries are created automatically when the order is placed.")
    }
    return { data: { dispatch_id: dispatchId }, labels: [] }
  }

  async cancelFulfillment(): Promise<Record<string, unknown>> {
    // The queue refuses a cancel once the driver has collected the order
    // (Medusa itself refuses once the fulfillment is shipped).
    return {}
  }

  async createReturnFulfillment(): Promise<CreateFulfillmentResult> {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Arrange a return through white-glove or parcel.")
  }
}

export default OwnDriverFulfillmentService
