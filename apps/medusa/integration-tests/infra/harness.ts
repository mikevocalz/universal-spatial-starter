// Runs real Medusa processes (`medusa start`) against one Postgres database
// and no Redis, so the tests can kill, restart and split them the way
// production would: two servers and a worker (docs/adr/0013-medusa-on-postgres-only.md).
//
// The database comes from DB_HOST, DB_PORT, DB_USERNAME and DB_PASSWORD, the
// variables @medusajs/test-utils uses (dist/database.js).
import { spawn, type ChildProcess } from "node:child_process"
import { randomBytes } from "node:crypto"
import { once } from "node:events"
import { appendFileSync, mkdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

import { Client } from "pg"

export const APP_DIR = join(__dirname, "..", "..")
const CLI = require.resolve("@medusajs/cli/cli.js", { paths: [APP_DIR] })

export function adminUrl(database = "postgres"): string {
  const user = encodeURIComponent(process.env.DB_USERNAME ?? "postgres")
  const password = process.env.DB_PASSWORD ? `:${encodeURIComponent(process.env.DB_PASSWORD)}` : ""
  return `postgresql://${user}${password}@${process.env.DB_HOST ?? "localhost"}:${process.env.DB_PORT ?? "5432"}/${database}`
}

export async function sql<R = Record<string, unknown>>(database: string, text: string, values?: unknown[]): Promise<R[]> {
  const client = new Client({ connectionString: adminUrl(database) })
  await client.connect()
  try {
    return (await client.query(text, values)).rows as R[]
  } finally {
    await client.end()
  }
}

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function until<T>(what: string, check: () => Promise<T | undefined | null | false>, timeoutMs = 60_000, everyMs = 250): Promise<T> {
  const deadline = Date.now() + timeoutMs
  let last: unknown
  while (Date.now() < deadline) {
    try {
      const value = await check()
      if (value) return value
    } catch (error) {
      last = error
    }
    await sleep(everyMs)
  }
  throw new Error(`timed out after ${timeoutMs} ms waiting for ${what}${last ? ` (last error: ${String(last)})` : ""}`)
}

/** The environment every process of one cluster shares. */
export function clusterEnv(database: string): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    DATABASE_URL: adminUrl(database),
    MEDUSA_DISABLE_ADMIN: "true",
    MEDUSA_DISABLE_TELEMETRY: "true",
    MEDUSA_INFRA_PROBE: "true",
    // Small pools, so several processes fit a CI Postgres and the bound is easy to check.
    MEDUSA_DB_POOL_MAX: "4",
    MEDUSA_INFRA_POOL_MAX: "3",
    // pg-boss's minimum: a killed worker's job moves on after this long.
    MEDUSA_JOB_HEARTBEAT_SECONDS: "10",
    LOG_LEVEL: "info",
  }
  // Nothing from the developer's shell may point these processes elsewhere.
  for (const name of Object.keys(env)) {
    if (/^(REDIS|CACHE_REDIS)_/.test(name) || name === "DATABASE_URL_UNPOOLED" || name === "TEST_TYPE") delete env[name]
  }
  return env
}

function run(args: string[], env: NodeJS.ProcessEnv, timeoutMs = 300_000): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CLI, ...args], { cwd: APP_DIR, env, stdio: ["ignore", "pipe", "pipe"] })
    let out = ""
    child.stdout!.on("data", (chunk) => (out += chunk))
    child.stderr!.on("data", (chunk) => (out += chunk))
    const timer = setTimeout(() => child.kill("SIGKILL"), timeoutMs)
    child.on("exit", (code) => {
      clearTimeout(timer)
      if (code === 0) resolve(out)
      else reject(new Error(`medusa ${args.join(" ")} exited ${code}:\n${out.slice(-4000)}`))
    })
  })
}

export type Seeded = {
  regionId: string
  salesChannels: { web: string; app: string }
  publishableKeys: { web: string; app: string }
  stockLocationId: string
  shippingOptionId: string
}

export type Cluster = { database: string; env: NodeJS.ProcessEnv; seeded: Seeded; admin: { email: string; password: string } }

/** A new database, migrated and seeded with `medusa db:migrate` and the app's seed, plus a staff user. */
export async function createCluster(prefix: string): Promise<Cluster> {
  const database = `${prefix}_${Date.now().toString(36)}_${randomBytes(3).toString("hex")}`
  await sql("postgres", `create database "${database}"`)
  await sql(
    database,
    `create schema infra_probe;
     create table infra_probe.record (id bigint generated always as identity primary key, kind text not null, ref text not null,
       pid integer not null, instance text, at timestamptz not null default clock_timestamp());
     create table infra_probe.gate (ref text primary key, mode text not null);`
  )
  const env = clusterEnv(database)
  await run(["db:migrate"], env)
  const seedOut = await run(["exec", "./src/scripts/seed.ts"], env)
  const match = /seed: done (\{.*\})/.exec(seedOut)
  if (!match) throw new Error(`the seed printed no result:\n${seedOut.slice(-2000)}`)
  const seeded = JSON.parse(match[1]!) as Seeded
  // Placeholder credentials for a throwaway database; no real account.
  const admin = { email: "staff@infra.test", password: `local-${randomBytes(6).toString("hex")}` }
  await run(["user", "-e", admin.email, "-p", admin.password], env)
  return { database, env, seeded, admin }
}

