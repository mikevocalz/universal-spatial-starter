// Menu rules with no I/O: which modifier choices are valid for a menu item,
// and what a line costs with them. Used when a line is added to a bag and
// again when the bag is checked out, so a price or availability change in
// between is caught before the order exists.
import { MedusaError } from "@medusajs/framework/utils"

export const FULFILLMENT_MODES = ["dine_in", "takeout", "pickup", "curbside", "delivery"] as const
export type FulfillmentMode = (typeof FULFILLMENT_MODES)[number]

export const isFulfillmentMode = (value: unknown): value is FulfillmentMode =>
  typeof value === "string" && (FULFILLMENT_MODES as readonly string[]).includes(value)

export type GroupRule = { id: string; product_id: string; name: string; min_select: number; max_select: number; sort_order?: number }
export type ModifierRule = {
  id: string
  group_id: string
  name: string
  /** Integer minor units per lower-case currency code. */
  prices: Record<string, number>
  is_available: boolean
  sort_order?: number
}

export type ChosenModifier = { id: string; group_id: string; group: string; name: string; price_minor: number }

/** What a menu line carries in its Medusa line item metadata (`metadata.restaurant`). */
export type MenuLineMetadata = {
  v: 1
  modifiers: ChosenModifier[]
  /** The variant's own price when the line was added, minor units. */
  base_minor: number
  note?: string
}

export const NOTE_MAX = 140

const invalid = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message)

/** Decimal places of a currency's minor unit (USD 2, JPY 0, KWD 3). */
export function currencyDigits(currencyCode: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency: currencyCode.toUpperCase() }).resolvedOptions().maximumFractionDigits ?? 2
  } catch {
    throw invalid(`Unknown currency ${currencyCode}.`)
  }
}

/** A Medusa amount (main unit, e.g. 12.5) in integer minor units (1250). */
export function toMinor(amount: number, currencyCode: string): number {
  const minor = Math.round(Number(amount) * 10 ** currencyDigits(currencyCode))
  if (!Number.isSafeInteger(minor)) throw invalid("Price is out of range.")
  return minor
}

/** Integer minor units back to Medusa's main-unit amount. */
export function fromMinor(minor: number, currencyCode: string): number {
  return minor / 10 ** currencyDigits(currencyCode)
}

/** A modifier's price in this currency, minor units. A missing price is free; a malformed one is refused. */
export function modifierPrice(modifier: Pick<ModifierRule, "prices" | "name">, currencyCode: string): number {
  const value = (modifier.prices ?? {})[currencyCode.toLowerCase()]
  if (value === undefined) return 0
  if (!Number.isSafeInteger(value) || value < 0) throw invalid(`${modifier.name} has no valid price.`)
  return value
}

/** Checks a group definition before it is saved. */
export function assertGroupRule(group: Pick<GroupRule, "name" | "min_select" | "max_select">, choices: number): void {
  const { min_select: min, max_select: max } = group
  if (!group.name?.trim()) throw invalid("A modifier group needs a name.")
  if (!Number.isInteger(min) || !Number.isInteger(max) || min < 0 || max < 1 || min > max) {
    throw invalid(`${group.name}: pick limits must be whole numbers with 0 ≤ minimum ≤ maximum and maximum ≥ 1.`)
  }
  if (choices < min) throw invalid(`${group.name} needs at least ${min} choices.`)
}

/**
 * Validates a shopper's modifier choices for one product and returns them in
 * menu order. Refuses an unknown or unavailable choice, a choice from another
 * product, the same choice twice, and a group picked below its minimum or
 * above its maximum.
 */
export function validateSelection(
  groups: GroupRule[],
  modifiers: ModifierRule[],
  selected: readonly unknown[],
  currencyCode: string,
): ChosenModifier[] {
  if (!Array.isArray(selected)) throw invalid("modifiers must be a list of modifier ids.")
  if (selected.length > 50) throw invalid("Too many modifiers.")
  const ids = selected.map((id) => {
    if (typeof id !== "string" || !id) throw invalid("modifiers must be a list of modifier ids.")
    return id
  })
  if (new Set(ids).size !== ids.length) throw invalid("A modifier was chosen twice.")
  const groupById = new Map(groups.map((g) => [g.id, g]))
  const byId = new Map(modifiers.filter((m) => groupById.has(m.group_id)).map((m) => [m.id, m]))

  const perGroup = new Map<string, number>()
  for (const id of ids) {
    const modifier = byId.get(id)
    if (!modifier) throw invalid("That choice is not on this menu item.")
    if (!modifier.is_available) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `${modifier.name} is sold out. Choose something else.`)
    perGroup.set(modifier.group_id, (perGroup.get(modifier.group_id) ?? 0) + 1)
  }
  for (const group of groups) {
    const count = perGroup.get(group.id) ?? 0
    if (count < group.min_select) {
      throw invalid(group.min_select === 1 ? `Choose ${group.name}.` : `Choose at least ${group.min_select} for ${group.name}.`)
    }
    if (count > group.max_select) throw invalid(`Choose at most ${group.max_select} for ${group.name}.`)
  }

  const order = (rule: { sort_order?: number }) => rule.sort_order ?? 0
  const groupIndex = new Map([...groups].sort((a, b) => order(a) - order(b) || a.id.localeCompare(b.id)).map((g, i) => [g.id, i]))
  return ids
    .map((id) => byId.get(id)!)
    .sort((a, b) => groupIndex.get(a.group_id)! - groupIndex.get(b.group_id)! || order(a) - order(b) || a.id.localeCompare(b.id))
    .map((m) => ({ id: m.id, group_id: m.group_id, group: groupById.get(m.group_id)!.name, name: m.name, price_minor: modifierPrice(m, currencyCode) }))
}

/** The line's unit price in Medusa's main unit: the variant's price plus its modifiers, added in minor units. */
export function menuUnitPrice(baseAmount: number, chosen: readonly ChosenModifier[], currencyCode: string): { unit_price: number; base_minor: number } {
  const base_minor = toMinor(baseAmount, currencyCode)
  const total = chosen.reduce((sum, m) => sum + m.price_minor, base_minor)
  if (!Number.isSafeInteger(total)) throw invalid("Price is out of range.")
  return { unit_price: fromMinor(total, currencyCode), base_minor }
}

/** A kitchen note: plain text on one line, at most NOTE_MAX characters. Empty becomes undefined. */
export function cleanNote(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== "string") throw invalid("note must be text.")
  // Control characters (newlines included) become spaces, so a note stays one line on the ticket.
  const note = value.replace(/[\u0000-\u001f\u007f]+/g, " ").trim()
  if (note.length > NOTE_MAX) throw invalid(`Keep the note to ${NOTE_MAX} characters.`)
  return note || undefined
}

/** Reads `metadata.restaurant` from a line item; undefined when the line is not a menu line or the shape is wrong. */
export function readMenuLine(metadata: unknown): MenuLineMetadata | undefined {
  const value = (metadata as { restaurant?: unknown } | null | undefined)?.restaurant as Partial<MenuLineMetadata> | undefined
  if (!value || value.v !== 1 || !Array.isArray(value.modifiers) || typeof value.base_minor !== "number") return undefined
  return value as MenuLineMetadata
}
