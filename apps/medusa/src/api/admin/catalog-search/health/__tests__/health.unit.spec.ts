import { GET } from "../route"

const keys = {
  CATALOG_SEARCH_PREFIX: "fixture",
  MEILISEARCH_ORIGIN: "https://public.test",
  MEILISEARCH_QUERY_KEY: "public-read",
  MEILISEARCH_WRITE_KEY: "public-write",
  MEILISEARCH_STAFF_ORIGIN: "https://staff.test",
  MEILISEARCH_STAFF_QUERY_KEY: "staff-read",
  MEILISEARCH_STAFF_WRITE_KEY: "staff-write",
}

function fixture(search: (input: {entity: string}) => Promise<unknown> = async () => ({ hits: [] })) {
  const probe = jest.fn(search)
  const response = { setHeader: jest.fn(), json: jest.fn() }
  const resolve = jest.fn(() => ({ search: probe }))
  return {
    probe, resolve, response,
    get: () => GET({ scope: { resolve } } as unknown as Parameters<typeof GET>[0], response as unknown as Parameters<typeof GET>[1]),
  }
}

afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers() })

it("does not touch an index when disabled or misconfigured", async () => {
  for (const mode of ["off", "typo"] as const) {
    const restore = jest.replaceProperty(process, "env", { CATALOG_SEARCH_MODE: mode })
    const f = fixture()
    await f.get()
    expect(f.resolve).not.toHaveBeenCalled()
    expect(f.response.setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store")
    const state = mode === "off" ? "disabled" : "invalid"
    expect(f.response.json).toHaveBeenCalledWith({ mode: mode === "off" ? mode : "invalid", storefront: state, pos: state })
    restore.restore()
  }
})

it("reports isolated results with no data, diagnostics payload, or fallback", async () => {
  jest.replaceProperty(process, "env", { CATALOG_SEARCH_MODE: "meilisearch", ...keys })
  const f = fixture(async ({ entity }) => {
    if (entity === "starters_staff_variants") throw Error("provider host and credential")
    return { hits: [], debug: "sensitive" }
  })
  await f.get()
  expect(f.probe).toHaveBeenCalledTimes(2)
  const base = { fields: ["id"], pagination: { skip: 0, take: 1 }, search_options: { count: "none" } }
  const scope = { sales_channel_ids: "atelier_health_check_no_sales_channel" }
  expect(f.probe).toHaveBeenCalledWith({ ...base, entity: "starters_catalog", filters: { ...scope, status: "published" } })
  expect(f.probe).toHaveBeenCalledWith({ ...base, entity: "starters_staff_variants", filters: scope })
  expect(f.response.json).toHaveBeenCalledWith({ mode: "meilisearch", storefront: "responding", pos: "unavailable" })
})

it("bounds a stalled provider and never checks POS via PostgreSQL", async () => {
  jest.useFakeTimers()
  jest.replaceProperty(process, "env", { ...keys, CATALOG_SEARCH_MODE: "postgres" })
  const f = fixture(() => new Promise(() => undefined))
  const pending = f.get()
  await jest.advanceTimersByTimeAsync(2_500)
  await pending
  expect(f.probe).toHaveBeenCalledTimes(1)
  expect(f.response.json).toHaveBeenCalledWith({ mode: "postgres", storefront: "unavailable", pos: "disabled" })
})
