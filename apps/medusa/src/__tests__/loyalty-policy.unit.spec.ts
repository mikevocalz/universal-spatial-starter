import {
  creditCentsForPoints,
  expiryFor,
  LoyaltyPolicyError,
  parseProgram,
  pointsForOrder,
  reversedPointsTarget,
  tierFor,
  toCents,
} from "../loyalty/policy"
import { isAbandoned } from "../marketing/sends"

const base = {
  merchant_id: "merchant_a",
  sales_channel_id: "sc_web",
  enabled: true,
  policy_version: "v1",
  currency_code: "USD",
  points_per_unit: 10,
  expiry_days: 365,
  points_per_credit_unit: 100,
  min_redeem_points: 500,
  tiers: [
    { code: "gold", min_lifetime_points: 5000, earn_multiplier_percent: 150 },
    { code: "silver", min_lifetime_points: 1000, earn_multiplier_percent: 120 },
  ],
  abandoned_cart_after_minutes: 60,
}

describe("loyalty policy", () => {
  it("parses a program, sorting tiers and lower-casing the currency", () => {
    const program = parseProgram(base)
    expect(program.currency_code).toBe("usd")
    expect(program.tiers.map((t) => t.code)).toEqual(["silver", "gold"])
  })

  it.each([
    [{ currency_code: "dollars" }, /currency_code/],
    [{ points_per_unit: 1.5 }, /points_per_unit/],
    [{ points_per_credit_unit: 0 }, /points_per_credit_unit/],
    [{ expiry_days: 0 }, /expiry_days/],
    [{ merchant_id: "bad id" }, /merchant_id/],
    [{ abandoned_cart_after_minutes: 5 }, /abandoned_cart_after_minutes/],
    [{ tiers: [{ code: "a", min_lifetime_points: 1, earn_multiplier_percent: 100 }, { code: "b", min_lifetime_points: 1, earn_multiplier_percent: 110 }] }, /same lifetime/],
    [{ tiers: [{ code: "a", min_lifetime_points: 1, earn_multiplier_percent: 50 }] }, /earn_multiplier_percent/],
  ])("refuses %o", (patch, message) => {
    expect(() => parseProgram({ ...base, ...patch })).toThrow(message)
  })

  it("converts major-unit amounts to cents and ignores junk", () => {
    expect(toCents(12.5)).toBe(1250)
    expect(toCents("0.1")).toBe(10)
    expect(toCents(0.1 + 0.2)).toBe(30)
    for (const junk of [-1, NaN, Infinity, "x", null, undefined, {}]) expect(toCents(junk)).toBe(0)
  })

  it("earns whole points, rounding down, with the tier held before the order", () => {
    const program = parseProgram(base)
    expect(pointsForOrder(program, 12.5, 0)).toBe(125)
    expect(pointsForOrder(program, 0.09, 0)).toBe(0)
    expect(pointsForOrder(program, 12.5, 1000)).toBe(150)
    expect(pointsForOrder(program, 12.55, 5000)).toBe(188)
    expect(pointsForOrder({ ...program, points_per_unit: 0 }, 1000, 0)).toBe(0)
  })

  it("picks the highest tier reached", () => {
    const program = parseProgram(base)
    expect(tierFor(program, 999)).toBeNull()
    expect(tierFor(program, 1000)?.code).toBe("silver")
    expect(tierFor(program, 10_000)?.code).toBe("gold")
  })

  it("reverses refunds cumulatively and converges to the full grant", () => {
    expect(reversedPointsTarget(125, 0, 25)).toBe(0)
    expect(reversedPointsTarget(125, 10, 25)).toBe(50)
    expect(reversedPointsTarget(125, 10.01, 25)).toBe(50)
    expect(reversedPointsTarget(125, 25, 25)).toBe(125)
    expect(reversedPointsTarget(125, 40, 25)).toBe(125)
    // Three refunds of a third: the last one brings it to exactly the grant.
    expect(reversedPointsTarget(100, 10, 30)).toBe(33)
    expect(reversedPointsTarget(100, 20, 30)).toBe(66)
    expect(reversedPointsTarget(100, 30, 30)).toBe(100)
  })

  it("prices redemptions in whole cents above the minimum", () => {
    const program = parseProgram(base)
    expect(creditCentsForPoints(program, 500)).toBe(500)
    expect(creditCentsForPoints(program, 501)).toBe(501)
    expect(() => creditCentsForPoints(program, 499)).toThrow(LoyaltyPolicyError)
    expect(() => creditCentsForPoints({ ...program, points_per_credit_unit: 300 }, 500)).toThrow(/whole cents/)
    expect(() => creditCentsForPoints(program, -5)).toThrow(LoyaltyPolicyError)
  })

  it("dates expiry from the order, not from when it was processed", () => {
    const placed = new Date("2026-01-01T10:00:00Z")
    expect(expiryFor({ expiry_days: 30 }, placed)?.toISOString()).toBe("2026-01-31T10:00:00.000Z")
    expect(expiryFor({ expiry_days: null }, placed)).toBeNull()
  })
})

describe("abandoned cart detection", () => {
  const now = new Date("2026-06-01T12:00:00Z")
  const cart = { id: "cart_1", customer_id: "cus_1", completed_at: null, updated_at: "2026-06-01T10:00:00Z", items: [{ id: "item_1" }] }

  it("counts a signed-in bag with items idle past the threshold", () => {
    expect(isAbandoned(cart, 60, now)).toBe(true)
    expect(isAbandoned(cart, 180, now)).toBe(false)
  })

  it("ignores completed, empty, guest and stale bags", () => {
    expect(isAbandoned({ ...cart, completed_at: "2026-06-01T11:00:00Z" }, 60, now)).toBe(false)
    expect(isAbandoned({ ...cart, items: [] }, 60, now)).toBe(false)
    expect(isAbandoned({ ...cart, customer_id: null }, 60, now)).toBe(false)
    expect(isAbandoned({ ...cart, updated_at: "2026-05-01T10:00:00Z" }, 60, now)).toBe(false)
  })
})
