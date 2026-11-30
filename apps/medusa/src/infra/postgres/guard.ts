// Refuses a Medusa config that would fall back to an in-memory or Redis
// infrastructure module. Medusa loads its in-memory event bus, workflow
// engine, cache and locking provider for any key the config leaves out
// (@medusajs/utils dist/common/define-config.js, `defaultModules`), and they
// keep state in one process only. ADR 0013 rules them out in every
// environment, so this runs on every boot, not only in production.

type ModuleEntry = { resolve?: unknown; options?: { providers?: { resolve?: unknown; is_default?: boolean }[] } }

const REQUIRED: { key: string; resolve: string; provider?: string }[] = [
  { key: "event bus", resolve: "./src/modules/event-bus-postgres" },
  { key: "workflow engine", resolve: "./src/modules/workflow-engine-postgres" },
  { key: "cache", resolve: "./src/modules/cache-postgres" },
  { key: "locking", resolve: "@medusajs/medusa/locking", provider: "./src/modules/locking-postgres" },
  { key: "caching", resolve: "@medusajs/medusa/caching", provider: "./src/modules/caching-postgres" },
]

// Medusa's package names for the modules this app must never load.
const FORBIDDEN = /(event-bus-local|event-bus-redis|workflow-engine-inmemory|workflow-engine-redis|cache-inmemory|cache-redis|caching-redis|locking-redis)$/

export function assertPostgresInfrastructure(config: { modules?: unknown }): void {
  const raw = config.modules
  const entries: ModuleEntry[] = Array.isArray(raw)
    ? (raw as ModuleEntry[])
    : Object.values((raw ?? {}) as Record<string, ModuleEntry | boolean>).filter(
        (entry): entry is ModuleEntry => typeof entry === "object" && entry !== null
      )
  const problems: string[] = []
  for (const entry of entries) {
    if (typeof entry.resolve === "string" && FORBIDDEN.test(entry.resolve)) problems.push(`${entry.resolve} is not allowed`)
    for (const provider of entry.options?.providers ?? []) {
      if (typeof provider.resolve === "string" && FORBIDDEN.test(provider.resolve)) problems.push(`${provider.resolve} is not allowed`)
    }
  }
  for (const need of REQUIRED) {
    const entry = entries.find((e) => e.resolve === need.resolve)
    if (!entry) {
      problems.push(`the ${need.key} module (${need.resolve}) is missing`)
      continue
    }
    if (need.provider) {
      const providers = entry.options?.providers ?? []
      const ok = providers.some((p) => p.resolve === need.provider && (p.is_default || providers.length === 1))
      if (!ok) problems.push(`the ${need.key} module must use ${need.provider} as its default provider`)
    }
  }
  if (problems.length) {
    throw new Error(`Medusa infrastructure must be on Postgres (docs/adr/0013-medusa-on-postgres-only.md): ${problems.join("; ")}.`)
  }
}
