// src/modules/stripe: the account holder is Better Auth's Stripe customer
// when the Medusa customer names one, and the stock provider's otherwise.
// Stripe is a mock throughout; nothing here reaches the network.
import providerModule from "../modules/stripe"
import { AtelierStripeProviderService, SHARED_CUSTOMER_FLAG } from "../modules/stripe/service"
import { STRIPE_PROVIDER_ID } from "../payment-providers"

type Mocked = { customers: { retrieve: jest.Mock; create: jest.Mock; del: jest.Mock } }

function provider() {
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn(), debug: jest.fn() }
  // Split so no key-shaped literal sits in the source; the mock replaces the client.
  const service = new AtelierStripeProviderService({ logger } as never, { apiKey: "sk_" + "test_unit_only", capture: false } as never)
  const stripe: Mocked = { customers: { retrieve: jest.fn(), create: jest.fn(), del: jest.fn() } }
  ;(service as unknown as { stripe_: Mocked }).stripe_ = stripe
  return { service, stripe }
}

const customer = (metadata?: Record<string, unknown>) => ({ id: "cus_medusa_01", email: "ada@example.com", first_name: "Ada", last_name: "Lovelace", metadata })

describe("AtelierStripeProviderService.createAccountHolder", () => {
  it("returns Better Auth's Stripe customer and creates none", async () => {
    const { service, stripe } = provider()
    stripe.customers.retrieve.mockResolvedValue({ id: "cus_Shared1", object: "customer", email: "ada@example.com" })
    const holder = await service.createAccountHolder({ context: { customer: customer({ stripe_customer_id: "cus_Shared1" }) } } as never)
    expect(stripe.customers.retrieve).toHaveBeenCalledWith("cus_Shared1")
    expect(stripe.customers.create).not.toHaveBeenCalled()
    expect(holder.id).toBe("cus_Shared1")
    expect(holder.data?.[SHARED_CUSTOMER_FLAG]).toBe(true)
  })

  it("falls back to the stock create when the customer names none, or names junk", async () => {
    for (const metadata of [undefined, {}, { stripe_customer_id: "" }, { stripe_customer_id: "acct_123" }]) {
      const { service, stripe } = provider()
      stripe.customers.create.mockResolvedValue({ id: "cus_New1", object: "customer" })
      const holder = await service.createAccountHolder({ context: { customer: customer(metadata), idempotency_key: "k1" } } as never)
      expect(stripe.customers.retrieve).not.toHaveBeenCalled()
      expect(stripe.customers.create).toHaveBeenCalledTimes(1)
      expect(stripe.customers.create.mock.calls[0][1]).toEqual({ idempotencyKey: "k1" })
      expect(holder).toEqual({ id: "cus_New1", data: { id: "cus_New1", object: "customer" } })
    }
  })

  it("falls back to the stock create when Stripe says the shared customer is gone", async () => {
    const deleted = provider()
    deleted.stripe.customers.retrieve.mockResolvedValue({ id: "cus_Gone", object: "customer", deleted: true })
    deleted.stripe.customers.create.mockResolvedValue({ id: "cus_New2" })
    expect((await deleted.service.createAccountHolder({ context: { customer: customer({ stripe_customer_id: "cus_Gone" }) } } as never)).id).toBe("cus_New2")

    const missing = provider()
    missing.stripe.customers.retrieve.mockRejectedValue(Object.assign(new Error("No such customer"), { code: "resource_missing" }))
    missing.stripe.customers.create.mockResolvedValue({ id: "cus_New3" })
    expect((await missing.service.createAccountHolder({ context: { customer: customer({ stripe_customer_id: "cus_Missing" }) } } as never)).id).toBe("cus_New3")
  })

  it("does not create a customer when Stripe fails for another reason", async () => {
    const { service, stripe } = provider()
    stripe.customers.retrieve.mockRejectedValue(Object.assign(new Error("rate limited"), { code: "rate_limit" }))
    await expect(service.createAccountHolder({ context: { customer: customer({ stripe_customer_id: "cus_Shared1" }) } } as never)).rejects.toThrow()
    expect(stripe.customers.create).not.toHaveBeenCalled()
  })

  it("keeps an existing account holder, as the stock provider does", async () => {
    const { service, stripe } = provider()
    const holder = await service.createAccountHolder({ context: { account_holder: { data: { id: "cus_Existing" } }, customer: customer({ stripe_customer_id: "cus_Shared1" }) } } as never)
    expect(holder).toEqual({ id: "cus_Existing" })
    expect(stripe.customers.retrieve).not.toHaveBeenCalled()
    expect(stripe.customers.create).not.toHaveBeenCalled()
  })
})

