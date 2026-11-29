// A real Payload for the sync tests: packages/payload's sync-server.ts in a
// child process, behind a proxy that can refuse requests or kill Payload
// after a set number of writes. Nothing here mocks Payload or Medusa.
import { type ChildProcess, spawn } from "node:child_process"
import { randomBytes } from "node:crypto"
import { createServer, request, type Server } from "node:http"
import path from "node:path"

import { Client } from "pg"

const PAYLOAD_DIR = path.resolve(__dirname, "../../../../packages/payload")
const DATABASE = "payload_sync_test"

export type ProxyMode = { kind: "pass" } | { kind: "down" } | { kind: "kill-after-writes"; writes: number }

export class PayloadHarness {
  readonly apiKey = `test-only-${randomBytes(24).toString("hex")}`
  readonly payloadPort: number
  readonly proxyPort: number
  private child: ChildProcess | undefined
  private proxy: Server | undefined
  private mode: ProxyMode = { kind: "pass" }
  private writes = 0
  log = ""

  constructor(base: number) {
    this.payloadPort = base
    this.proxyPort = base + 1
  }

  /** The PAYLOAD_SERVER_URL Medusa uses: the proxy, with Payload's API route. */
  get serverUrl(): string {
    return `http://127.0.0.1:${this.proxyPort}/payload-api`
  }

  private get databaseUrl(): string {
    const user = encodeURIComponent(process.env.DB_USERNAME ?? "postgres")
    const password = process.env.DB_PASSWORD ? `:${encodeURIComponent(process.env.DB_PASSWORD)}` : ""
    return `postgresql://${user}${password}@${process.env.DB_HOST ?? "localhost"}:${process.env.DB_PORT ?? "5432"}/${DATABASE}`
  }

  setMode(mode: ProxyMode): void {
    this.mode = mode
    this.writes = 0
  }

  get running(): boolean {
    return this.child !== undefined && this.child.exitCode === null && this.child.signalCode === null
  }

  async createDatabase(): Promise<void> {
    const client = new Client({ connectionString: this.databaseUrl.replace(`/${DATABASE}`, "/postgres") })
    await client.connect()
    try {
      const { rows } = await client.query("SELECT 1 FROM pg_database WHERE datname = $1", [DATABASE])
      if (rows.length === 0) await client.query(`CREATE DATABASE "${DATABASE}"`)
    } finally {
      await client.end()
    }
  }

  /** Starts Payload. `fresh` drops its schema, migrates and creates the service account. */
  async start({ fresh }: { fresh: boolean }): Promise<void> {
    // Medusa's own database URL and jest's Node options stay out of Payload's process.
    const inherited = Object.fromEntries(Object.entries(process.env).filter(([name]) => name !== "DATABASE_URL" && name !== "NODE_OPTIONS"))
    const env: NodeJS.ProcessEnv = {
      ...inherited,
      NODE_ENV: "test",
      SYNC_SERVER_DATABASE_URL: this.databaseUrl,
      SYNC_SERVER_PORT: String(this.payloadPort),
      SYNC_SERVER_API_KEY: this.apiKey,
      SYNC_SERVER_FRESH: fresh ? "1" : "0",
    }
    this.child = spawn(process.execPath, ["src/__tests__/sync-server.ts"], { cwd: PAYLOAD_DIR, env, stdio: ["ignore", "pipe", "pipe"] })
    this.child.stdout?.on("data", (d: Buffer) => (this.log += d.toString()))
    this.child.stderr?.on("data", (d: Buffer) => (this.log += d.toString()))
    const deadline = Date.now() + 90_000
    while (Date.now() < deadline) {
      if (!this.running) throw new Error(`Payload exited during start:\n${this.log.slice(-4000)}`)
      const ok = await fetch(`http://127.0.0.1:${this.payloadPort}/__test/ready`).then((r) => r.ok).catch(() => false)
      if (ok) return
      await new Promise((r) => setTimeout(r, 300))
    }
    throw new Error(`Payload did not start:\n${this.log.slice(-4000)}`)
  }

  /** SIGKILL, as a crashed or redeployed host would stop. */
  async kill(): Promise<void> {
    const child = this.child
    if (!child || !this.running) return
    const exited = new Promise((r) => child.once("exit", r))
    child.kill("SIGKILL")
    await exited
  }

  async startProxy(): Promise<void> {
    this.proxy = createServer((req, res) => {
      const write = req.method !== "GET" && req.method !== "HEAD"
      if (this.mode.kind === "down" || !this.running) {
        req.socket.destroy()
        return
      }
      if (write && this.mode.kind === "kill-after-writes") {
        this.writes++
        if (this.writes > this.mode.writes) {
          void this.kill()
          req.socket.destroy()
          return
        }
      }
      const upstream = request({ host: "127.0.0.1", port: this.payloadPort, path: req.url, method: req.method, headers: req.headers }, (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers)
        answer.pipe(res)
      })
      upstream.on("error", () => req.socket.destroy())
      req.pipe(upstream)
    })
    await new Promise<void>((r) => this.proxy!.listen(this.proxyPort, "127.0.0.1", r))
  }

  async stop(): Promise<void> {
    await this.kill()
    await new Promise((r) => (this.proxy ? this.proxy.close(r) : r(undefined)))
  }

  /** Payload REST as the service account, straight to Payload (not through the proxy). */
  async rest<T = { docs: Record<string, unknown>[]; totalDocs: number }>(pathAndQuery: string, init: { method?: string; anonymous?: boolean } = {}): Promise<T> {
    const response = await fetch(`http://127.0.0.1:${this.payloadPort}${pathAndQuery}`, {
      method: init.method ?? "GET",
      headers: init.anonymous ? {} : { Authorization: `service-accounts API-Key ${this.apiKey}` },
    })
    if (!response.ok) throw new Error(`${pathAndQuery}: ${response.status} ${await response.text()}`)
    return (await response.json()) as T
  }

  /** Every document of a collection, drafts included, depth 0. */
  async all(collection: string): Promise<Record<string, unknown>[]> {
    const { docs } = await this.rest(`/payload-api/${collection}?limit=1000&depth=0&draft=true`)
    return docs
  }
}

/** Polls `check` until it stops throwing. */
export async function eventually<T>(check: () => Promise<T>, timeoutMs = 30_000): Promise<T> {
  const deadline = Date.now() + timeoutMs
  let last: unknown
  while (Date.now() < deadline) {
    try {
      return await check()
    } catch (error) {
      last = error
      await new Promise((r) => setTimeout(r, 250))
    }
  }
  throw last
}
