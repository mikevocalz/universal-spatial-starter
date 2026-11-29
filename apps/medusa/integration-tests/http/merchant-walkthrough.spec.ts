// M3 done-when, as a scripted walkthrough over HTTP: a merchant adds a
// product in Medusa Admin, follows the widget's link into Payload, adds the
// copy, a photograph and a 3D model there, and the finished product page
// data comes back from Medusa's Store API. On the way it checks the data
// behind both admin screens:
//
// - the Medusa product widget (GET /admin/payload/products/:id) at each step,
// - the Payload product panel (GET /payload-api/products/:id/commerce): live
//   price and stock read from this Medusa with the web channel's key,
// - the Medusa "Payload" settings page (GET and POST /admin/payload/sync):
//   the sync action and its stored last result.
//
// Real Medusa (medusaIntegrationTestRunner) and real Payload over HTTP
// (packages/payload's sync-server.ts), no mocks of either. No Redis: Medusa
// runs its in-memory defaults here.
import { readFileSync } from "node:fs"
import path from "node:path"

import { generateJwtToken, Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { readSyncRun } from "../../src/payload-sync-status"
import { seedStore, type SeedResult } from "../../src/scripts/seed"
import { glbFixture } from "../payload/glb-fixture"
import { eventually, HARNESS_PORT_RANGES, PayloadHarness, type StaffSession } from "../payload/harness"

jest.setTimeout(600 * 1000)

const payload = new PayloadHarness(HARNESS_PORT_RANGES.merchantWalkthrough + (process.pid % 2000) * 2)
process.env.PAYLOAD_SERVER_URL = payload.serverUrl
process.env.PAYLOAD_API_KEY = payload.apiKey

// A catalog photograph from the repo stands in for the merchant's own.
const PHOTO = path.resolve(__dirname, "../../../../packages/assets/images/products/terra-dining-table-packshot-960.webp")

type Content = {
  state: string
  document_id?: string
  published?: boolean
  copy_present?: boolean
  gallery_count?: number
  model?: { state: string; id: string | null }
  links?: { document: string; model: string }
}

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    let seeded: SeedResult
    let admin: { headers: Record<string, string> }
    let merchandiser: StaffSession

    beforeAll(async () => {
      const container = getContainer()
      seeded = await seedStore(container)
      const user = await container.resolve(Modules.USER).createUsers({ email: "merchant@atelier.test" })
      const identity = await container.resolve(Modules.AUTH).createAuthIdentities({
        provider_identities: [{ provider: "emailpass", entity_id: "merchant@atelier.test" }],
        app_metadata: { user_id: user.id },
      })
      const { jwtSecret } = container.resolve("configModule").projectConfig.http
      const token = generateJwtToken(
        { actor_id: user.id, actor_type: "user", auth_identity_id: identity.id, app_metadata: { user_id: user.id } },
        { secret: jwtSecret, expiresIn: "1h" },
      )
      admin = { headers: { authorization: `Bearer ${token}` } }

      // Payload reads this Medusa's Store API for the price and stock panel.
      process.env.MEDUSA_BACKEND_URL = api.defaults.baseURL as string
      process.env.MEDUSA_PUBLISHABLE_KEY = seeded.publishableKeys.web
      await payload.createDatabase()
      await payload.startProxy()
      await payload.start({ fresh: true })
      merchandiser = await payload.staffSession("merchandiser@atelier.test", "merchandiser")
    })
    afterAll(async () => {
      await payload.stop()
    })

    const widget = async (productId: string): Promise<Content> =>
      (await api.get(`/admin/payload/products/${productId}`, admin)).data.content

    it("takes a product from Medusa Admin to a finished product page in Payload", async () => {
      // 1. Medusa Admin: the merchant creates and publishes the product, with a price and stock.
      const [profile] = await getContainer().resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          {
            title: "Halden side table",
            handle: "halden-side-table",
            status: "published",
            shipping_profile_id: profile!.id,
            options: [{ title: "Finish", values: ["Smoked oak"] }],
            variants: [{ title: "Smoked oak", sku: "HALDEN-OAK", manage_inventory: true, options: { Finish: "Smoked oak" }, prices: [{ currency_code: "usd", amount: 640 }] }],
            sales_channels: [{ id: seeded.salesChannels.web }],
          },
          admin,
        )
      ).data.product
      const variantId = product.variants[0].id as string
      const variant = (await api.get(`/admin/products/${product.id}/variants/${variantId}?fields=*inventory_items`, admin)).data.variant
      await api.post(
        `/admin/inventory-items/${variant.inventory_items[0].inventory_item_id}/location-levels`,
        { location_id: seeded.stockLocationId, stocked_quantity: 7 },
        admin,
      )

      // 2. The widget on the product page: synced, nothing written yet, links into Payload.
      const fresh = await eventually(async () => {
        const content = await widget(product.id)
        if (content.state !== "synced") throw new Error(`widget says ${content.state}`)
        return content
      })
      expect(fresh).toMatchObject({ published: false, copy_present: false, gallery_count: 0, model: { state: "missing", id: null } })
      const adminOrigin = new URL(payload.serverUrl).origin
      expect(fresh.links!.document).toBe(`${adminOrigin}/admin/collections/products/${fresh.document_id}`)
      // No model yet: the model link opens the product document, where one is picked.
      expect(fresh.links!.model).toBe(fresh.links!.document)

      // 3. The merchant follows the link. The Payload panel shows Medusa's live price and stock.
      const documentId = new URL(fresh.links!.document).pathname.split("/").pop()!
      const commerce = await merchandiser.call(`/payload-api/products/${documentId}/commerce`)
      expect(commerce.status).toBe(200)
      const live = await commerce.json()
      expect(live.state).toBe("live")
      expect(live.medusa_admin_url).toBe(`${api.defaults.baseURL}/app/products/${product.id}`)
      expect(live.variants).toEqual([
        { id: variantId, title: "Smoked oak", sku: "HALDEN-OAK", prices: [{ region: "United States", currency_code: "usd", amount: 640 }], inventory_quantity: 7, allow_backorder: false },
      ])
      // Payload stores neither: the document has no price or stock field.
      const raw = await (await merchandiser.call(`/payload-api/products/${documentId}?draft=true&depth=0`)).json()
      expect(JSON.stringify(raw)).not.toMatch(/"(price|amount|inventory_quantity|stock)"/)

      // 4. In Payload: a photograph, then the copy, published.
      const photo = new FormData()
      photo.append("file", new Blob([new Uint8Array(readFileSync(PHOTO))], { type: "image/webp" }), "halden.webp")
      photo.append("_payload", JSON.stringify({ alt: "Halden side table in smoked oak" }))
      const media = await merchandiser.call("/payload-api/media", { form: photo })
      expect(media.status).toBe(201)
      const mediaId = (await media.json()).doc.id
      const published = await merchandiser.call(`/payload-api/products/${documentId}`, {
        method: "PATCH",
        json: {
          category: "living",
          designNote: "A low table in smoked oak that sits beside a sofa arm.",
          dimensionsMm: { width: 450, depth: 450, height: 520 },
          gallery: [{ image: mediaId }],
          _status: "published",
        },
      })
      expect(published.status).toBe(200)
      expect(await widget(product.id)).toMatchObject({ published: true, copy_present: true, gallery_count: 1, model: { state: "missing" } })

      // 5. The 3D model: uploaded, assigned, then in review until approved.
      const glb = new FormData()
      glb.append("file", new Blob([new Uint8Array(glbFixture({ sizeM: [0.45, 0.52, 0.45], materials: ["Oak"] }))], { type: "model/gltf-binary" }), "halden.glb")
      glb.append("_payload", JSON.stringify({ title: "Halden side table" }))
      const upload = await merchandiser.call("/payload-api/spatial-models", { form: glb })
      expect(upload.status).toBe(201)
      const modelDocId = (await upload.json()).doc.id as number
      const modelId = String(modelDocId)
      const assigned = await merchandiser.call(`/payload-api/products/${documentId}`, { method: "PATCH", json: { spatialModel: modelDocId, _status: "published" } })
      expect([assigned.status, assigned.status === 200 ? "" : await assigned.text()]).toEqual([200, ""])
      const inReview = await widget(product.id)
      expect(inReview.model).toEqual({ state: "in-review", id: modelId, title: "Halden side table" })
      expect(inReview.links!.model).toBe(`${adminOrigin}/admin/collections/spatial-models/${modelId}`)

      expect((await merchandiser.call(`/payload-api/spatial-models/${modelId}`, { method: "PATCH", json: { status: "approved" } })).status).toBe(200)
      expect((await widget(product.id)).model!.state).toBe("approved")

      // 6. The finished product page: Medusa's Store API carries Payload's content.
      const store = { headers: { "x-publishable-api-key": seeded.publishableKeys.web } }
      const page = (await api.get(`/store/products/${product.id}?region_id=${seeded.regionId}&fields=*payload_product,*variants.calculated_price`, store)).data.product
      expect(page.variants[0].calculated_price.calculated_amount).toBe(640)
      expect(page.payload_product.designNote).toBe("A low table in smoked oak that sits beside a sofa arm.")
      expect(page.payload_product.gallery).toHaveLength(1)
      expect(String(page.payload_product.spatialModel.id)).toBe(modelId)
      expect(page.payload_product.spatialModel.status).toBe("approved")
    })

    it("shows a draft Medusa product as not on sale in the Payload panel", async () => {
      const [profile] = await getContainer().resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      const product = (
        await api.post(
          "/admin/products",
          { title: "Draft stool", status: "draft", shipping_profile_id: profile!.id, options: [{ title: "Finish", values: ["Ash"] }], variants: [{ title: "Ash", options: { Finish: "Ash" }, prices: [{ currency_code: "usd", amount: 200 }] }], sales_channels: [{ id: seeded.salesChannels.web }] },
          admin,
        )
      ).data.product
      const content = await eventually(async () => {
        const c = await widget(product.id)
        if (c.state !== "synced") throw new Error(c.state)
        return c
      })
      const answer = await (await merchandiser.call(`/payload-api/products/${content.document_id}/commerce`)).json()
      expect(answer).toEqual({ state: "not_on_sale", medusa_admin_url: `${api.defaults.baseURL}/app/products/${product.id}` })
    })

    it("refuses the panel's endpoint to anyone who is not staff", async () => {
      const { docs } = await payload.rest<{ docs: { id: number }[] }>("/payload-api/products?limit=1&depth=0&draft=true")
      const anonymous = await fetch(`http://127.0.0.1:${payload.payloadPort}/payload-api/products/${docs[0]!.id}/commerce`)
      expect(anonymous.status).toBe(403)
      const customer = await payload.staffSession("shopper@atelier.test", "customer")
      expect((await customer.call(`/payload-api/products/${docs[0]!.id}/commerce`)).status).toBe(403)
    })

    it("refuses the widget and settings routes without an admin session", async () => {
      for (const path of ["/admin/payload/sync", "/admin/payload/products/prod_x"]) {
        const response = await api.get(path).catch((error: { response: { status: number } }) => error.response)
        expect(response.status).toBe(401)
      }
    })

    it("says when Payload cannot be reached instead of calling the content missing", async () => {
      payload.setMode({ kind: "down" })
      try {
        const response = await api.get("/admin/payload/products/prod_unreachable", admin).catch((error: { response: { status: number; data: unknown } }) => error.response)
        expect(response.status).toBe(502)
        expect(response.data).toEqual({ message: "Payload did not answer. Try again in a minute." })
      } finally {
        payload.setMode({ kind: "pass" })
      }
    })

    it("runs the full sync from the settings page and keeps its last result", async () => {
      expect((await api.get("/admin/payload/sync", admin)).data).toEqual({ configured: true, last_run: null })
      // Medusa's database is restored before each test and Payload's is not,
      // so the run also prunes documents earlier tests left behind.
      const [profile] = await getContainer().resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })
      await api.post(
        "/admin/products",
        { title: "Sync bench", status: "published", shipping_profile_id: profile!.id, options: [{ title: "Finish", values: ["Ash"] }], variants: [{ title: "Ash", options: { Finish: "Ash" }, prices: [{ currency_code: "usd", amount: 300 }] }] },
        admin,
      )

      const started = await api.post("/admin/payload/sync", {}, admin)
      expect(started.status).toBe(202)
      expect(started.data.last_run.state).toBe("running")

      const done = await eventually(async () => {
        const { last_run } = (await api.get("/admin/payload/sync", admin)).data
        if (last_run.state === "running") throw new Error("still running")
        return last_run
      }, 120_000)
      const products = (await api.get("/admin/products?limit=1&fields=id", admin)).data.count
      expect(products).toBe(1)
      expect(done).toMatchObject({ state: "succeeded", error: null, report: { products: 1, failed: [] } })
      expect(Date.parse(done.finished_at)).toBeGreaterThanOrEqual(Date.parse(done.started_at))
      // Stored by Medusa, in the store's metadata, beside whatever else is there.
      expect(await readSyncRun(getContainer())).toEqual(done)

      // With Payload down, every product fails, and the page lists them.
      payload.setMode({ kind: "down" })
      try {
        await api.post("/admin/payload/sync", {}, admin)
        const failed = await eventually(async () => {
          const { last_run } = (await api.get("/admin/payload/sync", admin)).data
          if (last_run.state === "running") throw new Error("still running")
          return last_run
        }, 180_000)
        expect(failed.state).toBe("failed")
        expect(failed.report.failed).toHaveLength(products)
      } finally {
        payload.setMode({ kind: "pass" })
      }
    })

    it("refuses a second sync while one is running", async () => {
      const store = (await getContainer().resolve(Modules.STORE).listStores({}))[0]!
      await getContainer().resolve(Modules.STORE).updateStores(store.id, {
        metadata: { ...(store.metadata ?? {}), payload_sync: { state: "running", started_at: new Date().toISOString(), finished_at: null, report: null, error: null } },
      })
      const response = await api.post("/admin/payload/sync", {}, admin).catch((error: { response: { status: number } }) => error.response)
      expect(response.status).toBe(409)
    })
  },
})
