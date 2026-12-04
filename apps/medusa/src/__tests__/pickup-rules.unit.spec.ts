import {
  curbsideVehicle,
  nextPickupStatus,
  overReservedPieces,
  pickupModeFor,
  sharedLineDemands,
  stockNeeds,
} from "../modules/pickup/rules"

const chair = { manage_inventory: true, inventory_items: [{ inventory_item_id: "oak", required_quantity: 1 }] }
const pair = {
  manage_inventory: true,
  inventory_items: [
    { inventory_item_id: "oak", required_quantity: 1 },
    { inventory_item_id: "walnut", required_quantity: 1 },
  ],
}

describe("pickup status", () => {
  it("maps shipping option type codes to a mode", () => {
    expect(pickupModeFor("pickup")).toBe("pickup")
    expect(pickupModeFor("curbside")).toBe("curbside")
    expect(pickupModeFor("standard")).toBeNull()
    expect(pickupModeFor(undefined)).toBeNull()
  })

  it("moves preparing to ready to collected, and a repeat is a no-op", () => {
    expect(nextPickupStatus("preparing", "ready", "pickup")).toBe("ready")
    expect(nextPickupStatus("ready", "ready", "pickup")).toBeNull()
    expect(nextPickupStatus("ready", "collected", "pickup")).toBe("collected")
    expect(nextPickupStatus("collected", "collected", "pickup")).toBeNull()
  })

  it("lets a curbside customer arrive before or after the order is ready", () => {
    expect(nextPickupStatus("preparing", "arrived", "curbside")).toBe("arrived")
    expect(nextPickupStatus("ready", "arrived", "curbside")).toBe("arrived")
    expect(nextPickupStatus("arrived", "collected", "curbside")).toBe("collected")
    expect(() => nextPickupStatus("ready", "arrived", "pickup")).toThrow(/Only a curbside order/)
  })

  it("refuses to hand over an order that is not ready, collected or cancelled", () => {
    expect(() => nextPickupStatus("preparing", "collected", "pickup")).toThrow(/Mark the order ready/)
    expect(() => nextPickupStatus("collected", "ready", "pickup")).toThrow(/already been collected/)
    expect(() => nextPickupStatus("canceled", "collected", "pickup")).toThrow(/cancelled/)
    expect(() => nextPickupStatus("collected", "canceled", "pickup")).toThrow(/already been collected/)
    expect(nextPickupStatus("arrived", "canceled", "curbside")).toBe("canceled")
  })
})

describe("curbside car description", () => {
  it("trims and collapses spaces", () => {
    expect(curbsideVehicle({ vehicle: "  grey Volvo   estate " })).toBe("grey Volvo estate")
  })

  it.each([undefined, null, {}, { vehicle: 42 }, { vehicle: " ab " }, { vehicle: "x".repeat(81) }])("refuses %p", (data) => {
    expect(() => curbsideVehicle(data)).toThrow()
  })
})

describe("stock needs", () => {
  it("multiplies inventory kit quantities and sums lines per piece", () => {
    expect(
      stockNeeds([
        { quantity: 2, variant: pair },
        { quantity: 1, variant: chair },
        { quantity: 5, variant: { manage_inventory: false, inventory_items: [{ inventory_item_id: "oak", required_quantity: 1 }] } },
        { quantity: 1, variant: { manage_inventory: true, inventory_items: [{ inventory_item_id: "cushion", required_quantity: 4 }] } },
      ]),
    ).toEqual([
      { inventory_item_id: "oak", quantity: 3 },
      { inventory_item_id: "walnut", quantity: 2 },
      { inventory_item_id: "cushion", quantity: 4 },
    ])
  })

  it("keeps only the pieces more than one line draws on, line by line", () => {
    expect(sharedLineDemands([{ quantity: 1, variant: pair }])).toEqual([])
    expect(
      sharedLineDemands([
        { quantity: 1, variant: pair },
        { quantity: 2, variant: chair },
        { quantity: 1, variant: { ...chair, allow_backorder: true } },
      ]),
    ).toEqual([[{ inventory_item_id: "oak", quantity: 1 }], [{ inventory_item_id: "oak", quantity: 2 }]])
  })
})

describe("over-reserved pieces", () => {
  const demands = [[{ inventory_item_id: "oak", quantity: 1 }], [{ inventory_item_id: "oak", quantity: 1 }]]
  const spare = (table: Record<string, number>) => (location: string, item: string) => table[`${location}:${item}`]

  it("is clear when every line that fits a location fits there together", () => {
    expect(overReservedPieces(demands, ["warehouse"], spare({ "warehouse:oak": 2 }))).toEqual([])
  })

  it("flags a location where each line fits alone but not together", () => {
    expect(overReservedPieces(demands, ["warehouse"], spare({ "warehouse:oak": 1 }))).toEqual(["oak"])
  })

  it("counts every location Medusa might choose, not only the roomiest", () => {
    const locations = ["warehouse", "showroom"]
    expect(overReservedPieces(demands, locations, spare({ "warehouse:oak": 1, "showroom:oak": 5 }))).toEqual(["oak"])
    // A location that holds none of the piece is never chosen for it.
    expect(overReservedPieces(demands, locations, spare({ "showroom:oak": 2 }))).toEqual([])
    // A line too big for a location never lands there.
    expect(
      overReservedPieces([[{ inventory_item_id: "oak", quantity: 3 }], [{ inventory_item_id: "oak", quantity: 1 }]], locations, spare({ "warehouse:oak": 2, "showroom:oak": 4 })),
    ).toEqual([])
  })
})
