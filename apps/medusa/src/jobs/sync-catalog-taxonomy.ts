import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { runCatalogTaxonomySync } from "../catalog-taxonomy/reconcile"

export default async function job(container: MedusaContainer) {
  const report = await runCatalogTaxonomySync(container)
  if (report) container.resolve(ContainerRegistrationKeys.LOGGER).info(`catalog-taxonomy: created ${report.created}, updated ${report.updated}, deleted ${report.deleted}, unchanged ${report.unchanged}`)
}

export const config = {
  name: "sync-payload-catalog-taxonomy",
  // Coalesce bursts of catalog imports without separate writes per SKU.
  schedule: "7,22,37,52 * * * *",
}
