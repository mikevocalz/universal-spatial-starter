// The nightly reconcile's comparison (Prompt 3, M7): what differs between
// Medusa's catalog and Payload's product documents. Pure, so the job, the
// admin route and any test read the same rules. It reports and never writes.

export type MedusaCatalogProduct = {
  id: string
  handle: string
  variants: { id: string; title: string | null }[]
}

export type PayloadCatalogDoc = {
  id: string
  handle: string | null
  medusaId: string | null
  variants: { medusaId: string | null; title: string | null }[]
}

export type ReconcileFinding =
  /** A Medusa product with no Payload document. */
  | { kind: "missing_in_payload"; medusa_id: string; handle: string }
  /** A Payload document whose Medusa product is gone, or that was never linked (`medusa_id` null). */
  | { kind: "orphaned_in_payload"; payload_id: string; medusa_id: string | null; handle: string | null }
  /** Both sides exist, but the variant rows do not match. */
  | {
      kind: "variant_mismatch"
      medusa_id: string
      payload_id: string
      handle: string
      /** In Medusa, absent from the Payload document. Lists in this finding stop at 50 entries. */
      missing_variant_ids: string[]
      /** In the Payload document, absent from Medusa (or with no Medusa id: listed as null). */
      extra_variant_ids: (string | null)[]
      /** Same variant id, different title. */
      title_mismatches: { variant_id: string; medusa_title: string; payload_title: string | null }[]
    }

export type ReconcileCounts = {
  medusa_products: number
  payload_documents: number
  missing_in_payload: number
  orphaned_in_payload: number
  variant_mismatches: number
}

const byKey = (a: string, b: string) => a.localeCompare(b)

/** Per-finding caps, so a stored report row stays small whatever editors type into Payload. */
const MAX_TEXT = 200
const MAX_IDS = 50
const clip = (text: string) => (text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}…` : text)
const clipOrNull = (text: string | null) => (text === null ? null : clip(text))

/**
 * Compares the two catalogs. The variant title Payload stores is the one the
 * sync writes (`variant.title ?? variant.id`, steps/sync-payload-documents.ts),
 * so a variant with no title in Medusa matches a Payload row titled with its id.
 * Findings are sorted, so two runs over the same data give the same report.
 */
export function diffCatalog(medusa: MedusaCatalogProduct[], payload: PayloadCatalogDoc[]): { counts: ReconcileCounts; findings: ReconcileFinding[] } {
  const docsByMedusaId = new Map<string, PayloadCatalogDoc>()
  const orphans: ReconcileFinding[] = []
  const medusaIds = new Set(medusa.map((p) => p.id))

  for (const doc of payload) {
    if (!doc.medusaId) {
      orphans.push({ kind: "orphaned_in_payload", payload_id: clip(doc.id), medusa_id: null, handle: clipOrNull(doc.handle) })
    } else if (!medusaIds.has(doc.medusaId)) {
      orphans.push({ kind: "orphaned_in_payload", payload_id: clip(doc.id), medusa_id: clip(doc.medusaId), handle: clipOrNull(doc.handle) })
    } else {
      docsByMedusaId.set(doc.medusaId, doc)
    }
  }

  const missing: ReconcileFinding[] = []
  const mismatches: ReconcileFinding[] = []
  for (const product of medusa) {
    const doc = docsByMedusaId.get(product.id)
    if (!doc) {
      missing.push({ kind: "missing_in_payload", medusa_id: product.id, handle: product.handle })
      continue
    }
    const stored = new Map<string, string | null>()
    const extra: (string | null)[] = []
    for (const row of doc.variants) {
      if (row.medusaId) stored.set(row.medusaId, row.title)
      else extra.push(null)
    }
    const wanted = new Set(product.variants.map((v) => v.id))
    const missingVariants: string[] = []
    const titles: { variant_id: string; medusa_title: string; payload_title: string | null }[] = []
    for (const variant of product.variants) {
      if (!stored.has(variant.id)) {
        missingVariants.push(variant.id)
        continue
      }
      const expected = variant.title ?? variant.id
      const actual = stored.get(variant.id) ?? null
      if (actual !== expected) titles.push({ variant_id: variant.id, medusa_title: expected, payload_title: actual })
    }
    for (const id of stored.keys()) if (!wanted.has(id)) extra.push(id)
    if (missingVariants.length || extra.length || titles.length) {
      mismatches.push({
        kind: "variant_mismatch",
        medusa_id: product.id,
        payload_id: doc.id,
        handle: product.handle,
        missing_variant_ids: missingVariants.sort(byKey).slice(0, MAX_IDS),
        extra_variant_ids: extra.sort((a, b) => byKey(a ?? "", b ?? "")).slice(0, MAX_IDS).map(clipOrNull),
        title_mismatches: titles
          .sort((a, b) => byKey(a.variant_id, b.variant_id))
          .slice(0, MAX_IDS)
          .map((t) => ({ ...t, medusa_title: clip(t.medusa_title), payload_title: clipOrNull(t.payload_title) })),
      })
    }
  }

  missing.sort((a, b) => byKey((a as { medusa_id: string }).medusa_id, (b as { medusa_id: string }).medusa_id))
  mismatches.sort((a, b) => byKey((a as { medusa_id: string }).medusa_id, (b as { medusa_id: string }).medusa_id))
  orphans.sort((a, b) => byKey((a as { payload_id: string }).payload_id, (b as { payload_id: string }).payload_id))

  return {
    counts: {
      medusa_products: medusa.length,
      payload_documents: payload.length,
      missing_in_payload: missing.length,
      orphaned_in_payload: orphans.length,
      variant_mismatches: mismatches.length,
    },
    findings: [...missing, ...orphans, ...mismatches],
  }
}
