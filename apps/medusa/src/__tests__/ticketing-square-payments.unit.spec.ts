import { createSquareSandboxPayments, paymentMatches, sandboxAccessFromEnv, squareIdempotencyKey, SquareUnavailableError, type FetchLike, type SquarePaymentView } from "../modules/ticketing/square-payments"

// Mocked: these tests replace Square with a recorded-shape fetch. The real
// Sandbox run is integration-tests/http/ticketing-square-sandbox.spec.ts.
const access = async () => ({ accessToken: "sandbox-token", locationId: "LOC1" })

function fakeFetch(status: number, body: unknown, calls: { url: string; body?: string; headers: Record<string, string> }[] = []): FetchLike {
  return async (url, init) => {
    calls.push({ url, body: init.body, headers: init.headers })
    return { ok: status >= 200 && status < 300, status, json: async () => body }
  }
}

const completed: SquarePaymentView = {
  id: "pay_1",
  status: "COMPLETED",
  amountMinor: 4500,
  currencyCode: "usd",
  locationId: "LOC1",
  referenceId: "thold_1",
  receiptUrl: null,
}
const expected = { amount: { amountMinor: 4500, currencyCode: "usd" }, referenceId: "thold_1", locationId: "LOC1" }

describe("box-office payment verification", () => {
  it("accepts only a completed payment for exactly this sale", () => {
    expect(paymentMatches(completed, expected)).toBe(true)
    expect(paymentMatches({ ...completed, status: "APPROVED" }, expected)).toBe(false)
    expect(paymentMatches({ ...completed, status: "FAILED" }, expected)).toBe(false)
    expect(paymentMatches({ ...completed, amountMinor: 4499 }, expected)).toBe(false)
    expect(paymentMatches({ ...completed, currencyCode: "cad" }, expected)).toBe(false)
    expect(paymentMatches({ ...completed, locationId: "LOC2" }, expected)).toBe(false)
    expect(paymentMatches({ ...completed, referenceId: "thold_2" }, expected)).toBe(false)
  })

  it("derives a stable idempotency key within Square's 45-character limit", () => {
    const k = squareIdempotencyKey("thold_1", "attempt-1")
    expect(k).toBe(squareIdempotencyKey("thold_1", "attempt-1"))
    expect(k).not.toBe(squareIdempotencyKey("thold_1", "attempt-2"))
    expect(k.length).toBeLessThanOrEqual(45)
  })
})

describe("Square Sandbox payments client", () => {
  it("sends CreatePayment with the server's amount, location and reference", async () => {
    const calls: { url: string; body?: string; headers: Record<string, string> }[] = []
    const payments = createSquareSandboxPayments({ access, fetch: fakeFetch(200, { payment: { id: "pay_1", status: "COMPLETED", amount_money: { amount: 4500, currency: "USD" } } }, calls) })
    const outcome = await payments.charge({ businessId: "biz_a", sourceId: "cnon:card-nonce-ok", idempotencyKey: "k", amount: { amountMinor: 4500, currencyCode: "usd" }, referenceId: "thold_1" })
    expect(outcome).toEqual({ kind: "created", paymentId: "pay_1" })
    expect(calls[0]!.url).toBe("https://connect.squareupsandbox.com/v2/payments")
    expect(calls[0]!.headers.authorization).toBe("Bearer sandbox-token")
    expect(JSON.parse(calls[0]!.body ?? "{}")).toMatchObject({
      source_id: "cnon:card-nonce-ok",
      amount_money: { amount: 4500, currency: "USD" },
      location_id: "LOC1",
      reference_id: "thold_1",
      autocomplete: true,
    })
  })

  it("reports a declined card as declined, with Square's code", async () => {
    const payments = createSquareSandboxPayments({ access, fetch: fakeFetch(402, { errors: [{ code: "CARD_DECLINED", category: "PAYMENT_METHOD_ERROR" }] }) })
    await expect(payments.charge({ businessId: "b", sourceId: "s", idempotencyKey: "k", amount: { amountMinor: 1, currencyCode: "usd" }, referenceId: "r" })).resolves.toEqual({
      kind: "declined",
      code: "CARD_DECLINED",
    })
  })

  it("treats a server error as Square being unavailable, not as a decline", async () => {
    const payments = createSquareSandboxPayments({ access, fetch: fakeFetch(503, {}) })
    await expect(payments.charge({ businessId: "b", sourceId: "s", idempotencyKey: "k", amount: { amountMinor: 1, currencyCode: "usd" }, referenceId: "r" })).rejects.toBeInstanceOf(
      SquareUnavailableError,
    )
  })

  it("reads a payment back and refuses a rejected refund", async () => {
    const read = createSquareSandboxPayments({
      access,
      fetch: fakeFetch(200, { payment: { id: "pay_1", status: "COMPLETED", amount_money: { amount: 4500, currency: "USD" }, location_id: "LOC1", reference_id: "thold_1" } }),
    })
    await expect(read.retrieve("b", "pay_1")).resolves.toEqual(completed)
    const refund = createSquareSandboxPayments({ access, fetch: fakeFetch(200, { refund: { id: "ref_1", status: "REJECTED" } }) })
    await expect(refund.refund({ businessId: "b", paymentId: "pay_1", amount: { amountMinor: 4500, currencyCode: "usd" }, idempotencyKey: "k", reason: "r" })).resolves.toEqual({
      kind: "rejected",
      code: "REJECTED",
    })
  })

  it("talks to the Sandbox only", () => {
    expect(() => createSquareSandboxPayments({ access, baseUrl: "https://connect.squareup.com" })).toThrow(/Sandbox/)
  })

  it("uses env Sandbox credentials only outside strict environments and only for their business", async () => {
    const env = { SQUARE_ENVIRONMENT: "sandbox", SQUARE_SANDBOX_ACCESS_TOKEN: "t", SQUARE_SANDBOX_LOCATION_ID: "L", TICKETING_SANDBOX_BUSINESS_ID: "biz_a" }
    expect(sandboxAccessFromEnv(env, true)).toBeNull()
    expect(sandboxAccessFromEnv({ ...env, SQUARE_ENVIRONMENT: "production" }, false)).toBeNull()
    const local = sandboxAccessFromEnv(env, false)
    await expect(local!("biz_a")).resolves.toEqual({ accessToken: "t", locationId: "L" })
    await expect(local!("biz_b")).rejects.toBeInstanceOf(SquareUnavailableError)
  })
})
