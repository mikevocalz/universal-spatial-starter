import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { generateJwtToken, Modules } from "@medusajs/framework/utils"

import { seedStore } from "../../src/scripts/seed"

jest.setTimeout(180_000)

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    it("returns only the signed-in customer's approval, and reads current Medusa membership on every request", async () => {
      const previous = process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID
      try {
        const container = getContainer()
        const seeded = await seedStore(container)
        const customers = container.resolve(Modules.CUSTOMER)
        const auth = container.resolve(Modules.AUTH)
        const { jwtSecret } = container.resolve("configModule").projectConfig.http
        const applicant = await customers.createCustomers({ email: "applicant@atelier.test", has_account: true })
        const approved = await customers.createCustomers({ email: "approved@atelier.test", has_account: true })
        const group = await customers.createCustomerGroups({ name: "Approved wholesale buyers" })
        const unrelated = await customers.createCustomerGroups({ name: "Other customer benefits" })
        await customers.addCustomerToGroup({ customer_id: approved.id, customer_group_id: group.id })
        await customers.addCustomerToGroup({ customer_id: applicant.id, customer_group_id: unrelated.id })

        const path = "/store/identity/business"
        const headers = { "x-publishable-api-key": seeded.publishableKeys.web }
        const buyerHeaders = async (id: string) => {
          const identity = await auth.createAuthIdentities({
            provider_identities: [{ provider: "better-auth", entity_id: id }],
            app_metadata: { customer_id: id },
          })
          const token = generateJwtToken({
            actor_id: id, actor_type: "customer", auth_identity_id: identity.id, app_metadata: { customer_id: id },
          }, { secret: jwtSecret as string, expiresIn: "1h" })
          return { ...headers, authorization: `Bearer ${token}` }
        }
        const approvedHeaders = await buyerHeaders(approved.id)
        const applicantHeaders = await buyerHeaders(applicant.id)

        delete process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID
        expect((await api.get(path, { headers: approvedHeaders })).data).toEqual({ enabled: false, approved: false })

        process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID = group.id
        const guest = await api.get(path, { headers, validateStatus: () => true })
        expect(guest.status).toBe(401)
        expect((await api.get(path, { headers: applicantHeaders })).data).toEqual({ enabled: true, approved: false })
        const member = await api.get(path, { headers: approvedHeaders })
        expect(member.data).toEqual({ enabled: true, approved: true })
        expect(member.headers["cache-control"]).toBe("no-store")

        await customers.removeCustomerFromGroup({ customer_id: approved.id, customer_group_id: group.id })
        expect((await api.get(path, { headers: approvedHeaders })).data).toEqual({ enabled: true, approved: false })
      } finally {
        if (previous === undefined) delete process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID
        else process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID = previous
      }
    })
  },
})
