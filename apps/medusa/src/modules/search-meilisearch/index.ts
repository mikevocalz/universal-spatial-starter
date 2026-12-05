import { AbstractSearchProviderService, ModuleProvider, Modules } from "@medusajs/framework/utils"

import { MeiliEngine, type MeiliOptions } from "./engine"

/** Medusa owns lifecycle, versioning, event routing, batching and its PostgreSQL state. */
class MeiliSearchProvider extends AbstractSearchProviderService {
  static identifier = "meilisearch"
  private readonly engine: MeiliEngine

  constructor(_dependencies: unknown, options: MeiliOptions) {
    super()
    this.engine = new MeiliEngine(options)
  }

  override search(input: Parameters<MeiliEngine["search"]>[0]) { return this.engine.search(input) }
  override upsertIndex(input: Parameters<MeiliEngine["upsertIndex"]>[0]) { return this.engine.upsertIndex(input) }
  override deleteIndex(input: Parameters<MeiliEngine["deleteIndex"]>[0]) { return this.engine.deleteIndex(input) }
  override listIndexes() { return this.engine.listIndexes() }
  override upsertDocuments(input: Parameters<MeiliEngine["upsertDocuments"]>[0]) { return this.engine.upsertDocuments(input) }
  override deleteDocuments(input: Parameters<MeiliEngine["deleteDocuments"]>[0]) { return this.engine.deleteDocuments(input) }
  override clearIndex(input: Parameters<MeiliEngine["clearIndex"]>[0]) { return this.engine.clearIndex(input) }
  waitForTask(input: Parameters<MeiliEngine["waitForTask"]>[0]) { return this.engine.waitForTask(input) }
}

export default ModuleProvider(Modules.SEARCH, { services: [MeiliSearchProvider] })
