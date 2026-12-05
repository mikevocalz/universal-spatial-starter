import { dueDate, invoiceNumber, invoiceStanding } from "../b2b/invoice-terms"

const DAY = 24 * 60 * 60_000
const issued = new Date("2026-12-04T15:00:00Z")

describe("B2B invoice rules", () => {
  it("falls due by the payment terms, and on issue when prepaid", () => {
    expect(dueDate(issued, "prepaid").getTime()).toBe(issued.getTime())
    expect(dueDate(issued, "net_15").getTime()).toBe(issued.getTime() + 15 * DAY)
    expect(dueDate(issued, "net_30").getTime()).toBe(issued.getTime() + 30 * DAY)
    expect(dueDate(issued, "net_60").getTime()).toBe(issued.getTime() + 60 * DAY)
  })

  it("numbers invoices in sequence from INV-000001", () => {
    expect(invoiceNumber(1)).toBe("INV-000001")
    expect(invoiceNumber(42)).toBe("INV-000042")
    expect(invoiceNumber(1_234_567)).toBe("INV-1234567")
    expect(() => invoiceNumber(0)).toThrow()
    expect(() => invoiceNumber(1.5)).toThrow()
  })

  it("is open until paid, overdue after its due date, and paid once captured less refunded covers it", () => {
    const dueAt = new Date(issued.getTime() + 30 * DAY)
    const before = new Date(issued.getTime() + DAY)
    const after = new Date(dueAt.getTime() + 1)
    expect(invoiceStanding({ amountMinor: 70_000, capturedMinor: 0, refundedMinor: 0, dueAt, now: before })).toEqual({ paidMinor: 0, balanceMinor: 70_000, status: "open" })
    expect(invoiceStanding({ amountMinor: 70_000, capturedMinor: 30_000, refundedMinor: 0, dueAt, now: after })).toEqual({ paidMinor: 30_000, balanceMinor: 40_000, status: "overdue" })
    expect(invoiceStanding({ amountMinor: 70_000, capturedMinor: 70_000, refundedMinor: 0, dueAt, now: after }).status).toBe("paid")
    expect(invoiceStanding({ amountMinor: 70_000, capturedMinor: 70_000, refundedMinor: 10_000, dueAt, now: before })).toEqual({ paidMinor: 60_000, balanceMinor: 10_000, status: "open" })
  })
})
