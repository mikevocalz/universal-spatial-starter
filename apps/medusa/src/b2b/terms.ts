import type { QuoteLine } from "../modules/b2b/service"

// Pure rules behind quote issue and acceptance (unit-tested in
// src/__tests__/b2b-terms.unit.spec.ts).

export const QUOTE_VALID_DAYS = { default: 30, min: 1, max: 90 } as const
export const PO_NUMBER = /^[A-Za-z0-9][A-Za-z0-9 ._/#-]{0,63}$/

type DraftItem = { id: string; variant_id?: string | null; quantity: number | string; unit_price: number | string; title?: string | null }

/** The lines of a draft order as a quote records them, in a stable order. */
export function snapshotLines(items: DraftItem[]): QuoteLine[] {
  return items
    .map((item) => ({
      item_id: item.id,
      variant_id: item.variant_id ?? null,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price),
      ...(item.title ? { title: item.title } : {}),
    }))
    .sort((a, b) => a.item_id.localeCompare(b.item_id))
}

/** The subtotal of quoted lines, in minor units then back, so 0.1 + 0.2 does not drift. */
export function linesSubtotal(lines: QuoteLine[]): number {
  return lines.reduce((sum, line) => sum + Math.round(line.unit_price * 100) * line.quantity, 0) / 100
}

/** Why the draft order no longer matches the agreed lines, or null when it does. */
export function linesDrift(agreed: QuoteLine[], current: QuoteLine[]): string | null {
  if (agreed.length !== current.length) return "lines were added or removed"
  const byId = new Map(current.map((line) => [line.item_id, line]))
  for (const line of agreed) {
    const now = byId.get(line.item_id)
    if (!now) return "a line was replaced"
    if (now.variant_id !== line.variant_id) return "a line's product changed"
    if (now.quantity !== line.quantity) return "a quantity changed"
    if (Math.round(now.unit_price * 100) !== Math.round(line.unit_price * 100)) return "a price changed"
  }
  return null
}

/** A purchase-order number as given, trimmed, or undefined when absent or malformed. */
export function parsePoNumber(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  const trimmed = value.trim()
  return PO_NUMBER.test(trimmed) ? trimmed : undefined
}

export function expiryFrom(now: Date, days: unknown): Date | undefined {
  const n = days === undefined ? QUOTE_VALID_DAYS.default : days
  if (typeof n !== "number" || !Number.isInteger(n) || n < QUOTE_VALID_DAYS.min || n > QUOTE_VALID_DAYS.max) return undefined
  return new Date(now.getTime() + n * 24 * 60 * 60_000)
}
