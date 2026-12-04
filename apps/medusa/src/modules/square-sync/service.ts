import { MedusaService } from "@medusajs/framework/utils"

import {
  SquareAuditEvent,
  SquareBinding,
  SquareConflict,
  SquareCustomerMap,
  SquareExternalOrder,
  SquareExternalPayment,
  SquareExternalRefund,
  SquareInboxEvent,
  SquareLocationMap,
  SquareObjectMap,
  SquareOutbox,
  SquareStockWatermark,
  SquareVariationMap,
} from "./models/ledger"
import {
  SquareCashMovement,
  SquarePosCart,
  SquarePosCheckout,
  SquarePosPayment,
  SquarePosRefund,
  SquarePosStaff,
  SquareRegisterSession,
} from "./models/pos"

// Registers the sync and point-of-sale tables (and their migrations) with
// Medusa. Every write that has an idempotency or ordering rule goes through
// ./engine.ts or ./pos.ts with SQL instead of these generated methods.
class SquareSyncModuleService extends MedusaService({
  SquareBinding,
  SquareLocationMap,
  SquareVariationMap,
  SquareObjectMap,
  SquareInboxEvent,
  SquareStockWatermark,
  SquareOutbox,
  SquareExternalOrder,
  SquareExternalPayment,
  SquareExternalRefund,
  SquareCustomerMap,
  SquareConflict,
  SquareAuditEvent,
  SquarePosStaff,
  SquarePosCart,
  SquarePosCheckout,
  SquarePosPayment,
  SquarePosRefund,
  SquareRegisterSession,
  SquareCashMovement,
}) {}

export default SquareSyncModuleService
