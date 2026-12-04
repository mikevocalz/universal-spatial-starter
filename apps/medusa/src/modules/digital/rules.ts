import type { DigitalKind } from "./service"

/**
 * A variant is sold as a download or a gift card by its metadata, which staff
 * set on the variant in Medusa Admin (src/admin/widgets/digital-variant.tsx):
 * `{ digital: "download", digital_file_id }` or `{ digital: "gift_card" }`.
 * Anything else is a physical piece.
 */
export function digitalKindOf(metadata: Record<string, unknown> | null | undefined): DigitalKind | null {
  const kind = metadata?.digital
  return kind === "download" || kind === "gift_card" ? kind : null
}

export function digitalFileOf(metadata: Record<string, unknown> | null | undefined): string | null {
  const id = metadata?.digital_file_id
  return typeof id === "string" && id.trim() ? id.trim() : null
}

/** Which units of a line get a grant: one per gift card, one per download line whatever its quantity. */
export function grantUnits(kind: DigitalKind, quantity: number): number[] {
  const n = kind === "gift_card" ? Math.max(0, Math.floor(quantity)) : quantity > 0 ? 1 : 0
  return Array.from({ length: n }, (_, i) => i)
}
