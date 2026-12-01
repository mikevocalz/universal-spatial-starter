import { matchExternalPayment, type ExternalPayment } from "../modules/square-sync/reconciliation"
const payment: ExternalPayment = { merchantId: "m1", provider: "square", paymentId: "p1", orderId: "o1", currency: "USD", amountMinor: 2000 }
describe("external payment reconciliation", () => {
  it("deduplicates replay without equating payment IDs across merchants or processors", () => {
    expect(matchExternalPayment(payment, { ...payment })).toBe("duplicate")
    expect(matchExternalPayment(payment, { ...payment, merchantId: "m2" })).toBe("different")
    expect(matchExternalPayment(payment, { ...payment, provider: "stripe" })).toBe("different")
  })
  it("quarantines conflicting payment data", () => {
    expect(matchExternalPayment(payment, { ...payment, orderId: "o2" })).toBe("conflict")
    expect(matchExternalPayment(payment, { ...payment, amountMinor: 2001 })).toBe("conflict")
  })
})