describe("AtelierStripeProviderService.deleteAccountHolder", () => {
  it("never deletes Better Auth's Stripe customer", async () => {
    const { service, stripe } = provider()
    expect(await service.deleteAccountHolder({ context: { account_holder: { data: { id: "cus_Shared1", [SHARED_CUSTOMER_FLAG]: true } } } } as never)).toEqual({})
    expect(stripe.customers.del).not.toHaveBeenCalled()
  })

  it("deletes a customer it created, as the stock provider does", async () => {
    const { service, stripe } = provider()
    stripe.customers.del.mockResolvedValue({ id: "cus_New1", deleted: true })
    await service.deleteAccountHolder({ context: { account_holder: { data: { id: "cus_New1" } } } } as never)
    expect(stripe.customers.del).toHaveBeenCalledWith("cus_New1")
  })
})

describe("registration", () => {
  it("is the one card provider, still named pp_stripe_stripe", () => {
    const services = (providerModule as unknown as { services: { identifier: string }[] }).services
    expect(services).toEqual([AtelierStripeProviderService])
    // Medusa names a provider pp_<identifier>_<id>, and medusa-config.ts registers id "stripe".
    expect(`pp_${services[0]?.identifier}_stripe`).toBe(STRIPE_PROVIDER_ID)
  })
})

describe("medusa-config.ts", () => {
  const paymentProviders = (env: Record<string, string | undefined>) => {
    const saved = { ...process.env }
    try {
      for (const [k, v] of Object.entries(env)) {
        if (v === undefined) delete process.env[k]
        else process.env[k] = v
      }
      type Module = { resolve?: string; options?: { providers?: { resolve: string; id: string }[] } }
      type Config = { modules?: Record<string, Module> }
      let loaded: Config & { default?: Config } = {}
      jest.isolateModules(() => {
        // Branch-local test credentials must never enter the unit test or its diffs.
        jest.doMock("@medusajs/framework/utils", () => ({
          ...jest.requireActual("@medusajs/framework/utils") as object,
          loadEnv: jest.fn(),
        }))
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- a fresh load per environment
        loaded = require("../../medusa-config")
      })
      // defineConfig keys the modules by name. Keep options out of assertions.
      const modules = Object.values((loaded.default ?? loaded).modules ?? {})
      return modules.find((m) => m.resolve === "@medusajs/medusa/payment")?.options?.providers
        ?.map(({ id, resolve }) => ({ id, resolve }))
    } finally {
      jest.dontMock("@medusajs/framework/utils")
      process.env = saved
    }
  }

  it("registers the subclass under id stripe, only with STRIPE_API_KEY", () => {
    // Beside M4's decline provider, which Jest on a local database also registers.
    const withKey = paymentProviders({ STRIPE_API_KEY: "sk_" + "test_unit_only", STRIPE_LIVE_MODE: undefined }) ?? []
    expect(withKey.filter((p) => p.id === "stripe")).toEqual([expect.objectContaining({ resolve: "./src/modules/stripe", id: "stripe" })])
    expect(withKey.some((p) => p.resolve === "@medusajs/medusa/payment-stripe")).toBe(false)
    expect((paymentProviders({ STRIPE_API_KEY: undefined }) ?? []).filter((p) => p.id === "stripe")).toEqual([])
  })

  it("still refuses a live key without STRIPE_LIVE_MODE", () => {
    expect(() => paymentProviders({ STRIPE_API_KEY: "sk_" + "live_unit_only", STRIPE_LIVE_MODE: undefined })).toThrow(/test-mode/)
  })
})
