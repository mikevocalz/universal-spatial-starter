import { Client } from "pg"

type Handler = (payload: string) => void

type Logger = { info(msg: string): void; warn(msg: string): void; error(msg: string, err?: unknown): void }

const HEARTBEAT_MS = 15_000
const MAX_BACKOFF_MS = 30_000

/**
 * One LISTEN connection per process, on the direct (unpooled) URL. It
 * reconnects with backoff and re-issues every LISTEN, then calls the
 * `onReconnect` hooks so callers can catch up on anything sent while it was
 * down: NOTIFY is fire-and-forget, so nothing here is a durability path.
 * Durable work goes through pg-boss jobs; this only shortens latency and
 * fans workflow notifications out to every instance.
 */
export class PgListener {
  private client: Client | undefined
  private readonly handlers = new Map<string, Set<Handler>>()
  private readonly reconnectHooks = new Set<() => void>()
  private connecting: Promise<void> | undefined
  private heartbeat: NodeJS.Timeout | undefined
  private backoffMs = 500
  private closed = false

  constructor(
    private readonly url: string,
    private readonly logger: Logger,
    private readonly applicationName = "medusa-infra-listen"
  ) {}

  async listen(channel: string, handler: Handler): Promise<void> {
    let set = this.handlers.get(channel)
    const first = !set
    if (!set) {
      set = new Set()
      this.handlers.set(channel, set)
    }
    set.add(handler)
    await this.ensureConnected()
    if (first && this.client) {
      await this.client.query(`LISTEN ${quoteIdent(channel)}`)
    }
  }

  async unlisten(channel: string, handler: Handler): Promise<void> {
    const set = this.handlers.get(channel)
    if (!set) return
    set.delete(handler)
    if (set.size) return
    this.handlers.delete(channel)
    await this.client?.query(`UNLISTEN ${quoteIdent(channel)}`).catch(() => undefined)
  }

  /**
   * NOTIFY on this same direct session. Neon's pooler documentation lists
   * LISTEN and NOTIFY among the statements its transaction mode does not
   * support (https://neon.com/docs/connect/connection-pooling), so neither
   * goes through the pooled URL.
   */
  async notify(channel: string, payload: string): Promise<void> {
    await this.ensureConnected()
    if (!this.client) throw new Error("[pg-infra] the LISTEN/NOTIFY connection is down")
    await this.client.query("select pg_notify($1, $2)", [channel, payload])
  }

  onReconnect(hook: () => void): void {
    this.reconnectHooks.add(hook)
  }

  async close(): Promise<void> {
    this.closed = true
    if (this.heartbeat) clearInterval(this.heartbeat)
    const client = this.client
    this.client = undefined
    await client?.end().catch(() => undefined)
  }

  private ensureConnected(): Promise<void> {
    if (this.client) return Promise.resolve()
    this.connecting ??= this.connect().finally(() => {
      this.connecting = undefined
    })
    return this.connecting
  }

  private async connect(reconnect = false): Promise<void> {
    if (this.client) return
    const client = new Client({
      connectionString: this.url,
      application_name: this.applicationName,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10_000,
    })
    client.on("notification", (msg) => {
      const set = this.handlers.get(msg.channel)
      if (!set || msg.payload === undefined) return
      for (const handler of set) {
        try {
          handler(msg.payload)
        } catch (error) {
          this.logger.error(`[pg-infra] LISTEN handler for ${msg.channel} threw`, error)
        }
      }
    })
    client.on("error", (error) => this.lost(client, error))
    client.on("end", () => this.lost(client))
    await client.connect()
    for (const channel of this.handlers.keys()) {
      await client.query(`LISTEN ${quoteIdent(channel)}`)
    }
    this.client = client
    this.backoffMs = 500
    if (this.heartbeat) clearInterval(this.heartbeat)
    // A dropped TCP session (Neon suspending the compute, a NAT timeout) is
    // not always reported; a query that fails is.
    this.heartbeat = setInterval(() => {
      client.query("select 1").catch((error) => this.lost(client, error))
    }, HEARTBEAT_MS)
    this.heartbeat.unref()
    if (reconnect) {
      this.logger.info("[pg-infra] LISTEN connection restored")
      for (const hook of this.reconnectHooks) hook()
    }
  }

  private lost(client: Client, error?: unknown): void {
    if (this.client !== client || this.closed) return
    this.client = undefined
    if (this.heartbeat) clearInterval(this.heartbeat)
    client.end().catch(() => undefined)
    this.logger.warn(`[pg-infra] LISTEN connection lost${error instanceof Error ? `: ${error.message}` : ""}; reconnecting`)
    // Retries go through the same guard as ensureConnected(), so a NOTIFY
    // that reconnected first is reused and no second session is opened.
    const retry = () => {
      if (this.closed || this.client) return
      this.connecting ??= this.connect(true).finally(() => {
        this.connecting = undefined
      })
      this.connecting.catch((err) => {
        this.backoffMs = Math.min(this.backoffMs * 2, MAX_BACKOFF_MS)
        this.logger.warn(`[pg-infra] LISTEN reconnect failed (${err instanceof Error ? err.message : err}); next try in ${this.backoffMs} ms`)
        setTimeout(retry, this.backoffMs).unref()
      })
    }
    setTimeout(retry, this.backoffMs).unref()
  }
}

/** Channel names are identifiers; quoting keeps ':' and '-' legal. */
export function quoteIdent(name: string): string {
  return `"${name.replace(/"/g, '""')}"`
}
