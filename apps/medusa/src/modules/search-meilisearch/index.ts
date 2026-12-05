import { AbstractSearchProviderService, ModuleProvider, Modules } from "@medusajs/framework/utils"

import { isStaffCatalogIndex, MeiliEngine, type MeiliOptions } from "./engine"

/** Medusa owns lifecycle, versioning, event routing, batching and its PostgreSQL state. */
class MeiliSearchProvider extends AbstractSearchProviderService {
  static identifier = "meilisearch"
  private readonly engine: MeiliEngine
  private readonly staff: MeiliEngine | undefined

  constructor(_dependencies: unknown, options: MeiliOptions & { staff?: MeiliOptions | undefined }) {
    super()
    this.engine = new MeiliEngine(options)
    this.staff = options.staff ? new MeiliEngine(options.staff) : undefined
  }

  private forIndex(index: string) {
    if (!isStaffCatalogIndex(index, this.engine.options.prefix)) return this.engine
    if (!this.staff) throw new Error("Staff catalog search is unavailable")
    return this.staff
  }

  override async search(input: Parameters<MeiliEngine["search"]>[0]) {
    // Medusa's generic admin search lists registered indexes. Only the POS
    // route supplies an authorized location channel; generic search must not
    // return hits from the private index.
    if (isStaffCatalogIndex(input.index.physical_name, this.engine.options.prefix) &&
        typeof input.filters?.sales_channel_ids !== "string") {
      return { hits: [], metadata: { skip: input.pagination?.skip ?? 0, take: input.pagination?.take ?? 20, count: 0 } }
    }
    return this.forIndex(input.index.physical_name).search(input)
  }
  override upsertIndex(input: Parameters<MeiliEngine["upsertIndex"]>[0]) { return this.forIndex(input.index.physical_name).upsertIndex(input) }
  override deleteIndex(input: Parameters<MeiliEngine["deleteIndex"]>[0]) { return this.forIndex(input.index).deleteIndex(input) }
  override async listIndexes() {
    const publicIndexes = (await this.engine.listIndexes()).filter(({ name }) => !isStaffCatalogIndex(name, this.engine.options.prefix))
    const staffIndexes = (await this.staff?.listIndexes() ?? []).filter(({ name }) => isStaffCatalogIndex(name, this.engine.options.prefix))
    return [...publicIndexes, ...staffIndexes]
  }
  override upsertDocuments(input: Parameters<MeiliEngine["upsertDocuments"]>[0]) { return this.forIndex(input.index).upsertDocuments(input) }
  override deleteDocuments(input: Parameters<MeiliEngine["deleteDocuments"]>[0]) { return this.forIndex(input.index).deleteDocuments(input) }
  override clearIndex(input: Parameters<MeiliEngine["clearIndex"]>[0]) { return this.forIndex(input.index).clearIndex(input) }
  waitForTask(input: Parameters<MeiliEngine["waitForTask"]>[0]) { return this.forIndex(input.index ?? "").waitForTask(input) }
}

export default ModuleProvider(Modules.SEARCH, { services: [MeiliSearchProvider] })
