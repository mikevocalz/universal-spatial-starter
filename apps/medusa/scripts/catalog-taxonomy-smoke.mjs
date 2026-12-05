import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import process from "node:process"

import { CatalogTaxonomy } from "../../../packages/payload/src/collections/CatalogTaxonomy.ts"
import { projectTaxonomy, reconcileTaxonomyProjection } from "../src/catalog-taxonomy/projection.ts"

const role = (user) => ({ req: { user } })
assert.equal(await CatalogTaxonomy.access.read(role(undefined)), false)
assert.equal(await CatalogTaxonomy.access.read(role({ collection: "users", role: "customer", id: 1 })), false)
assert.equal(await CatalogTaxonomy.access.read(role({ collection: "users", role: "merchandiser", id: 2 })), true)
for (const access of ["create", "update", "delete"]) {
  assert.equal(await CatalogTaxonomy.access[access](role({ collection: "users", role: "admin", id: 1 })), false)
  assert.equal(await CatalogTaxonomy.access[access](role({ collection: "service-accounts", id: 1 })), true)
}
const root = { id: "root", name: "Rooms", handle: "rooms", rank: 0, parent_category_id: null, is_active: true, is_internal: false }
const child = { ...root, id: "chair", name: "Chair", handle: "chair", parent_category_id: "root", rank: 8 }
const snapshot = {
  categories: [child, root],
  collections: [{ id: "classic", title: "Classics", handle: "classics" }],
  tags: [{ id: "summer", value: "Summer" }],
  products: [{
    id: "published", title: "Oak Seat", handle: "oak-seat", status: "published",
    collection_id: "classic", categories: [{ id: "chair" }], tags: [{ id: "summer" }], images: [{ id: "photo_2" }, { id: "photo_1" }],
  }, { id: "draft", title: "Secret draft", handle: "secret", status: "draft", collection_id: null }],
}
const expected = projectTaxonomy(snapshot)
assert.deepEqual(expected.map((doc) => doc.externalKey), ["category:root", "category:chair", "collection:classic", "tag:summer", "product:published"])
assert.deepEqual(expected.at(-1).projection.mediaIds, ["photo_1", "photo_2"])
assert.throws(() => projectTaxonomy({ ...snapshot, categories: [{ ...root, parent_category_id: "chair" }, child] }), /hierarchy/)
assert.throws(() => projectTaxonomy({ ...snapshot, categories: [child] }), /parent/)
assert.throws(() => projectTaxonomy({ ...snapshot, collections: [] }), /product collection/)
assert.throws(() => projectTaxonomy({ ...snapshot, tags: [] }), /relation/)

const mirror = new Map()
let id = 0
const target = {
  async create(collection, row) {
    assert.equal(collection, "catalog-taxonomy")
    mirror.set(++id, { id, ...structuredClone(row) })
  },
  async update(collection, id, row) {
    assert.equal(collection, "catalog-taxonomy")
    assert.ok(mirror.has(id))
    mirror.set(id, { id, ...structuredClone(row) })
  },
  async delete(collection, id) {
    assert.equal(collection, "catalog-taxonomy")
    assert.ok(mirror.delete(id))
  },
}
const sync = (source, writer = target) => reconcileTaxonomyProjection(writer, source, [...mirror.values()])
assert.deepEqual(await sync(snapshot), { created: 5, updated: 0, deleted: 0, unchanged: 0 })
const reordered = { ...snapshot, categories: [{ ...child, rank: 3, handle: "occasional-chair", name: "Occasional Chair", parent_category_id: null }, root] }
assert.deepEqual(await sync(reordered), { created: 0, updated: 1, deleted: 0, unchanged: 4 })
assert.deepEqual(await sync(reordered), { created: 0, updated: 0, deleted: 0, unchanged: 5 })
assert.deepEqual(mirror.get(2).projection, { rank: 3, parentKey: null, active: true, internal: false })
const resized = { ...reordered, categories: [{ ...child, rank: 1, parent_category_id: null }], products: [] }
await assert.rejects(sync(resized, { ...target, update: async () => { throw new Error("failed") } }), /failed/)
assert.ok([...mirror.values()].some(row => row.externalKey === "product:published"))
assert.deepEqual(await sync(resized), { created: 0, updated: 1, deleted: 2, unchanged: 2 })
assert.ok(![...mirror.values()].some(row => row.externalKey === "product:published"))

if (process.env.CATALOG_SEARCH_TEST_POSTGRES_URL) {
  // Use a new database/schema on a disposable local server; rollback all SQL.
  const url = new URL(process.env.CATALOG_SEARCH_TEST_POSTGRES_URL)
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) throw new Error("Use disposable local PostgreSQL")
  const SQL = readFileSync(new URL("../../../packages/payload/src/migrations/20261205_120000_catalog_taxonomy.ts", import.meta.url), "utf8")
    .match(/export const catalogTaxonomySchema = `([\s\S]+?)`;/)?.[1]
  assert.ok(SQL)
  const pg = await import("pg")
  const db = new pg.Client({ connectionString: url.href })
  await db.connect()
  try {
    await db.query("BEGIN")
    await db.query("CREATE SCHEMA payload")
    await db.query(SQL)
    const toStore = async (_collection, row) => {
      await db.query("INSERT INTO payload.catalog_taxonomy(external_key,kind,source_id,label,handle,projection) VALUES($1,$2,$3,$4,$5,$6)", [row.externalKey, row.kind, row.sourceId, row.label, row.handle, row.projection])
    }
    const old = async () => (await db.query('SELECT id, external_key AS "externalKey", kind, source_id AS "sourceId", label, handle, projection FROM payload.catalog_taxonomy')).rows
    const persistent = {
      create: toStore,
      async update(_collection, id, row) {
        const stmt = await db.query("UPDATE payload.catalog_taxonomy SET label=$1,handle=$2,projection=$3 WHERE id=$4", [row.label, row.handle, row.projection, id])
        assert.equal(stmt.rowCount, 1)
      },
      async delete(_collection, id) {
        const stmt = await db.query("DELETE FROM payload.catalog_taxonomy WHERE id=$1", [id])
        assert.equal(stmt.rowCount, 1)
      },
    }
    const persist = async source => reconcileTaxonomyProjection(persistent, source, await old())
    assert.deepEqual(await persist(snapshot), { created: 5, updated: 0, deleted: 0, unchanged: 0 })
    assert.deepEqual(await persist(reordered), { created: 0, updated: 1, deleted: 0, unchanged: 4 })
    assert.deepEqual(await persist(reordered), { created: 0, updated: 0, deleted: 0, unchanged: 5 })
    await db.query("SAVEPOINT before_duplicate")
    await assert.rejects(toStore("catalog-taxonomy", expected[0]), { code: "23505" })
    await db.query("ROLLBACK TO before_duplicate")
    await db.query("SAVEPOINT before_bad_ref")
    await assert.rejects(toStore("catalog-taxonomy", { ...expected[0], externalKey: "wrong:root" }), { code: "23514" })
    await db.query("ROLLBACK TO before_bad_ref")
    assert.deepEqual(await persist(resized), { created: 0, updated: 1, deleted: 2, unchanged: 2 })
    assert.ok(!(await old()).some(row => row.externalKey === "product:published"))
    await db.query("ROLLBACK")
    console.log("Passed taxonomy schema uniqueness, source-key invariants, idempotency, renames, moves and deletions against disposable PostgreSQL")
  } finally { await db.end() }
}
console.log("Passed taxonomy hierarchy, stable external keys, published media references, replay, and no pruning on failed writes")