export async function dropCluster(cluster: Cluster | undefined): Promise<void> {
  if (!cluster || process.env.INFRA_KEEP_DB) return
  await sql("postgres", `drop database if exists "${cluster.database}" with (force)`).catch(() => undefined)
}

export type MedusaProcess = {
  name: string
  url: string
  mode: "server" | "worker" | "shared"
  child: ChildProcess
  logs: () => string
  kill: (signal?: NodeJS.Signals) => Promise<void>
}

/** `medusa start` in one worker mode on one port; resolves when /health answers. */
export async function startMedusa(cluster: Cluster, name: string, port: number, mode: MedusaProcess["mode"], extraEnv: NodeJS.ProcessEnv = {}): Promise<MedusaProcess> {
  // A process left on the port (an earlier run) would answer /health for us.
  const stale = await fetch(`http://127.0.0.1:${port}/health`).then(() => true, () => false)
  if (stale) throw new Error(`port ${port} is already in use; stop the process on it first`)
  const env = { ...cluster.env, PORT: String(port), MEDUSA_WORKER_MODE: mode, MEDUSA_INSTANCE_NAME: name, ...extraEnv }
  const child = spawn(process.execPath, [CLI, "start"], { cwd: APP_DIR, env, stdio: ["ignore", "pipe", "pipe"] })
  let out = ""
  // Every process's output also goes to a file, for CI to upload when a test fails.
  const logDir = process.env.INFRA_LOG_DIR ?? join(tmpdir(), "medusa-infra-logs")
  mkdirSync(logDir, { recursive: true })
  const logFile = join(logDir, `${cluster.database}-${name}.log`)
  appendFileSync(logFile, `\n===== start ${new Date().toISOString()} pid ${child.pid} mode ${mode} port ${port}\n`)
  const onData = (chunk: Buffer) => {
    out = (out + chunk).slice(-200_000)
    appendFileSync(logFile, chunk)
  }
  child.stdout!.on("data", onData)
  child.stderr!.on("data", onData)
  child.on("exit", (code, signal) => appendFileSync(logFile, `\n===== exit code ${code} signal ${signal}\n`))
  const url = `http://127.0.0.1:${port}`
  const proc: MedusaProcess = {
    name,
    url,
    mode,
    child,
    logs: () => out,
    kill: async (signal = "SIGKILL") => {
      if (child.exitCode !== null || child.signalCode !== null) return
      const exited = once(child, "exit")
      child.kill(signal)
      await Promise.race([exited, sleep(30_000)])
    },
  }
  try {
    await until(
      `${name} /health`,
      async () => {
        if (child.exitCode !== null) throw new Error(`${name} exited ${child.exitCode}:\n${out.slice(-4000)}`)
        const res = await fetch(`${url}/health`).catch(() => undefined)
        return res?.ok
      },
      180_000,
      500
    )
  } catch (error) {
    await proc.kill()
    throw new Error(`${(error as Error).message}\n--- ${name} log ---\n${out.slice(-6000)}`)
  }
  // Worker mode serves /health but no API; give its job workers a moment to subscribe.
  if (mode !== "server") await until(`${name} workers`, async () => /Server is ready|ready on port/i.test(out), 30_000)
  return proc
}

export async function api<T = any>(proc: MedusaProcess, path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<{ status: number; body: T }> {
  const res = await fetch(`${proc.url}${path}`, {
    method: init.method ?? (init.body === undefined ? "GET" : "POST"),
    headers: { "content-type": "application/json", ...(init.headers ?? {}) },
    body: init.body === undefined ? undefined : typeof init.body === "string" ? init.body : JSON.stringify(init.body),
  })
  const text = await res.text()
  let body: unknown = text
  try {
    body = JSON.parse(text)
  } catch {
    // not JSON
  }
  return { status: res.status, body: body as T }
}

export async function records(cluster: Cluster, kind: string, ref: string) {
  return sql<{ kind: string; ref: string; pid: number; instance: string | null; at: Date }>(
    cluster.database,
    `select kind, ref, pid, instance, at from infra_probe.record where kind = $1 and ref = $2 order by id`,
    [kind, ref]
  )
}

export async function setGate(cluster: Cluster, ref: string, mode: string): Promise<void> {
  await sql(cluster.database, `insert into infra_probe.gate (ref, mode) values ($1, $2) on conflict (ref) do update set mode = excluded.mode`, [ref, mode])
}

/** A staff bearer token from POST /auth/user/emailpass. */
export async function adminToken(proc: MedusaProcess, cluster: Cluster): Promise<string> {
  const res = await api<{ token: string }>(proc, "/auth/user/emailpass", { body: cluster.admin })
  if (res.status !== 200 || !res.body.token) throw new Error(`staff sign-in failed: ${res.status} ${JSON.stringify(res.body)}`)
  return res.body.token
}
