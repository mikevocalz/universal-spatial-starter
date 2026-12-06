import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { GET, POST } from "../route"

function fixture(channels: string[] = ["channel_a"], failure = false) {
  const search = jest.fn(async (_request: unknown) => {
    if (failure) throw Error("private provider detail")
    return { hits: ["visible", "wrong_channel", "draft", "hidden_category", "visible"].map((id) => ({ id })) }
  })
  const categories = [{ id: "living", is_active: true, is_internal: false }]
  const live = { status: "published", sales_channels: [{ id: "channel_a" }], categories }
  const graph = jest.fn(async () => ({
    data: [
      { ...live, id: "visible" },
      { ...live, id: "wrong_channel", sales_channels: [{ id: "channel_b" }] },
      { ...live, id: "draft", status: "draft" },
      { ...live, id: "hidden_category", categories: [{ ...categories[0], is_internal: true }] },
    ],
  }))
  const resolve = jest.fn((name: string) => {
    if (name === Modules.SEARCH) return { search }
    if (name === ContainerRegistrationKeys.QUERY) return { graph }
    throw Error("Unexpected dependency")
  })
  const response = {
    setHeader: jest.fn(),
    status: jest.fn(),
    json: jest.fn(),
  }
  response.status.mockReturnValue(response)
  const req = {
    body: { q: " chair ", offset: 12, sort: "name-asc", categoryId: "living" },
    publishable_key_context: { sales_channel_ids: channels },
    socket: { remoteAddress: "127.0.0.1" },
    scope: { resolve },
  }
  return {
    req,
    search,
    graph,
    resolve,
    response,
    get: () => GET(req as unknown as Parameters<typeof GET>[0], response as unknown as Parameters<typeof GET>[1]),
    post: () => POST(req as unknown as Parameters<typeof POST>[0], response as unknown as Parameters<typeof POST>[1]),
  }
}

const originalMode = process.env.CATALOG_SEARCH_MODE
afterEach(() => {
  if (originalMode === undefined) delete process.env.CATALOG_SEARCH_MODE
  else process.env.CATALOG_SEARCH_MODE = originalMode
})

it("uses the configured PostgreSQL index without relaxing catalog visibility", async () => {
  process.env.CATALOG_SEARCH_MODE = "postgres"
  const f = fixture(["channel_a", "channel_a"])
  await f.get()
  expect(f.response.json).toHaveBeenCalledWith({ mode: "postgres" })
  await f.post()
  expect(f.response.setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store")
  expect(f.search).toHaveBeenCalledWith({
    entity: "starters_catalog",
    fields: ["id"],
    filters: { q: "chair", status: "published", sales_channel_ids: ["channel_a"], category_ids: "living" },
    pagination: { skip: 12, take: 12, order: { title: "ASC", id: "ASC" } },
    search_options: { count: "none" },
  })
  expect(f.graph).toHaveBeenCalledTimes(1)
  expect(f.response.json).toHaveBeenCalledWith({ ids: ["visible"], nextOffset: null, mode: "postgres" })
})

it("rejects malformed queries and missing publishable-key channel scope", async () => {
  process.env.CATALOG_SEARCH_MODE = "postgres"
  const anonymous = fixture([])
  const malformed = fixture()
  malformed.req.body.q = "x"
  for (const f of [anonymous, malformed]) {
    await f.post()
    expect(f.response.status).toHaveBeenCalledWith(400)
    expect(f.resolve).not.toHaveBeenCalled()
  }
})

it("keeps off disabled and never switches engines on a Meilisearch failure", async () => {
  delete process.env.CATALOG_SEARCH_MODE
  const off = fixture()
  await off.post()
  expect(off.response.status).toHaveBeenCalledWith(503)
  expect(off.resolve).not.toHaveBeenCalled()

  process.env.CATALOG_SEARCH_MODE = "meilisearch"
  const unavailable = fixture(["channel_a"], true)
  await unavailable.post()
  expect(unavailable.response.status).toHaveBeenCalledWith(503)
  expect(unavailable.response.json).toHaveBeenCalledWith({ message: "Catalog search is temporarily unavailable" })
  expect(unavailable.resolve).toHaveBeenCalledTimes(2)
  expect(unavailable.search).toHaveBeenCalledTimes(1)
  expect(unavailable.graph).not.toHaveBeenCalled()
})
