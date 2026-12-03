import { MedusaService } from "@medusajs/framework/utils"

import {
  SquareBinding,
  SquareConflict,
  SquareCustomerMap,
  SquareExternalOrder,
  SquareExternalPayment,
  SquareExternalRefund,
  SquareInboxEvent,
  SquareLocationMap,
  SquareOutbox,
  SquareStockWatermark,
  SquareVariationMap,
} from "./models/ledger"

// Registers the sync ledger's tables (and their migration) with Medusa. Reads
// for the dashboard use these generated list methods; every write that has an
// idempotency or ordering rule goes through ../square-sync/engine.ts instead.
class SquareSyncModuleService extends MedusaService({
  SquareBinding,
  SquareLocationMap,
  SquareVariationMap,
  SquareInboxEvent,
  SquareStockWatermark,
  SquareOutbox,
  SquareExternalOrder,
  SquareExternalPayment,
  SquareExternalRefund,
  SquareCustomerMap,
  SquareConflict,
}) {}

export default SquareSyncModuleService
