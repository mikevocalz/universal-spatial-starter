import { matchExternalPayment, type ExternalPayment } from "../modules/square-sync/reconciliation"
const payment: ExternalPayment = { merchantId: "m1", provider: "square", paymentId: "p1", orderId: "o1", currency: "USD", amountMinor: 2000 }
describe("external payment reconciliation", () => {
  it("deduplicates replay without equating payment IDs across merchants or processors", () => {
    expect(matchExternalPayment(payment, { ...payment })).toBe("duplicate")
    expect(matchExternalPayment(payment, { ...payment, currency: "usd" })).toBe("duplicate")
    expect(matchExternalPayment(payment, { ...payment, merchantId: "m2" })).toBe("different")
    expect(matchExternalPayment(payment, { ...payment, provider: "stripe" })).toBe("different")
  })
  it("quarantines conflicting payment data", () => {
    expect(matchExternalPayment(payment, { ...payment, orderId: "o2" })).toBe("conflict")
    expect(matchExternalPayment(payment, { ...payment, amountMinor: 2001 })).toBe("conflict")
    expect(matchExternalPayment(payment, { ...payment, currency: "EUR" })).toBe("conflict")
  })
  it("quarantines malformed records instead of matching or throwing", () => {
    expect(matchExternalPayment(payment, null)).toBe("conflict")
    expect(matchExternalPayment(undefined, payment)).toBe("conflict")
    expect(matchExternalPayment(payment, [])).toBe("conflict")
    expect(matchExternalPayment(payment, { ...payment, provider: "invalid" })).toBe("conflict")
    expect(matchExternalPayment({ ...payment, provider: "invalid" }, { ...payment, provider: "invalid" })).toBe("conflict")
    expect(matchExternalPayment(payment, { ...payment, paymentId: " p1" })).toBe("conflict")
    expect(matchExternalPayment(payment, { ...payment, amountMinor: 20.5 })).toBe("conflict")
    expect(matchExternalPayment(payment, { ...payment, amountMinor: -1 })).toBe("conflict")
    expect(matchExternalPayment(payment, { ...payment, amountMinor: Number.NaN })).toBe("conflict")
    expect(matchExternalPayment({ ...payment, paymentId: "" }, { ...payment, paymentId: "" })).toBe("conflict")
    expect(matchExternalPayment(payment, { ...payment, currency: undefined as unknown as string })).toBe("conflict")
  })
})
