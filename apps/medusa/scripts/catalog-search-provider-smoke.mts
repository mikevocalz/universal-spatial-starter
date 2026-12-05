// This test owns its loopback Meilisearch instance and a unique PostgreSQL
// schema. It never accepts a Meilisearch URL or key from the environment.
import assert from "node:assert/strict"
import { spawn } from "node:child_process"
import { randomBytes } from "node:crypto"
import { mkdtempSync, rmSync } from "node:fs"
import { createServer } from "node:net"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { setTimeout as delay } from "node:timers/promises"

import type { SearchTypes } from "@medusajs/framework/types"

import { parseCatalogSearchInput, publicCandidateIds, catalogSearchLimiter } from "../src/api/store/catalog-search/input.ts"
import { compileFilter, MeiliEngine, meiliOptions, isStaffCatalogIndex, staffMeiliOptions } from "../src/modules/search-meilisearch/engine.ts"

const binary = process.env.MEILISEARCH_TEST_BIN
if (!binary) throw new Error("Point MEILISEARCH_TEST_BIN to a local Meilisearch executable")
const testURL = process.env.CATALOG_SEARCH_TEST_POSTGRES_URL
if (testURL && !["127.0.0.1", "localhost", "[::1]"].includes(new URL(testURL).hostname)) {
  throw new Error("PostgreSQL acceptance fixtures require a disposable local server")
}
const probe = createServer()
await new Promise<void>((resolve, reject) => probe.once("error", reject).listen(0, "127.0.0.1", resolve))
const address = probe.address()
assert.ok(address && typeof address === "object")
const { port } = address
await new Promise<void>((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()))
const temp = mkdtempSync(join(tmpdir(), "starter-catalog-search-"))
const admin = randomBytes(24).toString("hex")
const child = spawn(binary, ["--http-addr", `127.0.0.1:${port}`, "--db-path", join(temp, "search"), "--no-analytics"], {
  env: { PATH: process.env.PATH, MEILI_MASTER_KEY: admin },
  stdio: "ignore",
})
const childClosed = new Promise<void>((resolve) => child.once("error", () => resolve()).once("close", () => resolve()))
const origin = `http://127.0.0.1:${port}`
const prefix = "isolated-market"
const uid = prefix + "_starters_catalog_v1"

