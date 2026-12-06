// Verify the actual Stripe SDK's request and cursor encoding against loopback.
// The generated key is fake, and the only reachable Stripe endpoint is this test server.
import assert from "node:assert/strict"
import { createServer, type IncomingMessage, type ServerResponse } from "node:http"
import type { AddressInfo } from "node:net"
import Stripe from "stripe"

import StripeTaxProvider from "../modules/stripe-tax/service"

const ITEMS = ["cali_1", "cali_2", "cali_3"].map((id) => ({
  line_item: { id, product_id: "prod_1", quantity: 1, unit_price: 100, currency_code: "usd" },
  rates: [],
}))
const ADDRESS = { address: { country_code: "us", postal_code: "10001" } }
const line = (n: number) => ({ id: `tax_li_${n}`, reference: `cali_${n}`, tax_breakdown: [{ tax_rate_details: { percentage_decimal: String(n) } }] })
const page = (data: ReturnType<typeof line>[], has_more: boolean) => ({ object: "list", data, has_more, url: "/v1/tax/calculations/taxcalc_local/line_items" })

async function withStripe(
  respond: (request: IncomingMessage, res: ServerResponse) => void,
  run: (provider: StripeTaxProvider) => Promise<void>,
) {
  const server = createServer(respond)
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject)
    server.listen(0, "127.0.0.1", resolve)
  })
  try {
    const key = "sk_" + "test_loopback_only"
    const port = (server.address() as AddressInfo).port
    const sdk = new Stripe(key, { host: "127.0.0.1", port, protocol: "http", maxNetworkRetries: 0, timeout: 2_000 })
    const provider = new StripeTaxProvider({}, { apiKey: key })
    Object.defineProperty(provider, "stripe", { value: sdk })
    await run(provider)
  } finally {
    server.closeAllConnections()
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()))
  }
}

function json(res: ServerResponse, data: unknown) {
  res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(data))
}

describe("Stripe Tax loopback via the installed SDK", () => {
  it("reads the remaining line items using the cursor of the expanded page", async () => {
    const requests: { method?: string | undefined; url?: string | undefined; body: string }[] = []
    await withStripe((req, res) => {
      const row = { method: req.method, url: req.url, body: "" }
      requests.push(row)
      req.on("data", (chunk: Buffer) => { row.body += chunk.toString() })
      req.on("end", () => {
        const request = new URL(req.url!, "http://127.0.0.1")
        if (req.method === "POST") return json(res, { id: "taxcalc_local", line_items: page([line(1)], true) })
        if (request.searchParams.get("starting_after") === "tax_li_1") return json(res, page([line(2)], true))
        return json(res, page([line(3)], false))
      })
    }, async (provider) => {
      const rates = await provider.getTaxLines(ITEMS, [], ADDRESS)
      assert.deepEqual(rates.map((rate) => rate.rate), [1, 2, 3])
    })
    assert.equal(requests.length, 3)
    assert.equal(requests[0]!.url, "/v1/tax/calculations")
    const sent = new URLSearchParams(requests[0]!.body)
    assert.equal(sent.get("expand[0]"), "line_items")
    assert.equal(sent.get("line_items[2][reference]"), "cali_3")
    for (let i = 1; i <= 2; i++) {
      assert.equal(requests[i]!.method, "GET")
      const request = new URL(requests[i]!.url!, "http://127.0.0.1")
      assert.equal(request.pathname, "/v1/tax/calculations/taxcalc_local/line_items")
      assert.equal(request.searchParams.get("starting_after"), `tax_li_${i}`)
      assert.equal(request.searchParams.get("limit"), "100")
    }
  })

  it("does not fetch another page when the initial result is complete", async () => {
    const methods: (string | undefined)[] = []
    await withStripe((req, res) => {
      methods.push(req.method)
      req.resume()
      json(res, { id: "taxcalc_local", line_items: page([line(1), line(2), line(3)], false) })
    }, async (provider) => {
      assert.equal((await provider.getTaxLines(ITEMS, [], ADDRESS)).length, 3)
    })
    assert.deepEqual(methods, ["POST"])
  })

  it("fails closed when the last page is valid but still leaves a cart line out", async () => {
    const methods: (string | undefined)[] = []
    await withStripe((req, res) => {
      methods.push(req.method)
      req.resume()
      json(res, req.method === "POST"
        ? { id: "taxcalc_local", line_items: page([line(1)], true) }
        : page([line(2)], false))
    }, async (provider) => {
      await assert.rejects(provider.getTaxLines(ITEMS, [], ADDRESS), /Stripe Tax returned no line for cali_3/)
    })
    assert.deepEqual(methods, ["POST", "GET"])
  })

  it("fails closed on a malformed repeated page rather than looping or guessing tax", async () => {
    let requests = 0
    await withStripe((req, res) => {
      requests++
      req.resume()
      const lines = page([line(1)], true)
      json(res, req.method === "POST" ? { id: "taxcalc_local", line_items: lines } : lines)
    }, async (provider) => {
      await assert.rejects(provider.getTaxLines(ITEMS, [], ADDRESS), /Stripe Tax returned an invalid or repeated line page/)
    })
    assert.equal(requests, 2)
  })
})
