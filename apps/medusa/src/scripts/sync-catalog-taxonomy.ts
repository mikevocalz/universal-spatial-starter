import type { ExecArgs } from "@medusajs/framework/types"

import { runCatalogTaxonomySync } from "../catalog-taxonomy/reconcile"

export default async function syncCatalogTaxonomy({ container }: ExecArgs) {
  const report = await runCatalogTaxonomySync(container)
  if (!report) throw new Error("Taxonomy projection is off; enable it in a disposable development environment first")
  console.log("catalog-taxonomy:", report)
}
