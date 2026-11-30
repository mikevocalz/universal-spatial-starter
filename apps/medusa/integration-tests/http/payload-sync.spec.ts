// M1 done-when, against a real Medusa (medusaIntegrationTestRunner, its own
// throwaway database) and a real Payload over HTTP (packages/payload's
// sync-server.ts on a throwaway database), with no mocks of either:
//
// 1. Creating, editing and deleting a product, a variant and an option in
//    Medusa shows up in Payload.
// 2. Killing Payload partway through a full sync and starting it again leaves
//    no duplicates and no orphans, and a second full sync changes nothing.
// 3. All 50 catalog products are seeded and carry their photographs.
import { Modules } from "@medusajs/framework/utils"
import {
  createProductOptionsWorkflow,
  createProductsWorkflow,
  createProductVariantsWorkflow,
  deleteProductOptionsWorkflow,
  deleteProductsWorkflow,
  deleteProductVariantsWorkflow,
  updateProductOptionsWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
} from "@medusajs/medusa/core-flows"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"

import { syncAllProductsToPayload } from "../../src/payload-sync"
import { readCatalog, seedCatalog } from "../../src/scripts/seed-catalog"
import { seedStore } from "../../src/scripts/seed"
import { eventQueueDrained } from "../helpers"
import { eventually, HARNESS_PORT_RANGES, PayloadHarness } from "../payload/harness"

jest.setTimeout(600 * 1000)

const payload = new PayloadHarness(HARNESS_PORT_RANGES.payloadSync + (process.pid % 2000) * 2)
// Read by medusa-config.ts when the runner boots Medusa.
process.env.PAYLOAD_SERVER_URL = payload.serverUrl
process.env.PAYLOAD_API_KEY = payload.apiKey

type Doc = Record<string, unknown> & { id: number | string; medusaId?: string }
type Variant = { title: string; medusaId: string; optionValues: (number | string)[] }

const byMedusaId = async (collection: string, medusaId: string): Promise<Doc | undefined> =>
  (await payload.rest<{ docs: Doc[] }>(`/payload-api/${collection}?where[medusaId][equals]=${medusaId}&depth=0&draft=true`)).docs[0]

/** Every synced document's id and updatedAt, for "nothing changed" checks. */
async function snapshot(): Promise<string> {
  const rows = await Promise.all(["products", "product-options", "option-values"].map(async (c) => (await payload.all(c)).map((d) => `${c}:${String(d.id)}:${String(d.medusaId)}:${String(d.updatedAt)}`)))
  return rows.flat().sort().join("\n")
}

// Set per test: waits until every queued event has been delivered.
let drained: () => Promise<void> = async () => undefined

/** Waits until Payload stops changing (the subscribers have finished). */
async function settled(): Promise<string> {
  await drained()
  let previous = await snapshot()
  for (;;) {
    await new Promise((r) => setTimeout(r, 1500))
    const next = await snapshot()
    await drained()
    if (next === previous) return next
    previous = next
  }
}

