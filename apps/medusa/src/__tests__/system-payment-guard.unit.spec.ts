import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

import { SYSTEM_PROVIDER_ID } from "../payment-providers"
import { systemPaymentGuard } from "../api/system-payment-guard"

function run(strict: boolean, providerId: string) {
  const next = jest.fn()
  systemPaymentGuard(() => strict)({ body: { provider_id: providerId } } as MedusaRequest, {} as MedusaResponse, next)
  return next.mock.calls[0]
}

describe("systemPaymentGuard", () => {
  it("refuses the system provider outside local development", () => {
    const [error] = run(true, SYSTEM_PROVIDER_ID)
    expect(error).toBeInstanceOf(Error)
    expect(error.type).toBe("not_allowed")
  })

  it("lets Stripe through outside local development", () => {
    expect(run(true, "pp_stripe_stripe")).toEqual([])
  })

  it("lets the system provider through in local development", () => {
    expect(run(false, SYSTEM_PROVIDER_ID)).toEqual([])
  })
})
