import assert from "node:assert/strict"
import { test } from "node:test"

import { finishCatalogSeedInventory } from "../src/scripts/seed-catalog-inventory.ts"

test("a failed stock write leaves the draft unpublished; retry fills only missing levels", async () => {
  const stock = new Map([["inventory-oak", 0]])
  let failWrite = true
  let published = false
  const seed = {
    locationId: "warehouse",
    stockedQuantity: 10,
    skus: ["chair-oak", "chair-walnut"],
    variants: [
      { sku: "chair-oak", manage_inventory: true, inventory_items: [{ inventory_item_id: "inventory-oak" }] },
      { sku: "chair-walnut", manage_inventory: true, inventory_items: [{ inventory_item_id: "inventory-walnut" }] },
      { sku: "merchant-extra", manage_inventory: true, inventory_items: [{ inventory_item_id: "inventory-extra" }] },
    ],
    findExisting: async (ids) => ids.filter((id) => stock.has(id)),
    createLevels: async (levels) => {
      assert.deepEqual(levels, [{ inventory_item_id: "inventory-walnut", location_id: "warehouse", stocked_quantity: 10 }])
      if (failWrite) throw new Error("interrupted")
      for (const level of levels) stock.set(level.inventory_item_id, level.stocked_quantity)
    },
    publish: async () => { published = true },
  }

  await assert.rejects(finishCatalogSeedInventory(seed), /interrupted/)
  assert.equal(published, false)
  failWrite = false
  await finishCatalogSeedInventory(seed)
  assert.equal(published, true)
  assert.deepEqual([...stock], [["inventory-oak", 0], ["inventory-walnut", 10]])
})

test("a retry after the inventory write does not write it twice", async () => {
  await finishCatalogSeedInventory({
    locationId: "warehouse",
    stockedQuantity: 10,
    skus: ["sofa-oak"],
    variants: [{ sku: "sofa-oak", manage_inventory: true, inventory_items: [{ inventory_item_id: "same-item" }] }],
    findExisting: async (ids) => ids,
    createLevels: async () => assert.fail("Existing level must not be rewritten"),
    publish: async () => {},
  })
})

test("an absent inventory link stops the seed before it changes stock or publishes", async () => {
  await assert.rejects(finishCatalogSeedInventory({
    locationId: "warehouse",
    stockedQuantity: 10,
    skus: ["sofa-oak"],
    variants: [{ sku: "sofa-oak", manage_inventory: true, inventory_items: [] }],
    findExisting: async () => assert.fail("No inventory work on an invalid link"),
    createLevels: async () => assert.fail("No stock changes on an invalid link"),
    publish: async () => assert.fail("Do not publish without a valid inventory link"),
  }), /expected Medusa inventory link/)
})