medusaIntegrationTestRunner({
  env: {},
  testSuite: ({ api, getContainer }) => {
    beforeAll(async () => {
      await payload.createDatabase()
      await payload.startProxy()
    })
    afterAll(async () => {
      await payload.stop()
    })
    beforeEach(async () => {
      payload.setMode({ kind: "pass" })
      await payload.kill()
      await payload.start({ fresh: true })
      await seedStore(getContainer())
      drained = () => eventQueueDrained(getContainer())
    })

    /** Medusa's view of a product: its variants and option values, as Payload should mirror them. */
    async function medusaProduct(id: string) {
      const query = getContainer().resolve("query")
      const { data } = await query.graph({ entity: "product", fields: ["id", "handle", "metadata", "options.id", "options.title", "options.values.id", "variants.id", "variants.title", "variants.options.id"], filters: { id } })
      return data[0] as {
        id: string
        handle: string
        metadata: Record<string, unknown> | null
        options: { id: string; title: string; values: { id: string }[] }[]
        variants: { id: string; title: string; options: { id: string }[] }[]
      }
    }

    /** Checks Payload's document against Medusa's product, field by field. */
    async function expectMirrored(id: string): Promise<Doc> {
      const product = await medusaProduct(id)
      const doc = await byMedusaId("products", id)
      if (!doc) throw new Error(`no Payload document for ${id}`)
      expect(doc.handle).toBe(product.handle)
      expect(String(product.metadata?.payload_id)).toBe(String(doc.id))
      const values = new Map<string, string>()
      for (const option of product.options) {
        const optionDoc = await byMedusaId("product-options", option.id)
        expect(optionDoc?.title).toBe(option.title)
        for (const value of option.values) {
          const valueDoc = await byMedusaId("option-values", value.id)
          expect(String(valueDoc?.option)).toBe(String(optionDoc?.id))
          values.set(value.id, String(valueDoc!.id))
        }
      }
      expect((doc.options as unknown[]).map(String).sort()).toEqual(await Promise.all(product.options.map(async (o) => String((await byMedusaId("product-options", o.id))!.id))).then((ids) => ids.sort()))
      const order = (a: { medusaId: string }, b: { medusaId: string }) => a.medusaId.localeCompare(b.medusaId)
      expect((doc.variants as Variant[]).map((v) => ({ title: v.title, medusaId: v.medusaId, optionValues: v.optionValues.map(String).sort() })).sort(order)).toEqual(
        product.variants.map((v) => ({ title: v.title, medusaId: v.id, optionValues: v.options.map((o) => values.get(o.id)!).sort() })).sort(order),
      )
      return doc
    }

    it("refuses the full-sync route without an admin session", async () => {
      const response = await api.post("/admin/payload/sync", {}).catch((error: { response: { status: number } }) => error.response)
      expect(response.status).toBe(401)
    })

    it("mirrors product, variant and option creates, edits and deletes", async () => {
      const container = getContainer()
      const [profile] = await container.resolve(Modules.FULFILLMENT).listShippingProfiles({ type: "default" })

      // Create
      const { result } = await createProductsWorkflow(container).run({
        input: {
          products: [
            {
              title: "Test Sofa",
              // A catalog handle, so Payload's content seed can fill and publish it.
              handle: "arc-sofa",
              status: "published",
              shipping_profile_id: profile!.id,
              options: [{ title: "Material", values: ["ivory-boucle", "sage-wool", "charcoal-felt"] }],
              variants: [
                { title: "Ivory boucle", options: { Material: "ivory-boucle" }, prices: [{ currency_code: "usd", amount: 1200 }] },
                { title: "Sage wool", options: { Material: "sage-wool" }, prices: [{ currency_code: "usd", amount: 1200 }] },
              ],
            },
          ],
        },
      })
      const productId = result[0]!.id
      const created = await eventually(() => expectMirrored(productId))
      expect(created.title).toBe("Test Sofa")
      expect(created._status).toBe("draft")
      expect(created.designNote).toBeNull()

      // The content seed publishes it; then an editor leaves a draft.
      expect(await fetch(`http://127.0.0.1:${payload.payloadPort}/__test/seed-content`, { method: "POST" }).then((r) => r.json())).toMatchObject({ attached: 1 })
      const published = await payload.rest<{ docs: Doc[] }>(`/payload-api/products?where[medusaId][equals]=${productId}&depth=0`, { anonymous: true })
      expect(published.docs).toHaveLength(1)
      const liveNote = published.docs[0]!.designNote
      await fetch(`http://127.0.0.1:${payload.payloadPort}/payload-api/products/${created.id}?draft=true`, {
        method: "PATCH",
        headers: { Authorization: `service-accounts API-Key ${payload.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ designNote: "An editor's draft, not published." }),
      }).then((r) => expect(r.status).toBe(200))

      // Edit the product: the handle follows Medusa, the title stays Payload's,
      // the change is published and the editor's draft stays a draft.
      await updateProductsWorkflow(container).run({ input: { selector: { id: productId }, update: { handle: "test-sofa-two", title: "Renamed in Medusa" } } })
      await eventually(async () => {
        const doc = await expectMirrored(productId)
        expect(doc.handle).toBe("test-sofa-two")
        expect(doc.title).toBe("Test Sofa")
        expect(doc.designNote).toBe("An editor's draft, not published.")
        const live = (await payload.rest<{ docs: Doc[] }>(`/payload-api/products?where[medusaId][equals]=${productId}&depth=0`, { anonymous: true })).docs[0]!
        expect(live.handle).toBe("test-sofa-two")
        expect(live.designNote).toBe(liveNote)
      })

      // Rename the product's option.
      const option = (await medusaProduct(productId)).options[0]!
      await updateProductOptionsWorkflow(container).run({ input: { selector: { id: option.id }, update: { title: "Upholstery" } } })
      await eventually(async () => {
        await expectMirrored(productId)
        expect((await byMedusaId("product-options", option.id))?.title).toBe("Upholstery")
      })

      // Add a variant for the value no variant uses yet.
      const { result: added } = await createProductVariantsWorkflow(container).run({
        input: { product_variants: [{ product_id: productId, title: "Charcoal felt", options: { Upholstery: "charcoal-felt" }, prices: [{ currency_code: "usd", amount: 1200 }] }] },
      })
      await eventually(async () => {
        const doc = await expectMirrored(productId)
        expect((doc.variants as Variant[]).map((v) => v.title)).toContain("Charcoal felt")
      })

      // Edit a variant
      await updateProductVariantsWorkflow(container).run({ input: { selector: { id: added[0]!.id }, update: { title: "Charcoal wool felt" } } })
      await eventually(async () => {
        const doc = await expectMirrored(productId)
        expect((doc.variants as Variant[]).map((v) => v.title)).toContain("Charcoal wool felt")
      })

      // Delete a variant
      await deleteProductVariantsWorkflow(container).run({ input: { ids: [added[0]!.id] } })
      await eventually(async () => {
        const doc = await expectMirrored(productId)
        expect(doc.variants as Variant[]).toHaveLength(2)
      })

      // An option on its own: create, rename, delete.
      const { result: options } = await createProductOptionsWorkflow(container).run({ input: { product_options: [{ title: "Finish", values: ["matte", "gloss"] }] } })
      const finishId = options[0]!.id
      await eventually(async () => expect((await byMedusaId("product-options", finishId))?.title).toBe("Finish"))
      await updateProductOptionsWorkflow(container).run({ input: { selector: { id: finishId }, update: { title: "Surface finish" } } })
      await eventually(async () => expect((await byMedusaId("product-options", finishId))?.title).toBe("Surface finish"))
      const finishDoc = (await byMedusaId("product-options", finishId))!
      await deleteProductOptionsWorkflow(container).run({ input: { ids: [finishId] } })
      await eventually(async () => {
        expect(await byMedusaId("product-options", finishId)).toBeUndefined()
        const values = await payload.rest<{ totalDocs: number }>(`/payload-api/option-values?where[option][equals]=${finishDoc.id}&limit=0`)
        expect(values.totalDocs).toBe(0)
      })

      // Deleting a product keeps a shared option another product still uses.
      const { result: shared } = await createProductOptionsWorkflow(container).run({ input: { product_options: [{ title: "Leg finish", values: ["oak", "walnut"] }] } })
      const sharedId = shared[0]!.id
      const twoProducts = await createProductsWorkflow(container).run({
        input: {
          products: ["shared-one", "shared-two"].map((handle) => ({
            title: handle,
            handle,
            shipping_profile_id: profile!.id,
            options: [{ id: sharedId }],
            variants: [{ title: "Oak", options: { "Leg finish": "oak" }, prices: [{ currency_code: "usd", amount: 100 }] }],
          })),
        },
      })
      const [one, two] = twoProducts.result.map((p) => p.id)
      await eventually(async () => {
        await expectMirrored(one!)
        await expectMirrored(two!)
      })
      await deleteProductsWorkflow(container).run({ input: { ids: [one!] } })
      await eventually(async () => {
        expect(await byMedusaId("products", one!)).toBeUndefined()
        expect(await byMedusaId("product-options", sharedId)).toBeDefined()
        await expectMirrored(two!)
      })
      await deleteProductsWorkflow(container).run({ input: { ids: [two!] } })
      await deleteProductOptionsWorkflow(container).run({ input: { ids: [sharedId] } })

      // Delete the product: its document, its option and the option's values go.
      const productDoc = (await byMedusaId("products", productId))!
      await deleteProductsWorkflow(container).run({ input: { ids: [productId] } })
      await eventually(async () => {
        expect(await byMedusaId("products", productId)).toBeUndefined()
        expect(await byMedusaId("product-options", option.id)).toBeUndefined()
        expect((await payload.all("option-values")).length).toBe(0)
      })
      expect(productDoc.medusaId).toBe(productId)
    })

    it("survives Payload being killed mid-sync, then a second full sync changes nothing", async () => {
      const container = getContainer()
      const catalog = readCatalog().slice(0, 12)

      // Payload is down while the products are created, so every event fails.
      payload.setMode({ kind: "down" })
      await seedCatalog(container, catalog)
      await new Promise((r) => setTimeout(r, 2000))

      // Payload dies after 20 writes of the full sync.
      payload.setMode({ kind: "kill-after-writes", writes: 20 })
      const crashed = await syncAllProductsToPayload(container)
      expect(payload.running).toBe(false)
      expect(crashed.failed.length).toBeGreaterThan(0)

      // Restarted on the same database, without the fresh flag.
      payload.setMode({ kind: "pass" })
      await payload.start({ fresh: false })
      const partial = await payload.all("products")
      expect(partial.length).toBeLessThan(catalog.length)

      const recovered = await syncAllProductsToPayload(container)
      expect(recovered.failed).toEqual([])

      const query = container.resolve("query")
      const { data: products } = await query.graph({ entity: "product", fields: ["id", "options.id", "options.values.id"] })
      const medusaIds = (products as { id: string }[]).map((p) => p.id).sort()
      expect(medusaIds).toHaveLength(catalog.length)

      // No duplicates, no orphans: one document per Medusa record, and nothing else.
      const docs = await payload.all("products")
      expect(docs.map((d) => d.medusaId).sort()).toEqual(medusaIds)
      const optionIds = (products as { options: { id: string; values: { id: string }[] }[] }[]).flatMap((p) => p.options.map((o) => o.id)).sort()
      const valueIds = (products as { options: { values: { id: string }[] }[] }[]).flatMap((p) => p.options.flatMap((o) => o.values.map((v) => v.id))).sort()
      expect((await payload.all("product-options")).map((d) => d.medusaId).sort()).toEqual(optionIds)
      expect((await payload.all("option-values")).map((d) => d.medusaId).sort()).toEqual(valueIds)
      for (const id of medusaIds) await expectMirrored(id)

      // Idempotent: the full sync again writes nothing, in Payload or in Medusa.
      const before = await settled()
      const medusaBefore = JSON.stringify((await query.graph({ entity: "product", fields: ["id", "updated_at", "metadata"] })).data)
      const again = await syncAllProductsToPayload(container)
      expect(again).toMatchObject({ created: 0, updated: 0, deleted: 0, failed: [] })
      expect(await settled()).toBe(before)
      expect(JSON.stringify((await query.graph({ entity: "product", fields: ["id", "updated_at", "metadata"] })).data)).toBe(medusaBefore)
    })

    it("seeds all 50 catalog products, and the content seed gives each its photographs", async () => {
      const container = getContainer()
      const catalog = readCatalog()
      expect(catalog).toHaveLength(50)
      const first = await seedCatalog(container)
      expect(first).toEqual({ created: 50, skipped: 0 })
      expect(await seedCatalog(container)).toEqual({ created: 0, skipped: 50 })

      // The subscribers have synced each product; the full sync finds nothing left.
      await settled()
      const report = await syncAllProductsToPayload(container)
      expect(report).toEqual({ products: 50, created: 0, updated: 0, deleted: 0, failed: [] })

      // Prices in Medusa's main unit, stock at the warehouse.
      const query = container.resolve("query")
      const { data: variants } = await query.graph({ entity: "product_variant", fields: ["id", "product.handle", "prices.amount", "inventory_items.inventory.location_levels.stocked_quantity"] })
      const arc = catalog.find((p) => p.slug === "arc-sofa")!
      const arcVariant = (variants as unknown as { product: { handle: string }; prices: { amount: number }[] }[]).find((v) => v.product.handle === "arc-sofa")!
      expect(arcVariant.prices[0]!.amount).toBe(arc.priceFromUSDCents / 100)
      expect(variants).toHaveLength(catalog.reduce((n, p) => n + p.materialOptions.length, 0))

      const seeded = await fetch(`http://127.0.0.1:${payload.payloadPort}/__test/seed-content`, { method: "POST" }).then((r) => r.json())
      expect(seeded).toMatchObject({ products: 0, attached: 50, waiting: 0 })

      // What an anonymous visitor reads: 50 published products, each with photographs and copy.
      const published = await payload.rest<{ docs: Doc[]; totalDocs: number }>("/payload-api/products?where[_status][equals]=published&limit=100&depth=1", { anonymous: true })
      expect(published.totalDocs).toBe(50)
      for (const doc of published.docs) {
        const seed = catalog.find((p) => p.slug === doc.handle) as (typeof catalog)[number] & { designNote: string }
        expect(doc.designNote).toBe(seed.designNote)
        expect((doc.gallery as { image: { url?: string } }[]).length).toBeGreaterThanOrEqual(1)
        for (const row of doc.gallery as { image: { url?: string } }[]) expect(row.image.url).toBeTruthy()
        expect((doc.variants as Variant[]).map((v) => v.title).length).toBe(seed.materialOptions.length)
      }

      // Two photographs each, except the six whose second original is held
      // back (docs/SOURCE_PROVENANCE.md).
      expect(published.docs.filter((d) => (d.gallery as unknown[]).length === 2)).toHaveLength(44)

      // Query returns the content through the read-only link.
      const { data: linked } = await query.graph({ entity: "product", fields: ["id", "handle", "payload_product.*"], filters: { handle: "arc-sofa" } })
      expect((linked[0] as { payload_product?: { handle?: string } }).payload_product?.handle).toBe("arc-sofa")

      // The content seed again changes nothing.
      const before = await snapshot()
      expect(await fetch(`http://127.0.0.1:${payload.payloadPort}/__test/seed-content`, { method: "POST" }).then((r) => r.json())).toMatchObject({ media: 0, attached: 0 })
      expect(await snapshot()).toBe(before)
    })
  },
})
