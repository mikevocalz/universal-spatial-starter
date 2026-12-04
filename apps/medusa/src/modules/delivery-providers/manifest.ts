// Whether a bag fits a courier, and the manifest Uber Direct is told about.
// Medusa keeps product dimensions in millimetres here (src/scripts/seed-catalog.ts
// sets width/length/height from dimensionsMm). Uber's manifest takes a size
// class and centimetres. An item with unknown dimensions is not sent by
// courier: a sofa with no dimensions must not be booked onto a bike.
import type { ManifestItem } from "./uber-direct"

export type CourierLimits = {
  /** Longest side allowed for any one item. */
  maxLongestSideMm: number
  /** Most items in one courier delivery. */
  maxItems: number
}

export const DEFAULT_COURIER_LIMITS: CourierLimits = { maxLongestSideMm: 1200, maxItems: 20 }

export type CourierLine = {
  title: string
  quantity: number
  /** Millimetres; null when the product has none. */
  width?: number | null
  length?: number | null
  height?: number | null
}

export type CourierFit =
  | { ok: true; items: ManifestItem[] }
  | { ok: false; reason: "no_items" | "unknown_dimensions" | "too_large" | "too_many_items"; message: string }

function sizeClass(longestMm: number): ManifestItem["size"] {
  if (longestMm <= 300) return "small"
  if (longestMm <= 600) return "medium"
  if (longestMm <= 900) return "large"
  return "xlarge"
}

const positive = (value: number | null | undefined): value is number => typeof value === "number" && Number.isFinite(value) && value > 0

export function courierFit(lines: readonly CourierLine[], limits: CourierLimits = DEFAULT_COURIER_LIMITS): CourierFit {
  if (!lines.length) return { ok: false, reason: "no_items", message: "Add something to the bag before getting a courier quote." }
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  if (count > limits.maxItems) {
    return { ok: false, reason: "too_many_items", message: "This bag has too many items for one courier. Choose another delivery method." }
  }
  const items: ManifestItem[] = []
  for (const line of lines) {
    if (!positive(line.width) || !positive(line.length) || !positive(line.height)) {
      return { ok: false, reason: "unknown_dimensions", message: `Courier delivery needs the size of "${line.title}". Choose another delivery method.` }
    }
    const longest = Math.max(line.width, line.length, line.height)
    if (longest > limits.maxLongestSideMm) {
      return { ok: false, reason: "too_large", message: `"${line.title}" is too large for a courier. Choose white-glove or parcel delivery.` }
    }
    items.push({
      name: line.title.slice(0, 100),
      quantity: line.quantity,
      size: sizeClass(longest),
      dimensions: { length: Math.ceil(line.length / 10), height: Math.ceil(line.height / 10), depth: Math.ceil(line.width / 10) },
    })
  }
  return { ok: true, items }
}
