import { expiryFrom, linesDrift, linesSubtotal, parsePoNumber, snapshotLines } from "../b2b/terms"

describe("B2B quote terms", () => {
  const draft = [
    { id: "ordli_b", variant_id: "variant_2", quantity: "3", unit_price: "19.99" },
    { id: "ordli_a", variant_id: "variant_1", quantity: 10, unit_price: 70 },
  ]

  it("snapshots draft lines in a stable order with numeric amounts", () => {
    expect(snapshotLines(draft)).toEqual([
      { item_id: "ordli_a", variant_id: "variant_1", quantity: 10, unit_price: 70 },
      { item_id: "ordli_b", variant_id: "variant_2", quantity: 3, unit_price: 19.99 },
    ])
  })

  it("adds the subtotal in minor units", () => {
    expect(linesSubtotal(snapshotLines(draft))).toBe(759.97)
    expect(linesSubtotal([{ item_id: "x", variant_id: null, quantity: 3, unit_price: 0.1 }])).toBe(0.3)
  })

  it("names the first way a draft drifted from its quote", () => {
    const agreed = snapshotLines(draft)
    expect(linesDrift(agreed, snapshotLines([...draft].reverse()))).toBeNull()
    expect(linesDrift(agreed, agreed.slice(1))).toBe("lines were added or removed")
    expect(linesDrift(agreed, agreed.map((l, i) => (i ? l : { ...l, item_id: "ordli_z" })))).toBe("a line was replaced")
    expect(linesDrift(agreed, agreed.map((l, i) => (i ? l : { ...l, variant_id: "variant_9" })))).toBe("a line's product changed")
    expect(linesDrift(agreed, agreed.map((l, i) => (i ? l : { ...l, quantity: 9 })))).toBe("a quantity changed")
    expect(linesDrift(agreed, agreed.map((l, i) => (i ? l : { ...l, unit_price: 69.99 })))).toBe("a price changed")
    expect(linesDrift(agreed, agreed.map((l, i) => (i ? l : { ...l, unit_price: 70.0000001 })))).toBeNull()
  })

  it("accepts purchase-order numbers and refuses markup or overlong ones", () => {
    expect(parsePoNumber("  PO-7781 ")).toBe("PO-7781")
    expect(parsePoNumber("ACME/2026#44")).toBe("ACME/2026#44")
    expect(parsePoNumber("<script>")).toBeUndefined()
    expect(parsePoNumber("x".repeat(65))).toBeUndefined()
    expect(parsePoNumber(42)).toBeUndefined()
  })

  it("bounds the validity of a quote", () => {
    const now = new Date("2026-12-01T00:00:00Z")
    expect(expiryFrom(now, undefined)?.toISOString()).toBe("2026-12-31T00:00:00.000Z")
    expect(expiryFrom(now, 1)?.toISOString()).toBe("2026-12-02T00:00:00.000Z")
    expect(expiryFrom(now, 0)).toBeUndefined()
    expect(expiryFrom(now, 91)).toBeUndefined()
    expect(expiryFrom(now, 1.5)).toBeUndefined()
  })
})