try {
  let healthy = false
  for (let i = 0; i < 100; i++) {
    const health = await fetch(origin + "/health", { signal: AbortSignal.timeout(250) }).catch(() => null)
    if (health?.ok) { healthy = true; break }
    await delay(50)
  }
  assert.ok(healthy, "disposable Meilisearch did not start")
  const credentials = async (name: string, actions: string[]) => {
    const response = await fetch(origin + "/keys", {
      method: "POST",
      headers: { Authorization: "Bearer " + admin, "Content-Type": "application/json" },
      body: JSON.stringify({ name, actions, indexes: [prefix + "_*"], expiresAt: null }),
    })
    assert.equal(response.status, 201)
    const { key } = await response.json() as { key: string }
    return key
  }
  const writeKey = await credentials("writer", ["indexes.*", "settings.*", "documents.*", "tasks.*", "stats.get"])
  const queryKey = await credentials("reader", ["search"])
  const environment = { NODE_ENV: "test", MEILISEARCH_ORIGIN: origin, MEILISEARCH_WRITE_KEY: writeKey, MEILISEARCH_QUERY_KEY: queryKey, CATALOG_SEARCH_PREFIX: prefix }
  assert.throws(() => meiliOptions({ ...environment, NODE_ENV: "production" }), /HTTPS/)
  assert.throws(() => meiliOptions({ ...environment, MEILISEARCH_QUERY_KEY: writeKey }), /different/)
  assert.equal(staffMeiliOptions(environment), undefined)
  assert.throws(() => staffMeiliOptions({ ...environment, MEILISEARCH_STAFF_ORIGIN: origin }), /needs an origin/)
  const staffEnv = {
    ...environment,
    MEILISEARCH_STAFF_ORIGIN: "http://127.0.0.1:9922",
    MEILISEARCH_STAFF_QUERY_KEY: "fixture-staff-reader",
    MEILISEARCH_STAFF_WRITE_KEY: "fixture-staff-writer",
  }
  assert.equal(staffMeiliOptions(staffEnv)?.queryKey, "fixture-staff-reader")
  assert.throws(() => staffMeiliOptions({ ...staffEnv, MEILISEARCH_STAFF_ORIGIN: origin }), /separate/)
  assert.throws(() => staffMeiliOptions({ ...staffEnv, MEILISEARCH_STAFF_QUERY_KEY: queryKey }), /separate/)
  assert.ok(isStaffCatalogIndex(prefix + "_starters_staff_variants_v12", prefix))
  assert.ok(!isStaffCatalogIndex(uid, prefix))
  assert.ok(!isStaffCatalogIndex("other" + "_starters_staff_variants_v12", prefix))
  const engine = new MeiliEngine({ ...meiliOptions(environment), pollMs: 20 })
  const definition: SearchTypes.ResolvedSearchIndexDefinition = {
    name: "starters_catalog",
    physical_name: uid,
    fields: {
      id: { type: "keyword", filterable: true, sortable: true },
      title: { type: "text", searchable: { weight: 3 }, sortable: true },
      status: { type: "keyword", filterable: true, retrievable: false },
      sales_channel_ids: { type: "keyword", array: true, filterable: true, retrievable: false },
      category_ids: { type: "keyword", array: true, filterable: true, facetable: true },
    },
    primary_key: "id",
    provider: "meilisearch",
    settings: {},
    entity: "product",
    definition_hash: "fixture",
    async *seed() { /* dedicated provider smoke, not a Medusa seed */ },
  }
  const settle = async (pending: Promise<SearchTypes.SearchTask>) => {
    const task = await engine.waitForTask(await pending)
    assert.equal(task.status, "succeeded", JSON.stringify(task))
  }
  await settle(engine.upsertIndex({ index: definition }))
  await settle(engine.upsertDocuments({ index: uid, definition, documents: [
    { id: "prod_same", title: "Oak armchair", status: "published", sales_channel_ids: ["shop_1"], category_ids: ["chair"], secret: "staff-note" },
    { id: "prod_hidden", title: "Velvet armchair", status: "draft", sales_channel_ids: ["shop_1"], category_ids: ["chair"] },
    { id: "prod_other", title: "Ash armchair", status: "published", sales_channel_ids: ["shop_2"], category_ids: ["chair"] },
    { id: "prod_lagged", title: "Linen armchair", status: "published", sales_channel_ids: ["shop_1"], category_ids: ["chair"] },
  ] }))
  const query = {
    index: definition,
    q: "armchiar",
    attributes_to_retrieve: ["id", "title", "status", "secret"],
    filters: { status: "published", sales_channel_ids: ["shop_1"] },
    pagination: { take: 12, skip: 0, order: { id: "ASC" as const } },
  }
  const result = await engine.search({ ...query, search_options: { facets: ["category_ids"] } })
  assert.deepEqual(result.hits, [
    { id: "prod_lagged", document: { id: "prod_lagged", title: "Linen armchair" } },
    { id: "prod_same", document: { id: "prod_same", title: "Oak armchair" } },
  ])
  assert.deepEqual(result.facets?.category_ids, { type: "value", values: [{ value: "chair", count: 2 }] })
  assert.deepEqual((await engine.listIndexes()).map(({ name, document_count }) => [name, document_count]), [[uid, 4]])
  assert.throws(() => engine.clearIndex({ index: "another-tenant_catalog_v1" }), /namespace/)
  assert.throws(() => engine.deleteDocuments({ index: uid, filters: {} }), /unfiltered/)
  assert.throws(() => compileFilter({ $or: [] }), /Empty/)
  assert.equal((await engine.search({ ...query, filters: { sales_channel_ids: 'shop" OR status = "draft' } })).hits.length, 0)
  assert.equal((await fetch(origin + "/indexes/" + uid, { headers: { Authorization: "Bearer " + queryKey }, redirect: "error" })).status, 403)
  const failed = await engine.waitForTask(await engine.upsertDocuments({ index: uid, definition, documents: [{ id: "invalid id!", title: "Invalid task" }] }))
  assert.equal(failed.status, "failed")
  assert.ok(failed.error?.code)
  await settle(engine.upsertDocuments({ index: uid, definition, documents: [
    { id: "prod_same", title: "Wool armchair", status: "published", sales_channel_ids: ["shop_1"], category_ids: ["fabric"] },
  ] }))
  const updated = await engine.search({ ...query, q: "Wool", search_options: { count: "exact" } })
  assert.equal(updated.metadata.count, 1)
  assert.equal(updated.hits[0]?.document.title, "Wool armchair")

  assert.equal(parseCatalogSearchInput({ q: "oak", offset: 3 }), null)
  assert.equal(parseCatalogSearchInput({ q: "oak", filter: "status = draft" }), null)
  assert.deepEqual(parseCatalogSearchInput({ q: " oak ", categoryId: "pcat_123" }), { q: "oak", offset: 0, sort: "relevance", categoryId: "pcat_123" })
  let now = 0
  const limiter = catalogSearchLimiter(() => now, 1)
  for (let i = 0; i < 60; i++) assert.equal(limiter("first"), 0)
  assert.equal(limiter("first"), 60)
  assert.equal(limiter("second"), 60)
  now = 60_000
  assert.equal(limiter("second"), 0)

  if (testURL) {
    const pg = await import("pg")
    const connection = new pg.Client({ connectionString: testURL })
    await connection.connect()
    try {
      await connection.query("CREATE TEMP TABLE catalog_proof (id text PRIMARY KEY, status text NOT NULL, sales_channels jsonb NOT NULL, categories jsonb NOT NULL)")
      const channels = JSON.stringify([{ id: "shop_1" }])
      const categories = JSON.stringify([{ id: "chair", is_active: true, is_internal: false }])
      await connection.query("INSERT INTO catalog_proof VALUES ('prod_same','published',$1,$2), ('prod_lagged','draft',$1,$2)", [channels, categories])
      const candidates = result.hits.map((hit) => hit.id)
      const { rows } = await connection.query("SELECT * FROM catalog_proof WHERE id = ANY ($1::text[])", [candidates])
      assert.deepEqual(publicCandidateIds(candidates, rows, new Set(["shop_1"]), "chair"), ["prod_same"])
      await connection.query("UPDATE catalog_proof SET sales_channels = '[{\"id\":\"shop_2\"}]'::jsonb WHERE id='prod_same'")
      const scoped = await connection.query("SELECT * FROM catalog_proof WHERE id = ANY ($1::text[])", [candidates])
      assert.deepEqual(publicCandidateIds(candidates, scoped.rows, new Set(["shop_1"]), "chair"), [])
      console.log("Passed PostgreSQL stale publication and changed-channel visibility checks")
    } finally { await connection.end() }
  }

  await settle(engine.deleteDocuments({ index: uid, filters: { id: ["prod_same", "prod_lagged"] } }))
  assert.deepEqual((await engine.search(query)).hits, [])
  await settle(engine.clearIndex({ index: uid }))
  assert.equal((await engine.listIndexes())[0]?.document_count, 0)
  await settle(engine.deleteIndex({ index: uid }))
  assert.equal((await engine.listIndexes()).length, 0)
  console.log("Passed Meilisearch operation, scope, projection, task, typo, facet and delete/rebuild checks")
} finally {
  child.kill()
  await childClosed
  rmSync(temp, { recursive: true, force: true })
}
