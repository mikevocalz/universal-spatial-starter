import { creditToApply, sumEntries } from "../modules/store-credit/balance"
import { generateGiftCardCode, hashGiftCardCode, lastFour, normalizeGiftCardCode } from "../modules/store-credit/codes"

describe("gift card codes", () => {
  it("are four groups of four from an alphabet without look-alikes", () => {
    const codes = new Set(Array.from({ length: 200 }, generateGiftCardCode))
    expect(codes.size).toBe(200)
    for (const code of codes) {
      expect(code).toMatch(/^[A-HJKMNP-Z2-9]{4}(-[A-HJKMNP-Z2-9]{4}){3}$/)
      expect(code).not.toMatch(/[01OIL]/)
    }
  })

  it("hash the same however the code is typed", () => {
    const code = generateGiftCardCode()
    const hash = hashGiftCardCode(code)
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    expect(hashGiftCardCode(code.toLowerCase().replace(/-/g, " "))).toBe(hash)
    expect(hashGiftCardCode(` ${normalizeGiftCardCode(code)} `)).toBe(hash)
    expect(lastFour(code)).toBe(code.slice(-4))
  })

  it.each([undefined, 42, "", "ABCD-EFGH", "ABCD-EFGH-JKMN-PQR0", "ABCD-EFGH-JKMN-PQRS-T"])("cannot be %p", (code) => {
    expect(hashGiftCardCode(code)).toBeNull()
  })
})

describe("balances", () => {
  it("sum signed entries exactly, preferring the raw amount", () => {
    expect(sumEntries([])).toBe(0)
    expect(sumEntries([{ amount: 0.1 }, { amount: 0.2 }, { amount: -0.3 }])).toBe(0)
    expect(sumEntries([{ amount: 999, raw_amount: { value: "100.10" } }, { amount: -50 }])).toBe(50.1)
  })

  it("apply the lesser of the balance and what is left to pay, never below zero", () => {
    expect(creditToApply(1000, 1250)).toBe(1000)
    expect(creditToApply(2000, 1250)).toBe(1250)
    expect(creditToApply(0, 1250)).toBe(0)
    expect(creditToApply(500, 0)).toBe(0)
    expect(creditToApply(-5, 100)).toBe(0)
  })
})
