import { MedusaError } from "@medusajs/framework/utils"

import { INDUSTRIES, resolveBusinessProfile } from "@acme/app/business/capabilities"

import { restaurantEnabled } from "../modules/restaurant/feature"
import {
  assertGroupRule,
  cleanNote,
  currencyDigits,
  fromMinor,
  menuUnitPrice,
  readMenuLine,
  toMinor,
  validateSelection,
  type GroupRule,
  type ModifierRule,
} from "../modules/restaurant/menu"

const groups: GroupRule[] = [
  { id: "g_size", product_id: "prod_burger", name: "Size", min_select: 1, max_select: 1, sort_order: 0 },
  { id: "g_extra", product_id: "prod_burger", name: "Extras", min_select: 0, max_select: 2, sort_order: 1 },
]
const modifiers: ModifierRule[] = [
  { id: "m_single", group_id: "g_size", name: "Single", prices: {}, is_available: true, sort_order: 0 },
  { id: "m_double", group_id: "g_size", name: "Double", prices: { usd: 350, jpy: 400 }, is_available: true, sort_order: 1 },
  { id: "m_cheese", group_id: "g_extra", name: "Cheese", prices: { usd: 125 }, is_available: true, sort_order: 0 },
  { id: "m_bacon", group_id: "g_extra", name: "Bacon", prices: { usd: 199 }, is_available: true, sort_order: 1 },
  { id: "m_egg", group_id: "g_extra", name: "Egg", prices: { usd: 100 }, is_available: false, sort_order: 2 },
  { id: "m_other", group_id: "g_elsewhere", name: "Not this product", prices: { usd: 1 }, is_available: true },
]

const message = (fn: () => unknown) => {
  try {
    fn()
  } catch (error) {
    return { type: (error as MedusaError).type, message: (error as Error).message }
  }
  throw new Error("expected a refusal")
}

describe("modifier selection", () => {
  it("accepts the required choice plus optional extras, in menu order with their prices", () => {
    const chosen = validateSelection(groups, modifiers, ["m_bacon", "m_double", "m_cheese"], "usd")
    expect(chosen).toEqual([
      { id: "m_double", group_id: "g_size", group: "Size", name: "Double", price_minor: 350 },
      { id: "m_cheese", group_id: "g_extra", group: "Extras", name: "Cheese", price_minor: 125 },
      { id: "m_bacon", group_id: "g_extra", group: "Extras", name: "Bacon", price_minor: 199 },
    ])
  })

  it("refuses a missing required group", () => {
    expect(message(() => validateSelection(groups, modifiers, ["m_cheese"], "usd"))).toEqual({ type: MedusaError.Types.INVALID_DATA, message: "Choose Size." })
  })

  it("refuses more than the group's maximum", () => {
    expect(message(() => validateSelection(groups, modifiers, ["m_single", "m_double"], "usd")).message).toBe("Choose at most 1 for Size.")
  })

  it("refuses a sold-out, foreign, unknown or repeated choice", () => {
    expect(message(() => validateSelection(groups, modifiers, ["m_single", "m_egg"], "usd"))).toEqual({
      type: MedusaError.Types.NOT_ALLOWED,
      message: "Egg is sold out. Choose something else.",
    })
    expect(message(() => validateSelection(groups, modifiers, ["m_single", "m_other"], "usd")).message).toBe("That choice is not on this menu item.")
    expect(message(() => validateSelection(groups, modifiers, ["m_single", "nope"], "usd")).message).toBe("That choice is not on this menu item.")
    expect(message(() => validateSelection(groups, modifiers, ["m_single", "m_single"], "usd")).message).toBe("A modifier was chosen twice.")
    expect(message(() => validateSelection(groups, modifiers, [42], "usd")).message).toBe("modifiers must be a list of modifier ids.")
  })

  it("asks for a minimum above one by number", () => {
    const pick2 = [{ ...groups[1]!, min_select: 2 }]
    expect(message(() => validateSelection(pick2, modifiers, ["m_cheese"], "usd")).message).toBe("Choose at least 2 for Extras.")
  })

  it("refuses a malformed price instead of charging it", () => {
    const bad = modifiers.map((m) => (m.id === "m_cheese" ? { ...m, prices: { usd: 1.5 } } : m))
    expect(message(() => validateSelection(groups, bad, ["m_single", "m_cheese"], "usd")).message).toBe("Cheese has no valid price.")
  })
})

