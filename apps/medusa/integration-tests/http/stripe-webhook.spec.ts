// M4 done-when: Stripe webhooks are received and signature-verified by
// Medusa. Medusa's route (/hooks/payment/:provider, @medusajs/medusa
// dist/api/hooks/payment/[provider]/route.js) queues the raw body, and the
// payment-webhook subscriber verifies it through the Payment Module's
// getWebhookActionAndData, which the Stripe provider answers with
// stripe.webhooks.constructEvent (@medusajs/payment-stripe dist/core/stripe-base.js).
//
// The key and signing secret below are generated for this run and are not
// real Stripe credentials: Stripe is never called. A webhook from a real
// Stripe account is NOT VERIFIED here: the owner must register the webhook in
// Stripe and set STRIPE_WEBHOOK_SECRET.
import { randomBytes } from "node:crypto"

import Stripe from "stripe"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { Modules, PaymentActions } from "@medusajs/framework/utils"

import { STRIPE_PROVIDER_ID } from "../../src/payment-providers"
import { seedStore } from "../../src/scripts/seed"
import { STRIPE_TAX_PROVIDER_ID } from "../../src/tax-providers"
import type { Api } from "../helpers"

jest.setTimeout(120 * 1000)

// medusa-config.ts reads these when the runner loads it, before `env` is applied.
const webhookSecret = `whsec_${randomBytes(24).toString("hex")}`
process.env.STRIPE_API_KEY = `sk_test_${randomBytes(24).toString("hex")}`
process.env.STRIPE_WEBHOOK_SECRET = webhookSecret

const signer = new Stripe("sk_" + "test_signer_only")

function event(type: string, object: Record<string, unknown>) {
  return JSON.stringify({ id: `evt_${randomBytes(8).toString("hex")}`, object: "event", type, data: { object } })
}

const intent = {
  id: "pi_test_m4",
  object: "payment_intent",
  currency: "usd",
  amount: 125000,
  amount_capturable: 125000,
  amount_received: 0,
  metadata: { session_id: "payses_test_m4" },
}

const sign = (payload: string, secret = webhookSecret) => signer.webhooks.generateTestHeaderString({ payload, secret })

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api: rawApi, getContainer }) => {
    const api = rawApi as unknown as Api

    const verify = (payload: string, signature: string) =>
      getContainer()
        .resolve(Modules.PAYMENT)
        .getWebhookActionAndData({
          provider: "stripe_stripe",
          payload: { data: JSON.parse(payload), rawData: Buffer.from(payload), headers: { "stripe-signature": signature } },
        })

    it("registers Stripe payments and Stripe Tax when STRIPE_API_KEY is set", async () => {
      const seeded = await seedStore(getContainer())
      const container = getContainer()
      const { data } = await container.resolve("query").graph({ entity: "region", fields: ["payment_providers.id"], filters: { id: seeded.regionId } })
      expect((data[0] as { payment_providers: { id: string }[] }).payment_providers.map((p) => p.id)).toContain(STRIPE_PROVIDER_ID)
      const taxRegion = (await container.resolve(Modules.TAX).listTaxRegions({ country_code: "us" })).find((r) => !r.parent_id)
      expect(taxRegion?.provider_id).toBe(STRIPE_TAX_PROVIDER_ID)
    })

    it("accepts an event signed with the webhook secret and maps it to a Medusa action", async () => {
      const payload = event("payment_intent.amount_capturable_updated", intent)
      const result = await verify(payload, sign(payload))
      expect(result).toEqual({ action: PaymentActions.AUTHORIZED, data: { session_id: "payses_test_m4", amount: 1250 } })

      const succeeded = event("payment_intent.succeeded", { ...intent, amount_received: 125000 })
      expect((await verify(succeeded, sign(succeeded))).action).toBe(PaymentActions.SUCCESSFUL)
    })

    it("rejects an event signed with another secret, a tampered body, and an unsigned one", async () => {
      const payload = event("payment_intent.succeeded", intent)
      await expect(verify(payload, sign(payload, `whsec_${randomBytes(24).toString("hex")}`))).rejects.toThrow(/constructWebhookEvent/)
      const tampered = payload.replace("125000", "1")
      await expect(verify(tampered, sign(payload))).rejects.toThrow(/constructWebhookEvent/)
      await expect(verify(payload, "")).rejects.toThrow(/constructWebhookEvent/)
    })

    it("answers Stripe's POST on the provider's webhook route", async () => {
      const payload = event("payment_intent.amount_capturable_updated", intent)
      const response = await api.post("/hooks/payment/stripe_stripe", payload, {
        headers: { "content-type": "application/json", "stripe-signature": sign(payload) },
      })
      expect(response.status).toBe(200)
    })
  },
})
