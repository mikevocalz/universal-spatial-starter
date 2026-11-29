import { createWorkflow, transform, when, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { updateProductsWorkflow, useQueryGraphStep } from "@medusajs/medusa/core-flows"

import {
  type MedusaOption,
  type MedusaProduct,
  syncPayloadDocumentsStep,
} from "./steps/sync-payload-documents"

// One workflow for every Medusa product, variant and option event, and for
// the manual "sync all" (src/payload-sync.ts). Medusa's Payload guide
// (https://docs.medusajs.com/resources/integrations/guides/payload, steps 5
// to 10) writes five workflows that each patch part of a document; this one
// reads the current state from Medusa and makes Payload match it, so a
// create, an edit and a delete all take the same path, and a replayed or
// duplicated event writes nothing (Prompt 3, law 4). An id that Medusa no
// longer has means the record was deleted.
//
// Steps: Query (`useQueryGraphStep`, @medusajs/core-flows
// dist/common/steps/use-query-graph.js), the Payload writes
// (steps/sync-payload-documents.ts, with compensation), then the Payload id
// into `metadata.payload_id` through `updateProductsWorkflow`, as the guide's
// step 6 does. That last write emits product.updated, and the sync it starts
// finds nothing to change.

export type SyncProductsToPayloadInput = {
  product_ids?: string[]
  option_ids?: string[]
}

// Never an empty id filter: Query would read it as "no filter".
const NONE = ["__payload_sync_none__"]

export const syncProductsToPayloadWorkflow = createWorkflow(
  "sync-products-to-payload",
  (input: SyncProductsToPayloadInput) => {
    const ids = transform({ input }, ({ input }) => ({
      products: input.product_ids && input.product_ids.length > 0 ? [...new Set(input.product_ids)] : NONE,
      options: input.option_ids && input.option_ids.length > 0 ? [...new Set(input.option_ids)] : NONE,
    }))

    const { data: products } = useQueryGraphStep({
      entity: "product",
      fields: ["id", "title", "handle", "metadata", "options.id", "options.title", "options.values.id", "options.values.value", "variants.id", "variants.title", "variants.options.id"],
      filters: { id: ids.products },
    }).config({ name: "query-products" })

    const { data: options } = useQueryGraphStep({
      entity: "product_option",
      fields: ["id", "title", "values.id", "values.value"],
      filters: { id: ids.options },
    }).config({ name: "query-options" })

    const documents = transform({ ids, products, options }, ({ ids, products, options }) => {
      const foundProducts = new Set((products as MedusaProduct[]).map((p) => p.id))
      const foundOptions = new Set((options as MedusaOption[]).map((o) => o.id))
      return {
        products: products as MedusaProduct[],
        deleted_product_ids: ids.products.filter((id) => id !== NONE[0] && !foundProducts.has(id)),
        options: options as MedusaOption[],
        deleted_option_ids: ids.options.filter((id) => id !== NONE[0] && !foundOptions.has(id)),
      }
    })

    const result = syncPayloadDocumentsStep(documents)

    const metadata = transform({ result, products }, ({ result, products }) =>
      (products as MedusaProduct[])
        .filter((p) => result.payload_ids[p.id] !== undefined && p.metadata?.payload_id !== result.payload_ids[p.id])
        .map((p) => ({ id: p.id, metadata: { payload_id: result.payload_ids[p.id] } })),
    )

    when({ metadata }, ({ metadata }) => metadata.length > 0).then(() => {
      updateProductsWorkflow.runAsStep({ input: { products: metadata } })
    })

    return new WorkflowResponse(result)
  },
)
