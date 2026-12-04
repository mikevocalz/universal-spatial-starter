// Pure loyalty rules: no database, no clock. Everything that decides a number
// of points lives here so the ledger (./ledger.ts) only stores and locks.
//
// Amounts are Medusa's major-unit decimals (an order total of 12.5 is
// $12.50). They are rounded to cents before any arithmetic, and every point
// count is an integer, so the same order always earns the same points.

export type Tier = {
  code: string
  /** Lifetime points (earned minus reversed) needed to reach this tier. */
  min_lifetime_points: number
  /** Earn multiplier in percent: 100 is 1x, 150 is 1.5x. */
  earn_multiplier_percent: number
}

export type LoyaltyProgram = {
  merchant_id: string
  sales_channel_id: string
  enabled: boolean
  policy_version: string
  currency_code: string
  /** Base points per whole currency unit of eligible spend. */
  points_per_unit: number
  /** Days an earned lot lasts, counted from when the order was placed. Null: points never expire. */
  expiry_days: number | null
  /** Points that buy one whole currency unit of store credit. */
  points_per_credit_unit: number
  min_redeem_points: number
  tiers: Tier[]
  /** Minutes a signed-in cart sits untouched before it counts as abandoned. Null: no abandoned-cart reminders. */
  abandoned_cart_after_minutes: number | null
}

export class LoyaltyPolicyError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "LoyaltyPolicyError"
  }
}

const IDENTIFIER = /^[A-Za-z0-9_:.-]{1,128}$/
export const MAX_POINTS = 1_000_000_000

export function requireIdentifier(value: unknown, label = "identifier"): string {
  if (typeof value !== "string" || !IDENTIFIER.test(value)) {
    throw new LoyaltyPolicyError(`Expected a ${label} of 1 to 128 letters, digits, '_', ':', '.' or '-'.`)
  }
  return value
}

export function requirePoints(value: unknown, label = "points"): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0 || value > MAX_POINTS) {
    throw new LoyaltyPolicyError(`Expected ${label} to be a whole number from 1 to ${MAX_POINTS}.`)
  }
  return value
}

function wholeInRange(value: unknown, min: number, max: number, label: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    throw new LoyaltyPolicyError(`Expected ${label} to be a whole number from ${min} to ${max}.`)
  }
  return value
}

/** Validates staff input for a program. Throws LoyaltyPolicyError naming the first bad field. */
export function parseProgram(input: Record<string, unknown>): LoyaltyProgram {
  const currency = typeof input.currency_code === "string" ? input.currency_code.toLowerCase() : ""
  if (!/^[a-z]{3}$/.test(currency)) throw new LoyaltyPolicyError("Expected a three-letter currency_code.")
  const tiers = input.tiers ?? []
  if (!Array.isArray(tiers) || tiers.length > 10) throw new LoyaltyPolicyError("Expected at most 10 tiers.")
  const parsedTiers = tiers.map((raw, index) => {
    const tier = (raw ?? {}) as Record<string, unknown>
    return {
      code: requireIdentifier(tier.code, `tiers[${index}].code`),
      min_lifetime_points: wholeInRange(tier.min_lifetime_points, 0, MAX_POINTS, `tiers[${index}].min_lifetime_points`),
      earn_multiplier_percent: wholeInRange(tier.earn_multiplier_percent, 100, 1000, `tiers[${index}].earn_multiplier_percent`),
    }
  })
  parsedTiers.sort((a, b) => a.min_lifetime_points - b.min_lifetime_points)
  for (let i = 1; i < parsedTiers.length; i++) {
    if (parsedTiers[i]!.min_lifetime_points === parsedTiers[i - 1]!.min_lifetime_points) {
      throw new LoyaltyPolicyError("Two tiers start at the same lifetime points.")
    }
  }
  if (new Set(parsedTiers.map((t) => t.code)).size !== parsedTiers.length) throw new LoyaltyPolicyError("Tier codes must be unique.")
  return {
    merchant_id: requireIdentifier(input.merchant_id, "merchant_id"),
    sales_channel_id: requireIdentifier(input.sales_channel_id, "sales_channel_id"),
    enabled: input.enabled === true,
    policy_version: requireIdentifier(input.policy_version, "policy_version"),
    currency_code: currency,
    points_per_unit: wholeInRange(input.points_per_unit, 0, 10_000, "points_per_unit"),
    expiry_days: input.expiry_days == null ? null : wholeInRange(input.expiry_days, 1, 3650, "expiry_days"),
    points_per_credit_unit: wholeInRange(input.points_per_credit_unit, 1, 1_000_000, "points_per_credit_unit"),
    min_redeem_points: input.min_redeem_points == null ? 0 : wholeInRange(input.min_redeem_points, 0, MAX_POINTS, "min_redeem_points"),
    tiers: parsedTiers,
    abandoned_cart_after_minutes:
      input.abandoned_cart_after_minutes == null ? null : wholeInRange(input.abandoned_cart_after_minutes, 15, 10_080, "abandoned_cart_after_minutes"),
  }
}

