import type Stripe from "stripe"

import { calculationParams, combinedRate, taxLinesFromCalculation, toMinorUnits } from "../modules/stripe-tax/calculation"
import { SYSTEM_TAX_PROVIDER_ID, STRIPE_TAX_PROVIDER_ID, stripeTaxOptions, taxProviderId } from "../tax-providers"

// The Stripe leg itself is NOT VERIFIED: no Stripe key is used here. These
// specs pin the mapping to and from the Tax Calculations API shapes in
// stripe 23.2.0 (cjs/resources/Tax/Calculations.d.ts, CalculationLineItems.d.ts).

const items = [
  { line_item: { id: "cali_chair", product_id: "prod_1", quantity: 2, unit_price: 1250, currency_code: "usd" }, rates: [] },
  { line_item: { id: "cali_sample", product_id: "prod_2", quantity: 1, unit_price: 4.995, currency_code: "usd" }, rates: [] },
]
const shipping = [{ shipping_line: { id: "casm_1", shipping_option_id: "so_1", unit_price: 250, currency_code: "usd" }, rates: [] }]
const context = { address: { country_code: "us", province_code: "us-ny", postal_code: "10001", city: "New York", address_1: "1 Main Street" } }

const nyc = [
  { tax_rate_details: { percentage_decimal: "4.0" } },
  { tax_rate_details: { percentage_decimal: "4.5" } },
  { tax_rate_details: { percentage_decimal: "0.375" } },
]

describe("Stripe Tax calculation request", () => {
  it("sends smallest-unit, tax-exclusive amounts keyed by Medusa line id, and the shipping address", () => {
    const params = calculationParams(items, shipping, context)
    expect(params).toEqual({
      currency: "usd",
      line_items: [
        { amount: 250000, quantity: 2, reference: "cali_chair", tax_behavior: "exclusive" },
        { amount: 500, quantity: 1, reference: "cali_sample", tax_behavior: "exclusive" },
      ],
      shipping_cost: { amount: 25000, tax_behavior: "exclusive" },
      customer_details: {
        address_source: "shipping",
        address: { country: "US", state: "NY", postal_code: "10001", city: "New York", line1: "1 Main Street", line2: undefined },
      },
      expand: ["line_items"],
    })
  })

  it("leaves out shipping when the cart has no shipping method", () => {
    expect(calculationParams(items, [], context)).not.toHaveProperty("shipping_cost")
  })

  it("rounds to the cent", () => {
    expect(toMinorUnits(19.999)).toBe(2000)
    expect(toMinorUnits("10.10", 3)).toBe(3030)
  })
})

describe("Stripe Tax calculation response", () => {
  const calculation = {
    id: "taxcalc_1",
    line_items: { data: [
      { reference: "cali_sample", tax_breakdown: nyc },
      { reference: "cali_chair", tax_breakdown: nyc },
    ] },
    shipping_cost: { tax_breakdown: nyc },
  } as unknown as Stripe.Tax.Calculation

  it("adds the jurisdictions into one rate per line, items and shipping", () => {
    expect(combinedRate(nyc)).toBeCloseTo(8.875)
    expect(combinedRate(null)).toBe(0)
    const lines = taxLinesFromCalculation(calculation, items, shipping, "stripe-tax")
    expect(lines).toHaveLength(3)
    expect(lines[0]).toMatchObject({ line_item_id: "cali_chair", provider_id: "stripe-tax", code: "STRIPE_TAX", data: { stripe_calculation_id: "taxcalc_1" } })
    expect(lines.map((l) => l.rate).every((r) => Math.abs(r - 8.875) < 1e-9)).toBe(true)
    expect(lines[2]).toMatchObject({ shipping_line_id: "casm_1" })
  })

  it("fails rather than guess when Stripe leaves a line out", () => {
    const partial = { ...calculation, line_items: { data: [{ reference: "cali_chair", tax_breakdown: nyc }] } } as unknown as Stripe.Tax.Calculation
    expect(() => taxLinesFromCalculation(partial, items, [], "stripe-tax")).toThrow(/no line for cali_sample/)
  })
})

describe("tax provider choice", () => {
  const remote = {
    DATABASE_URL: "postgres://medusa@ep-x.neon.tech/medusa",
    JWT_SECRET: "jwt",
    COOKIE_SECRET: "cookie",
    STORE_CORS: "https://atelier.example",
    ADMIN_CORS: "https://commerce.atelier.example",
    AUTH_CORS: "https://atelier.example",
    // Required against a remote database since M2 (src/env.ts).
    BETTER_AUTH_JWKS_URL: "https://atelier.example/api/auth/jwks",
    BETTER_AUTH_ISSUER: "https://atelier.example",
  }

  it("picks Stripe Tax whenever a Stripe key is set", () => {
    expect(taxProviderId({ STRIPE_API_KEY: "sk_" + "test_placeholder" })).toBe(STRIPE_TAX_PROVIDER_ID)
    expect(taxProviderId({ ...remote, STRIPE_API_KEY: "sk_" + "test_placeholder" })).toBe(STRIPE_TAX_PROVIDER_ID)
  })

  it("allows a loopback database to test cards without activating Stripe Tax", () => {
    const env = {
      DATABASE_URL: "postgres://atelier@localhost/medusa",
      STRIPE_API_KEY: "sk_" + "test_placeholder",
      MEDUSA_STRIPE_TAX_LOCAL_FALLBACK: "true",
    }
    expect(stripeTaxOptions(env)).toBeUndefined()
    expect(taxProviderId(env)).toBe(SYSTEM_TAX_PROVIDER_ID)
  })

  it("rejects the local tax fallback on hosted data, production, or a live Stripe key", () => {
    const fallback = { MEDUSA_STRIPE_TAX_LOCAL_FALLBACK: "true", STRIPE_API_KEY: "sk_" + "test_placeholder" }
    expect(() => stripeTaxOptions({ ...fallback, ...remote })).toThrow(/must not be used/)
    expect(() => stripeTaxOptions({ ...fallback, NODE_ENV: "production" })).toThrow(/must not be used/)
    expect(() => stripeTaxOptions({ ...fallback, STRIPE_API_KEY: "sk_" + "live_placeholder", STRIPE_LIVE_MODE: "true" })).toThrow(/must not be used/)
  })

  it("falls back to the system provider on a local database only", () => {
    expect(taxProviderId({})).toBe(SYSTEM_TAX_PROVIDER_ID)
    expect(() => taxProviderId(remote)).toThrow(/needs Stripe Tax/)
  })
})