describe("menu pricing", () => {
  it("adds modifiers to the variant price in exact minor units", () => {
    const chosen = validateSelection(groups, modifiers, ["m_double", "m_cheese", "m_bacon"], "usd")
    // 0.1 + 0.2 style float error cannot creep in: 12.99 + 3.50 + 1.25 + 1.99 = 19.73.
    expect(menuUnitPrice(12.99, chosen, "usd")).toEqual({ unit_price: 19.73, base_minor: 1299 })
    expect(menuUnitPrice(0.1, [{ id: "x", group_id: "g", group: "G", name: "N", price_minor: 20 }], "usd").unit_price).toBe(0.3)
  })

  it("follows the currency's minor unit", () => {
    expect(currencyDigits("usd")).toBe(2)
    expect(currencyDigits("JPY")).toBe(0)
    expect(currencyDigits("kwd")).toBe(3)
    expect(toMinor(1200, "jpy")).toBe(1200)
    expect(fromMinor(1234, "kwd")).toBe(1.234)
    const chosen = validateSelection(groups, modifiers, ["m_double"], "jpy")
    expect(menuUnitPrice(1200, chosen, "jpy").unit_price).toBe(1600)
    expect(() => currencyDigits("zz")).toThrow("Unknown currency")
  })

  it("prices an unlisted currency's modifier at nothing", () => {
    expect(validateSelection(groups, modifiers, ["m_double", "m_cheese"], "eur").map((m) => m.price_minor)).toEqual([0, 0])
  })
})

describe("menu configuration and notes", () => {
  it("checks group limits", () => {
    expect(() => assertGroupRule({ name: "Size", min_select: 1, max_select: 1 }, 2)).not.toThrow()
    expect(() => assertGroupRule({ name: "Size", min_select: 2, max_select: 1 }, 3)).toThrow("pick limits")
    expect(() => assertGroupRule({ name: "Size", min_select: 0, max_select: 0 }, 3)).toThrow("pick limits")
    expect(() => assertGroupRule({ name: "Size", min_select: 3, max_select: 3 }, 2)).toThrow("needs at least 3 choices")
    expect(() => assertGroupRule({ name: " ", min_select: 0, max_select: 1 }, 1)).toThrow("needs a name")
  })

  it("keeps a kitchen note to one short line", () => {
    expect(cleanNote("  no onions\nplease ")).toBe("no onions please")
    expect(cleanNote("")).toBeUndefined()
    expect(cleanNote(undefined)).toBeUndefined()
    expect(() => cleanNote("x".repeat(141))).toThrow("140 characters")
    expect(() => cleanNote(5)).toThrow("note must be text")
  })

  it("reads only well-formed menu line metadata", () => {
    expect(readMenuLine({ restaurant: { v: 1, modifiers: [], base_minor: 100 } })).toEqual({ v: 1, modifiers: [], base_minor: 100 })
    expect(readMenuLine({ restaurant: { v: 2, modifiers: [], base_minor: 100 } })).toBeUndefined()
    expect(readMenuLine({})).toBeUndefined()
    expect(readMenuLine(null)).toBeUndefined()
  })
})

describe("feature gate (the kitchen business module)", () => {
  it("is on for restaurant and grocery deployments, off otherwise", () => {
    expect(restaurantEnabled({ BUSINESS_INDUSTRY: "restaurant" })).toBe(true)
    expect(restaurantEnabled({ BUSINESS_INDUSTRY: "grocery" })).toBe(true)
    expect(restaurantEnabled({ BUSINESS_INDUSTRY: "furniture" })).toBe(false)
    expect(restaurantEnabled({ BUSINESS_INDUSTRY: "apparel" })).toBe(false)
    expect(restaurantEnabled({})).toBe(false)
  })

  it("switches with BUSINESS_ENABLE and BUSINESS_DISABLE like every other module", () => {
    expect(restaurantEnabled({ BUSINESS_INDUSTRY: "furniture", BUSINESS_ENABLE: "returns, kitchen" })).toBe(true)
    expect(restaurantEnabled({ BUSINESS_INDUSTRY: "restaurant", BUSINESS_DISABLE: "kitchen" })).toBe(false)
    expect(restaurantEnabled({ BUSINESS_INDUSTRY: "grocery", BUSINESS_DISABLE: "wishlist, kitchen" })).toBe(false)
  })

  it("agrees with the shared resolver for every industry and refuses what it refuses", () => {
    for (const industry of INDUSTRIES) {
      expect(restaurantEnabled({ BUSINESS_INDUSTRY: industry })).toBe(resolveBusinessProfile({ industry }).modules.includes("kitchen"))
      expect(restaurantEnabled({ BUSINESS_INDUSTRY: industry, BUSINESS_DISABLE: "kitchen" })).toBe(false)
      expect(restaurantEnabled({ BUSINESS_INDUSTRY: industry, BUSINESS_ENABLE: "kitchen" })).toBe(true)
    }
    expect(() => restaurantEnabled({ BUSINESS_INDUSTRY: "restaurant", BUSINESS_ENABLE: "kitchen", BUSINESS_DISABLE: "kitchen" })).toThrow(/both list kitchen/)
    expect(() => restaurantEnabled({ BUSINESS_INDUSTRY: "diner" })).toThrow(/BUSINESS_INDUSTRY/)
  })
})
