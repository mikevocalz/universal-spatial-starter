// Connection settings shared by the Postgres infrastructure modules
// (event bus, workflow engine, caches). docs/adr/0013-medusa-on-postgres-only.md.
//
// Two URLs, because Neon gives two (https://neon.com/docs/connect/connection-pooling):
// - `databaseUrl`, normally the pooled `-pooler` host (PgBouncer, transaction
//   mode). Every query and transaction here works through it.
// - `directUrl`, the unpooled host. LISTEN needs a session that stays on one
//   backend, which PgBouncer's transaction mode does not give, so the one
//   LISTEN/NOTIFY connection per process uses this URL.

export type PgInfraModuleOptions = {
  /** Defaults to `projectConfig.databaseUrl`, which the Medusa test runner also overrides. */
  databaseUrl?: string
  /** The unpooled URL for LISTEN. Defaults to `databaseUrl`. */
  directDatabaseUrl?: string
  /** Upper bound of this process's infrastructure pool (event bus, workflow storage, jobs, caches). */
  poolMax?: number
  /** Fail at boot when LISTEN would go through a pooler. Production sets this. */
  strict?: boolean
}

export type ResolvedPgInfraConfig = {
  databaseUrl: string
  directUrl: string
  poolMax: number
  strict: boolean
}

export const INFRA_SCHEMA = "medusa_infra"
export const JOBS_SCHEMA = "medusa_jobs"
export const DEFAULT_POOL_MAX = 5

type ConfigModuleLike = { projectConfig?: { databaseUrl?: string } }

/** True when the URL's host is a Neon pooler endpoint (`ep-…-pooler.…`). */
export function isPoolerUrl(url: string): boolean {
  try {
    return new URL(url).hostname.split(".")[0]?.endsWith("-pooler") ?? false
  } catch {
    return false
  }
}

function databaseName(url: string): string | undefined {
  try {
    return decodeURIComponent(new URL(url).pathname.replace(/^\//, ""))
  } catch {
    return undefined
  }
}

export function resolveInfraConfig(
  configModule: ConfigModuleLike | undefined,
  options: PgInfraModuleOptions = {}
): ResolvedPgInfraConfig {
  // The project's URL wins over the module option so a test runner that swaps
  // projectConfig.databaseUrl for a throwaway database moves these tables too.
  const databaseUrl = configModule?.projectConfig?.databaseUrl ?? options.databaseUrl
  if (!databaseUrl) {
    throw new Error("The Postgres infrastructure modules need projectConfig.databaseUrl (DATABASE_URL).")
  }
  // A direct URL for another database (a test runner swapped the pooled one)
  // would LISTEN where nobody NOTIFYs, so it only counts when the names match.
  const directUrl =
    options.directDatabaseUrl && databaseName(options.directDatabaseUrl) === databaseName(databaseUrl)
      ? options.directDatabaseUrl
      : databaseUrl
  const strict = Boolean(options.strict)
  if (isPoolerUrl(directUrl)) {
    const message =
      "LISTEN/NOTIFY needs an unpooled connection, and the URL it would use is a Neon pooler host. " +
      "Set DATABASE_URL_UNPOOLED to the direct host (the same URL without -pooler)."
    if (strict) throw new Error(message)
    // Outside production the pooled URL still works for queries and polling;
    // cross-instance workflow notifications are what would be lost.
    console.warn(`[pg-infra] ${message}`)
  }
  const poolMax = Number.isInteger(options.poolMax) && (options.poolMax ?? 0) > 0 ? options.poolMax! : DEFAULT_POOL_MAX
  return { databaseUrl, directUrl, poolMax, strict }
}
