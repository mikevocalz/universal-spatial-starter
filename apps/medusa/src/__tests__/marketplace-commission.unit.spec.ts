import { assertRate, commissionOn, fromMinor, reversalShare, toMinor } from "../marketplace/commission"

describe("marketplace commission arithmetic", () => {
  it("works in cents", () => {
    expect(toMinor(299.97)).toBe(29997)
    expect(toMinor("0.1")).toBe(10)
    expect(fromMinor(29997)).toBe(299.97)
  })

  it("rounds a commission half away from zero to the cent", () => {
    expect(commissionOn(40000, 1500)).toBe(6000)
    expect(commissionOn(29997, 1000)).toBe(3000) // 2999.7 cents
    expect(commissionOn(5, 1000)).toBe(1) // 0.5 cent
    expect(commissionOn(-5, 1000)).toBe(-1)
    expect(commissionOn(12345, 0)).toBe(0)
    expect(commissionOn(12345, 10_000)).toBe(12345)
  })

  it("refuses a rate outside 0 to 10000 basis points", () => {
    for (const bad of [-1, 10_001, 1.5, "1000", undefined]) expect(() => assertRate(bad)).toThrow(RangeError)
  })

  it("reverses partial returns so that returning everything gives back exactly the accrual", () => {
    const accrual = { grossMinor: 29997, commissionMinor: 3000, quantity: 3 }
    const none = { grossMinor: 0, commissionMinor: 0, quantity: 0 }
    const first = reversalShare(accrual, none, 1)
    expect(first).toEqual({ quantity: 1, grossMinor: -9999, commissionMinor: -1000 })
    const afterFirst = { grossMinor: 9999, commissionMinor: 1000, quantity: 1 }
    const second = reversalShare(accrual, afterFirst, 1)
    const afterSecond = { grossMinor: 9999 - second.grossMinor, commissionMinor: 1000 - second.commissionMinor, quantity: 2 }
    const last = reversalShare(accrual, afterSecond, 5)
    expect(last.quantity).toBe(1)
    expect(first.grossMinor + second.grossMinor + last.grossMinor).toBe(-29997)
    expect(first.commissionMinor + second.commissionMinor + last.commissionMinor).toBe(-3000)
    expect(reversalShare(accrual, { ...accrual }, 1)).toEqual({ quantity: 0, grossMinor: 0, commissionMinor: 0 })
  })

  it("keeps rounding remainders inside the accrual for awkward splits", () => {
    const accrual = { grossMinor: 1000, commissionMinor: 333, quantity: 7 }
    let already = { grossMinor: 0, commissionMinor: 0, quantity: 0 }
    let gross = 0
    let commission = 0
    for (let i = 0; i < 7; i++) {
      const share = reversalShare(accrual, already, 1)
      gross += share.grossMinor
      commission += share.commissionMinor
      already = { grossMinor: -gross, commissionMinor: -commission, quantity: already.quantity + share.quantity }
    }
    expect(gross).toBe(-1000)
    expect(commission).toBe(-333)
  })
})
