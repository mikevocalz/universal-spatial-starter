import type { PgInfraModuleOptions } from "../../infra/postgres/config"

/** Per-event options Medusa passes to `emit` (BullMQ names, as the Redis bus takes them). */
export type EmitJobOptions = {
  /** Runs, counting the first one. */
  attempts?: number
  /** Milliseconds, or BullMQ's `{ type, delay }` with `type: "exponential"` for backoff. */
  backoff?: number | { type?: string; delay?: number }
  /** Milliseconds to wait before the first run. */
  delay?: number
  /** BullMQ priority: 1 is the highest, 2,097,151 (EventPriority.LOWEST) the lowest. */
  priority?: number
  /** Deduplication key; a second emit with the same key while the first is pending is dropped. */
  jobId?: string
  internal?: boolean
  groupedEventsTTL?: number
  [key: string]: unknown
}

export type EventBusPostgresOptions = PgInfraModuleOptions & {
  /** pg-boss queue for events. */
  queueName?: string
  /** Defaults for every emitted event; an emit's own options win. */
  jobOptions?: EmitJobOptions
  /** Events one worker process handles at once (default 4; keep it below MEDUSA_DB_POOL_MAX). */
  concurrency?: number
  /** Seconds between polls when no job is waiting. pg-boss's minimum is 0.5. */
  pollingIntervalSeconds?: number
  /**
   * A worker that stops heartbeating for this long is treated as dead and its
   * event is retried by another worker. pg-boss's minimum is 10.
   */
  heartbeatSeconds?: number
}

export type EventJobData = {
  name: string
  data: unknown
  metadata?: Record<string, unknown>
  /** The run count Medusa asked for; pg-boss has one more retry, kept for crashed workers. */
  attempts: number
  internal?: boolean
}
