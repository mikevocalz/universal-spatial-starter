import { refuseProcessMemorySessions } from "../api/session-guard"
import { isPoolerUrl, resolveInfraConfig } from "../infra/postgres/config"
import { assertPostgresInfrastructure } from "../infra/postgres/guard"
import { jobUuid } from "../infra/postgres/ids"
import { infraProbeEnabled } from "../infra-probe/enabled"

const POSTGRES_MODULES = [
  { resolve: "./src/modules/event-bus-postgres" },
  { resolve: "./src/modules/workflow-engine-postgres" },
  { resolve: "./src/modules/cache-postgres" },
  { resolve: "@medusajs/medusa/locking", options: { providers: [{ resolve: "./src/modules/locking-postgres", is_default: true }] } },
  { resolve: "@medusajs/medusa/caching", options: { providers: [{ resolve: "./src/modules/caching-postgres", is_default: true }] } },
]

describe("assertPostgresInfrastructure", () => {
  it("accepts the Postgres modules, as an array or as defineConfig's keyed object", () => {
    expect(() => assertPostgresInfrastructure({ modules: POSTGRES_MODULES })).not.toThrow()
    expect(() => assertPostgresInfrastructure({ modules: Object.fromEntries(POSTGRES_MODULES.map((m, i) => [String(i), m])) })).not.toThrow()
  })

  it("refuses a config that would fall back to an in-memory module", () => {
    expect(() => assertPostgresInfrastructure({ modules: POSTGRES_MODULES.slice(1) })).toThrow(/event bus module .* is missing/)
  })

  it("refuses every Redis module", () => {
    for (const resolve of ["@medusajs/medusa/event-bus-redis", "@medusajs/medusa/workflow-engine-redis", "@medusajs/medusa/cache-redis"]) {
      expect(() => assertPostgresInfrastructure({ modules: [...POSTGRES_MODULES, { resolve }] })).toThrow(/not allowed/)
    }
    const redisLocking = { resolve: "@medusajs/medusa/locking", options: { providers: [{ resolve: "@medusajs/medusa/locking-redis", is_default: true }] } }
    expect(() => assertPostgresInfrastructure({ modules: [...POSTGRES_MODULES.slice(0, 3), redisLocking, POSTGRES_MODULES[4]!] })).toThrow(/locking-redis is not allowed/)
  })

  it("loads medusa-config.ts without throwing", () => {
    // The real config runs the guard at the end of the file.
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- jest.isolateModules runs its callback synchronously
    expect(() => jest.isolateModules(() => require("../../medusa-config"))).not.toThrow()
  })
})

describe("connection settings", () => {
  it("recognises Neon pooler hosts", () => {
    expect(isPoolerUrl("postgresql://u@ep-cool-123-pooler.us-east-2.aws.neon.tech/db")).toBe(true)
    expect(isPoolerUrl("postgresql://u@ep-cool-123.us-east-2.aws.neon.tech/db")).toBe(false)
    expect(isPoolerUrl("postgresql://u@localhost:5432/db")).toBe(false)
  })

  it("uses the project's database URL and refuses a pooled LISTEN URL in strict mode", () => {
    const pooled = "postgresql://u@ep-x-pooler.aws.neon.tech/medusa"
    expect(resolveInfraConfig({ projectConfig: { databaseUrl: "postgresql://u@localhost/a" } }, { databaseUrl: "postgresql://u@localhost/b" }).databaseUrl).toBe(
      "postgresql://u@localhost/a"
    )
    expect(() => resolveInfraConfig({ projectConfig: { databaseUrl: pooled } }, { strict: true })).toThrow(/DATABASE_URL_UNPOOLED/)
    const direct = "postgresql://u@ep-x.aws.neon.tech/medusa"
    expect(resolveInfraConfig({ projectConfig: { databaseUrl: pooled } }, { strict: true, directDatabaseUrl: direct }).directUrl).toBe(direct)
  })

  it("ignores a direct URL for another database (a test runner's throwaway one)", () => {
    const config = resolveInfraConfig({ projectConfig: { databaseUrl: "postgresql://u@localhost/throwaway" } }, { directDatabaseUrl: "postgresql://u@localhost/medusa" })
    expect(config.directUrl).toBe("postgresql://u@localhost/throwaway")
  })
})

describe("jobUuid", () => {
  it("gives the same RFC 9562 version 5 uuid for the same name, and another for another", () => {
    const a = jobUuid("retry:wf:tx:step:1")
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(jobUuid("retry:wf:tx:step:1")).toBe(a)
    expect(jobUuid("retry:wf:tx:step:2")).not.toBe(a)
  })
})

describe("refuseProcessMemorySessions", () => {
  const run = (env: NodeJS.ProcessEnv) => {
    const next = jest.fn()
    refuseProcessMemorySessions(env)({} as never, {} as never, next)
    return next.mock.calls[0]?.[0]
  }

  it("lets local development make cookie sessions", () => {
    expect(run({ NODE_ENV: "development", DATABASE_URL: "postgresql://u@localhost/medusa" })).toBeUndefined()
  })

  it("refuses them in production and against a remote database", () => {
    expect(run({ NODE_ENV: "production" })).toMatchObject({ type: "not_allowed" })
    expect(run({ DATABASE_URL: "postgresql://u@ep-x.aws.neon.tech/medusa" })).toMatchObject({ type: "not_allowed" })
  })
})

describe("infraProbeEnabled", () => {
  it("is off unless asked for, and never in production or against a remote database", () => {
    expect(infraProbeEnabled({})).toBe(false)
    expect(infraProbeEnabled({ MEDUSA_INFRA_PROBE: "true" })).toBe(true)
    expect(infraProbeEnabled({ MEDUSA_INFRA_PROBE: "true", NODE_ENV: "production" })).toBe(false)
    expect(infraProbeEnabled({ MEDUSA_INFRA_PROBE: "true", DATABASE_URL: "postgresql://u@ep-x.aws.neon.tech/medusa" })).toBe(false)
  })
})
