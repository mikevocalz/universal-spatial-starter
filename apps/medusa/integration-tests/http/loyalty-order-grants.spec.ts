import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { loyaltyOrderGrants } from "../../src/loyalty/medusa"
import { OrderGrantConflict } from "../../src/loyalty/order-grants"
import migrate from "../../src/migration-scripts/loyalty-order-grant"

jest.setTimeout(180_000)

const grant = { merchant_id: "merchant_a", customer_id: "customer_a", order_id: "order_a", policy_version: "fixture_v1", points: 8 }

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ getContainer }) => {
    it("records only one grant across concurrent retries and keeps account history isolated", async () => {
      const container = getContainer()
      await migrate({ container })
      await migrate({ container })
      const ledger = loyaltyOrderGrants(container)
      const attempts = await Promise.all(Array.from({ length: 12 }, () => ledger.record(grant)))
      expect(attempts.filter((attempt) => attempt.created)).toHaveLength(1)
      expect(attempts.every((attempt) => attempt.grant.points === 8)).toBe(true)
      expect(await ledger.recent(grant.merchant_id, grant.customer_id)).toHaveLength(1)

      await expect(ledger.record({ ...grant, points: 9 })).rejects.toBeInstanceOf(OrderGrantConflict)
      await expect(ledger.record({ ...grant, policy_version: "fixture_v2" })).rejects.toBeInstanceOf(OrderGrantConflict)
      await expect(ledger.record({ ...grant, customer_id: "different_customer" })).rejects.toBeInstanceOf(OrderGrantConflict)
      expect(await ledger.recent(grant.merchant_id, "different_customer")).toEqual([])
      expect(await ledger.recent("other_merchant", grant.customer_id)).toEqual([])

      await ledger.record({ ...grant, order_id: "order_b", customer_id: "different_customer" })
      await ledger.record({ ...grant, merchant_id: "other_merchant", points: 12 })
      expect((await ledger.recent(grant.merchant_id, grant.customer_id)).map((row) => row.points)).toEqual([8])
      expect((await ledger.recent("other_merchant", grant.customer_id)).map((row) => row.points)).toEqual([12])
    })

    it("rejects invalid grants before storage", async () => {
      const ledger = loyaltyOrderGrants(getContainer())
      for (const points of [0, -1, 0.25, Infinity, NaN, 2147483648]) {
        await expect(ledger.record({ ...grant, points })).rejects.toBeInstanceOf(TypeError)
      }
      await expect(ledger.record({ ...grant, merchant_id: " " })).rejects.toBeInstanceOf(TypeError)
      await expect(ledger.recent(grant.merchant_id, "")).rejects.toBeInstanceOf(TypeError)
    })
  },
})