/** A money amount in whole cents; NaN, negatives and non-numbers count as zero. */
export function toCents(amount: unknown): number {
  const value = typeof amount === "string" ? Number(amount) : amount
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0
  return Math.round(value * 100)
}

/** The highest tier the lifetime points reach, or null below the first tier. */
export function tierFor(program: Pick<LoyaltyProgram, "tiers">, lifetimePoints: number): Tier | null {
  let reached: Tier | null = null
  for (const tier of [...program.tiers].sort((a, b) => a.min_lifetime_points - b.min_lifetime_points)) {
    if (lifetimePoints >= tier.min_lifetime_points) reached = tier
  }
  return reached
}

/**
 * Points an order earns: whole currency units of eligible spend (items after
 * discounts, before tax and shipping) times the base rate, times the tier
 * multiplier the customer held before this order. Always rounds down.
 */
export function pointsForOrder(
  program: Pick<LoyaltyProgram, "points_per_unit" | "tiers">,
  eligibleAmount: unknown,
  lifetimePointsBefore: number,
): number {
  const cents = toCents(eligibleAmount)
  const multiplier = tierFor(program, lifetimePointsBefore)?.earn_multiplier_percent ?? 100
  // cents * rate * percent stays far below 2^53 for any real order.
  return Math.min(MAX_POINTS, Math.floor((cents * program.points_per_unit * multiplier) / (100 * 100)))
}

/**
 * How many of an order's earned points should stand reversed once
 * `refundedTotal` of `orderTotal` has gone back to the customer. Cumulative,
 * so refunds handled in any order, or replayed, end at the same figure.
 */
export function reversedPointsTarget(earnedPoints: number, refundedTotal: unknown, orderTotal: unknown): number {
  const total = toCents(orderTotal)
  const refunded = Math.min(toCents(refundedTotal), total)
  if (!total || !refunded) return 0
  if (refunded === total) return earnedPoints
  return Math.floor((earnedPoints * refunded) / total)
}

/** Store credit in cents that `points` buy; throws unless the points buy a whole number of cents. */
export function creditCentsForPoints(program: Pick<LoyaltyProgram, "points_per_credit_unit" | "min_redeem_points">, points: number): number {
  requirePoints(points)
  if (points < program.min_redeem_points) {
    throw new LoyaltyPolicyError(`Redeem at least ${program.min_redeem_points} points.`)
  }
  const scaled = points * 100
  if (scaled % program.points_per_credit_unit !== 0) {
    throw new LoyaltyPolicyError(`Redeem points in steps that buy whole cents (${program.points_per_credit_unit} points buy 1.00).`)
  }
  return scaled / program.points_per_credit_unit
}

/** When a lot earned at `occurredAt` expires, or null when the program's points never expire. */
export function expiryFor(program: Pick<LoyaltyProgram, "expiry_days">, occurredAt: Date): Date | null {
  if (program.expiry_days == null) return null
  return new Date(occurredAt.getTime() + program.expiry_days * 86_400_000)
}
