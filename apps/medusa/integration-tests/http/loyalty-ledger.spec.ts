// The loyalty ledger against real PostgreSQL through Medusa's own connection:
// earn once, concurrent redemption, refund and cancel reversal, deterministic
// expiry, merchant isolation, membership cancellation, staff adjustments and
// the redeem workflow's compensation. Every scenario ends by checking the
// books: balance = sum of entries, lots = max(balance, 0).
import { asValue } from "@medusajs/framework/awilix"
import type { MedusaContainer } from "@medusajs/framework/types"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { InsufficientPoints, LedgerConflict, NotAMember, type LoyaltyLedger } from "../../src/loyalty/ledger"
import { loyalty } from "../../src/loyalty/medusa"
import { parseProgram } from "../../src/loyalty/policy"
import { STORE_CREDIT_PORT, type IssueStoreCredit } from "../../src/loyalty/ports"
import migrate from "../../src/migration-scripts/loyalty-ledger"
import { redeemLoyaltyPointsWorkflow } from "../../src/workflows/redeem-loyalty-points"

jest.setTimeout(180_000)

const day = 86_400_000
const t0 = new Date("2026-01-01T00:00:00Z")
const at = (days: number) => new Date(t0.getTime() + days * day)

const program = (merchant_id: string, patch: Record<string, unknown> = {}) =>
  parseProgram({
    merchant_id,
    sales_channel_id: `sc_${merchant_id}`,
    enabled: true,
    policy_version: "v1",
    currency_code: "usd",
    points_per_unit: 10,
    expiry_days: 30,
    points_per_credit_unit: 100,
    min_redeem_points: 100,
    tiers: [{ code: "silver", min_lifetime_points: 1000, earn_multiplier_percent: 150 }],
    ...patch,
  })

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ getContainer }) => {
    let container: MedusaContainer
    let ledger: LoyaltyLedger
    let n = 0
    let merchant: string

    const balanced = async (customer: string, m = merchant) => expect(await ledger.verifyAccount(m, customer)).toEqual([])
    const earn = (customer: string, order: string, amount: number, occurredAt = at(0), m = merchant) =>
      ledger.earnForOrder({ merchantId: m, customerId: customer, orderId: order, eligibleAmount: amount, orderTotal: amount, currencyCode: "usd", occurredAt })
    const member = async (customer: string, m = merchant) => ledger.enroll(m, customer, at(-1))

    beforeAll(async () => {
      container = getContainer()
      await migrate({ container })
      await migrate({ container })
      ledger = loyalty(container)
    })

    beforeEach(async () => {
      merchant = `m${++n}`
      await ledger.saveProgram(program(merchant))
    })

    it("earns exactly once per order across concurrent retries", async () => {
      await member("cus_a")
      const attempts = await Promise.all(Array.from({ length: 12 }, () => earn("cus_a", "order_1", 25)))
      expect(attempts.filter((a) => a.created)).toHaveLength(1)
      expect(attempts.every((a) => "entry" in a && a.entry.points === 250)).toBe(true)
      expect((await ledger.summary(merchant, "cus_a")).balance).toBe(250)
      // The same order claimed for someone else is a conflict, not a second grant.
      await member("cus_b")
      await expect(earn("cus_b", "order_1", 25)).rejects.toBeInstanceOf(LedgerConflict)
      expect((await ledger.summary(merchant, "cus_b")).balance).toBe(0)
      await balanced("cus_a")
      await balanced("cus_b")
    })

    it("earns nothing for non-members, orders before enrolment, other currencies or a disabled program", async () => {
      expect(await earn("cus_x", "order_1", 25)).toEqual({ created: false, skipped: "not_a_member" })
      await ledger.enroll(merchant, "cus_x", at(5))
      expect(await earn("cus_x", "order_2", 25, at(4))).toEqual({ created: false, skipped: "not_a_member" })
      expect(await ledger.earnForOrder({ merchantId: merchant, customerId: "cus_x", orderId: "order_3", eligibleAmount: 25, orderTotal: 25, currencyCode: "eur", occurredAt: at(6) }))
        .toEqual({ created: false, skipped: "currency_mismatch" })
      expect(await earn("cus_x", "order_4", 0.05, at(6))).toEqual({ created: false, skipped: "no_points" })
      await ledger.saveProgram({ ...program(merchant), enabled: false })
      expect(await earn("cus_x", "order_5", 25, at(6))).toEqual({ created: false, skipped: "program_disabled" })
      expect((await ledger.summary(merchant, "cus_x")).history).toEqual([])
    })

    it("applies the tier multiplier from lifetime points before the order", async () => {
      await member("cus_t")
      await earn("cus_t", "order_1", 100) // 1000 points, reaches silver
      const second = await earn("cus_t", "order_2", 10)
      expect("entry" in second && second.entry.points).toBe(150)
      const summary = await ledger.summary(merchant, "cus_t")
      expect(summary.tier).toBe("silver")
      expect(summary.lifetime_points).toBe(1150)
    })

    it("never lets concurrent redemptions spend more than the balance", async () => {
      await member("cus_r")
      await earn("cus_r", "order_1", 100) // 1000 points
      const results = await Promise.allSettled(
        Array.from({ length: 10 }, (_, i) => ledger.redeem({ merchantId: merchant, customerId: "cus_r", points: 300, key: `r${i}`, occurredAt: at(1) })),
      )
      const won = results.filter((r) => r.status === "fulfilled")
      const lost = results.filter((r): r is PromiseRejectedResult => r.status === "rejected")
      expect(won).toHaveLength(3)
      expect(lost.every((r) => r.reason instanceof InsufficientPoints)).toBe(true)
      expect((await ledger.summary(merchant, "cus_r")).balance).toBe(100)

      // Many retries of one key are one debit and all see the same row.
      await ledger.adjust({ merchantId: merchant, customerId: "cus_r", points: 400, key: "topup", note: "goodwill", occurredAt: at(1) })
      const retries = await Promise.all(Array.from({ length: 8 }, () => ledger.redeem({ merchantId: merchant, customerId: "cus_r", points: 500, key: "same", occurredAt: at(2) })))
      expect(retries.filter((r) => r.created)).toHaveLength(1)
      expect(new Set(retries.map((r) => ("entry" in r ? r.entry.id : null))).size).toBe(1)
      expect((await ledger.summary(merchant, "cus_r")).balance).toBe(0)
      await expect(ledger.redeem({ merchantId: merchant, customerId: "cus_r", points: 600, key: "same", occurredAt: at(2) })).rejects.toBeInstanceOf(LedgerConflict)
      await balanced("cus_r")
    })

    it("reverses refunds proportionally, in any order, and a cancel takes the rest", async () => {
      await member("cus_f")
      await earn("cus_f", "order_1", 30) // 300 points on a 30.00 order
      const reverse = (eventKey: string, refundedTotal: number) =>
        ledger.reverseOrder({ merchantId: merchant, orderId: "order_1", eventKey, refundedTotal, occurredAt: at(1) })
      // Second refund handled first: cumulative 20 of 30 reverses 200.
      expect(await reverse("refund:r2", 20)).toMatchObject({ created: true, entry: { points: -200 } })
      expect(await reverse("refund:r1", 10)).toEqual({ created: false, skipped: "already_reversed" })
      expect(await reverse("refund:r2", 20)).toMatchObject({ created: false, entry: { points: -200 } })
      expect((await ledger.summary(merchant, "cus_f")).balance).toBe(100)
      expect(await ledger.reverseOrder({ merchantId: merchant, orderId: "order_1", eventKey: "cancel:order_1", cancelled: true, occurredAt: at(2) }))
        .toMatchObject({ created: true, entry: { points: -100 } })
      const summary = await ledger.summary(merchant, "cus_f")
      expect(summary.balance).toBe(0)
      expect(summary.lifetime_points).toBe(0)
      expect(await ledger.reverseOrder({ merchantId: merchant, orderId: "order_unknown", eventKey: "refund:x", refundedTotal: 1, occurredAt: at(2) }))
        .toEqual({ created: false, skipped: "nothing_earned" })
      await balanced("cus_f")
    })

    it("lets a refund after spending go negative, and the next earning pays it down", async () => {
      await member("cus_n")
      await earn("cus_n", "order_1", 50) // 500
      await ledger.redeem({ merchantId: merchant, customerId: "cus_n", points: 500, key: "spent", occurredAt: at(1) })
      await ledger.reverseOrder({ merchantId: merchant, orderId: "order_1", eventKey: "refund:full", refundedTotal: 50, occurredAt: at(2) })
      expect((await ledger.summary(merchant, "cus_n")).balance).toBe(-500)
      await balanced("cus_n")
      await expect(ledger.redeem({ merchantId: merchant, customerId: "cus_n", points: 100, key: "more", occurredAt: at(3) })).rejects.toBeInstanceOf(InsufficientPoints)
      await earn("cus_n", "order_2", 70, at(3)) // +700
      const summary = await ledger.summary(merchant, "cus_n")
      expect(summary.balance).toBe(200)
      expect(summary.history[0]).toMatchObject({ kind: "earn", points: 700, remaining: 200 })
      await balanced("cus_n")
    })

    it("expires deterministically: soonest lots are spent first, each lot expires once, reruns change nothing", async () => {
      await member("cus_e")
      await earn("cus_e", "order_1", 10, at(0)) // 100, expires day 30
      await earn("cus_e", "order_2", 20, at(10)) // 200, expires day 40
      await ledger.redeem({ merchantId: merchant, customerId: "cus_e", points: 150, key: "spend", occurredAt: at(12) })
      // The day-30 lot went first: 0 left there, 150 left in the day-40 lot.
      expect((await ledger.summary(merchant, "cus_e")).expiring).toEqual({ points: 150, expires_at: at(40) })

      expect(await ledger.expireDue(at(29))).toBe(0)
      const firstRun = await Promise.all([ledger.expireDue(at(45)), ledger.expireDue(at(45)), ledger.expireDue(at(50))])
      expect(firstRun.reduce((a, b) => a + b, 0)).toBe(1)
      expect(await ledger.expireDue(at(400))).toBe(0)
      const summary = await ledger.summary(merchant, "cus_e")
      expect(summary.balance).toBe(0)
      // The expiry line is dated by the lot, not by when the job ran.
      expect(summary.history[0]).toMatchObject({ kind: "expiry", points: -150, occurred_at: at(40) })
      await balanced("cus_e")
    })

    it("keeps merchants apart", async () => {
      const other = `${merchant}_other`
      await ledger.saveProgram(program(other))
      await member("cus_m")
      await member("cus_m", other)
      await earn("cus_m", "order_1", 10)
      // The same order id at another merchant is a different grant.
      await earn("cus_m", "order_1", 40, at(0), other)
      expect((await ledger.summary(merchant, "cus_m")).balance).toBe(100)
      expect((await ledger.summary(other, "cus_m")).balance).toBe(400)
      await expect(ledger.redeem({ merchantId: merchant, customerId: "cus_m", points: 400, key: "x", occurredAt: at(1) })).rejects.toBeInstanceOf(InsufficientPoints)
      await ledger.cancelMembership(other, "cus_m", at(2))
      expect((await ledger.summary(merchant, "cus_m")).balance).toBe(100)
      expect((await ledger.summary(merchant, "cus_m")).membership.status).toBe("active")
    })

    it("cancels a membership: forfeits once, stops earning and redeeming, rejoining starts at zero", async () => {
      await member("cus_c")
      await earn("cus_c", "order_1", 30)
      const [first, second] = await Promise.all([ledger.cancelMembership(merchant, "cus_c", at(1)), ledger.cancelMembership(merchant, "cus_c", at(1))])
      expect(first.forfeited + second.forfeited).toBe(300)
      expect((await ledger.summary(merchant, "cus_c")).history.filter((e) => e.kind === "forfeit")).toHaveLength(1)
      expect(await earn("cus_c", "order_2", 30, at(2))).toEqual({ created: false, skipped: "not_a_member" })
      await expect(ledger.redeem({ merchantId: merchant, customerId: "cus_c", points: 100, key: "x", occurredAt: at(2) })).rejects.toBeInstanceOf(NotAMember)
      await ledger.enroll(merchant, "cus_c", at(3))
      // An order placed while cancelled still earns nothing after rejoining.
      expect(await earn("cus_c", "order_2", 30, at(2))).toEqual({ created: false, skipped: "not_a_member" })
      await earn("cus_c", "order_3", 10, at(4))
      expect((await ledger.summary(merchant, "cus_c")).balance).toBe(100)
      await ledger.cancelMembership(merchant, "cus_c", at(5))
      expect((await ledger.summary(merchant, "cus_c")).history.filter((e) => e.kind === "forfeit")).toHaveLength(2)
      await expect(ledger.cancelMembership(merchant, "cus_never", at(5))).rejects.toBeInstanceOf(NotAMember)
      await balanced("cus_c")
    })

    it("refuses a rule change without a new policy version and bad staff adjustments", async () => {
      await expect(ledger.saveProgram({ ...program(merchant), points_per_unit: 20 })).rejects.toThrow(/policy_version/)
      await ledger.saveProgram({ ...program(merchant), points_per_unit: 20, policy_version: "v2" })
      await member("cus_s")
      await expect(ledger.adjust({ merchantId: merchant, customerId: "cus_s", points: -1, key: "k1", note: null, occurredAt: at(0) })).rejects.toBeInstanceOf(InsufficientPoints)
      await ledger.adjust({ merchantId: merchant, customerId: "cus_s", points: 50, key: "k2", note: "sorry", occurredAt: at(0) })
      await ledger.adjust({ merchantId: merchant, customerId: "cus_s", points: 50, key: "k2", note: "sorry", occurredAt: at(0) })
      await expect(ledger.adjust({ merchantId: merchant, customerId: "cus_s", points: 60, key: "k2", note: null, occurredAt: at(0) })).rejects.toBeInstanceOf(LedgerConflict)
      expect((await ledger.summary(merchant, "cus_s")).balance).toBe(50)
      await balanced("cus_s")
    })

    describe("redeem workflow", () => {
      const issued: IssueStoreCredit[] = []
      let failNext = false

      beforeAll(() => {
        container.register(STORE_CREDIT_PORT, asValue({
          async issue(input: IssueStoreCredit) {
            if (failNext) {
              failNext = false
              throw new Error("store credit is down")
            }
            if (!issued.some((i) => i.idempotencyKey === input.idempotencyKey)) issued.push(input)
            return { reference: `credit_${input.idempotencyKey}` }
          },
        }))
      })

      it("debits points and issues store credit once per key", async () => {
        await member("cus_w")
        await earn("cus_w", "order_1", 100) // 1000
        const run = () => redeemLoyaltyPointsWorkflow(container).run({ input: { merchant_id: merchant, customer_id: "cus_w", points: 250, idempotency_key: "w1" } })
        const [a, b] = await Promise.all([run(), run()])
        expect(a.result.credit_cents).toBe(250)
        expect(b.result.reference).toBe(a.result.reference)
        expect(issued.filter((i) => i.idempotencyKey === `loyalty:${merchant}:w1`)).toEqual([
          { customerId: "cus_w", amount: 2.5, currencyCode: "usd", idempotencyKey: `loyalty:${merchant}:w1`, note: "Rewards: 250 points" },
        ])
        expect((await ledger.summary(merchant, "cus_w")).balance).toBe(750)
        await balanced("cus_w")
      })

      it("gives the points back when the credit cannot be issued, and the key cannot be reused", async () => {
        await member("cus_z")
        await earn("cus_z", "order_1", 100) // 1000
        failNext = true
        await expect(redeemLoyaltyPointsWorkflow(container).run({ input: { merchant_id: merchant, customer_id: "cus_z", points: 400, idempotency_key: "z1" } }))
          .rejects.toMatchObject({ message: "store credit is down" })
        const summary = await ledger.summary(merchant, "cus_z")
        expect(summary.balance).toBe(1000)
        expect(summary.history.map((e) => [e.kind, e.points])).toEqual([["release", 400], ["redeem", -400], ["earn", 1000]])
        await expect(redeemLoyaltyPointsWorkflow(container).run({ input: { merchant_id: merchant, customer_id: "cus_z", points: 400, idempotency_key: "z1" } }))
          .rejects.toMatchObject({ type: "conflict", message: expect.stringMatching(/cancelled/) })
        expect((await ledger.summary(merchant, "cus_z")).balance).toBe(1000)
        await expect(redeemLoyaltyPointsWorkflow(container).run({ input: { merchant_id: merchant, customer_id: "cus_z", points: 5000, idempotency_key: "z2" } }))
          .rejects.toMatchObject({ type: "not_allowed", message: expect.stringMatching(/not enough points/) })
        await balanced("cus_z")
      })
    })
  },
})
