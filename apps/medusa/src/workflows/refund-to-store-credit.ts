import { createStep, createWorkflow, StepResponse, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { createOrderCreditLinesWorkflow } from "@medusajs/medusa/core-flows"

import { STORE_CREDIT_MODULE } from "../modules/store-credit"
import type StoreCreditModuleService from "../modules/store-credit/service"

export type RefundToStoreCreditInput = { order_id: string; account_id: string; amount: number }

type CreditLine = { id: string; amount: unknown; reference?: string | null; reference_id?: string | null }

/** Credits the ledger for each refund credit line, once per line; the compensation takes back what this run posted. */
const creditRefundStep = createStep(
  "credit-store-credit-refund",
  async (input: { order_id: string; credit_lines: CreditLine[] }, { container }) => {
    const service = container.resolve<StoreCreditModuleService>(STORE_CREDIT_MODULE)
    const created: string[] = []
    for (const line of input.credit_lines) {
      if (!line.reference_id) continue
      const { entry, created: isNew } = await service.postEntry({
        account_id: line.reference_id,
        amount: -Number(line.amount),
        kind: "refund",
        reference: input.order_id,
        idempotency_key: `refund:${line.id}`,
      })
      if (isNew) created.push(entry.id)
    }
    return new StepResponse(created, created)
  },
  async (created: string[] | undefined, { container }) => {
    if (created?.length) await container.resolve<StoreCreditModuleService>(STORE_CREDIT_MODULE).deleteCreditEntries(created)
  },
)

// Refunds part of an order to the customer's store credit: Medusa's order
// credit line for minus the amount (createOrderCreditLinesWorkflow refuses
// more than the order's pending difference, so refunds never pass what is
// owed back), then the ledger credit. If the ledger step fails, the order
// change is compensated with it.
export const refundToStoreCreditWorkflow = createWorkflow("refund-to-store-credit", (input: RefundToStoreCreditInput) => {
  const creditLineInput = transform({ input }, ({ input }) => ({
    id: input.order_id,
    credit_lines: [{ amount: -input.amount, reference: "store-credit-refund", reference_id: input.account_id }],
  }))
  const creditLines = createOrderCreditLinesWorkflow.runAsStep({ input: creditLineInput })
  const ledgerInput = transform({ input, creditLines }, ({ input, creditLines }) => ({
    order_id: input.order_id,
    credit_lines: (creditLines as unknown as CreditLine[]).filter((l) => l.reference === "store-credit-refund"),
  }))
  creditRefundStep(ledgerInput)
  return new WorkflowResponse(creditLines)
})
