import type { InternalModuleDeclaration, Logger, Message } from "@medusajs/framework/types"
import { AbstractEventBusModuleService, EventPriority, isPresent } from "@medusajs/framework/utils"
import type { Job, JobResult, PgBoss, SendOptions } from "../../infra/postgres/pg-boss"

import { INFRA_SCHEMA } from "../../infra/postgres/config"
import { jobUuid } from "../../infra/postgres/ids"
import type { PgInfra } from "../../infra/postgres/runtime"
import type { EmitJobOptions, EventBusPostgresOptions, EventJobData } from "./types"

type InjectedDependencies = {
  logger: Logger
  eventBusPgInfra: PgInfra
  eventBusPostgresOptions: EventBusPostgresOptions
}

type StagedEvent = { name: string; data: EventJobData; opts: EmitJobOptions }

const DEFAULT_QUEUE = "medusa-events"
const EVENT_BATCH = 4
// Defaults where this bus departs from the Redis bus (attempts: 1 there):
// a failing subscriber runs three times with exponential backoff, and an
// event that still fails goes to the dead-letter queue instead of vanishing.
// A subscriber that is not safe to re-run gets `attempts: 1` on its emit.
const DEFAULT_JOB_OPTIONS: EmitJobOptions = { attempts: 3, backoff: { type: "exponential", delay: 2000 } }

/**
 * Medusa's event bus on Postgres, through pg-boss.
 *
 * The contract is Medusa's: it extends AbstractEventBusModuleService
 * (@medusajs/utils dist/event-bus/index.d.ts) and so implements
 * IEventBusModuleService (@medusajs/types dist/event-bus/event-bus-module.d.ts).
 * It follows RedisEventBusService (@medusajs/event-bus-redis
 * dist/services/event-bus-redis.js) step for step: the same metadata, the same
 * interceptor calls, the same "skip events nobody subscribes to", grouped
 * events staged until released, and per-subscriber completion so a retry only
 * re-runs the subscribers that failed. Where BullMQ held state in Redis,
 * Postgres holds it: jobs in pg-boss (schema medusa_jobs), staged groups and
 * completed subscribers in medusa_infra.
 *
 * Every process can emit. Only `shared` and `worker` processes run the
 * subscribers, as with the Redis bus (`isWorkerMode`).
 */
export default class PostgresEventBusService extends AbstractEventBusModuleService {
  protected readonly logger_: Logger
  protected readonly infra_: PgInfra
  protected readonly queueName_: string
  protected readonly jobOptions_: EmitJobOptions
  protected readonly options_: EventBusPostgresOptions
  private queuesReady_: Promise<PgBoss> | undefined
  private workerId_: string | undefined

  // Lifecycle hooks Medusa calls on the module service (as in the Redis bus).
  __hooks = {
    onApplicationStart: async () => {
      // Every process sweeps expired infrastructure rows, so a stopped worker
      // does not let the tables grow (runtime.ts startSweeper).
      this.infra_.startSweeper()
      if (!this.isWorkerMode) return
      await this.startWorker()
    },
    onApplicationPrepareShutdown: async () => {
      const boss = await this.queuesReady_?.catch(() => undefined)
      if (boss && this.workerId_) await boss.offWork(this.queueName_, { id: this.workerId_, wait: true })
    },
    onApplicationShutdown: async () => {
      await this.infra_.release("eventBusPgInfra")
    },
  }

  constructor(
    { logger, eventBusPgInfra, eventBusPostgresOptions }: InjectedDependencies,
    moduleOptions: EventBusPostgresOptions = {},
    moduleDeclaration: InternalModuleDeclaration
  ) {
    super(...(arguments as unknown as [Record<string, unknown>, EventBusPostgresOptions, InternalModuleDeclaration]))
    this.logger_ = logger
    this.infra_ = eventBusPgInfra
    this.options_ = eventBusPostgresOptions ?? moduleOptions
    this.queueName_ = this.options_.queueName ?? DEFAULT_QUEUE
    this.jobOptions_ = { ...DEFAULT_JOB_OPTIONS, ...(this.options_.jobOptions ?? {}) }
    void moduleDeclaration
  }

  get deadLetterQueueName(): string {
    return `${this.queueName_}-failed`
  }

  /** pg-boss with this bus's two queues created (createQueue is idempotent). */
  protected queues(): Promise<PgBoss> {
    this.queuesReady_ ??= (async () => {
      const boss = await this.infra_.boss()
      // Event payloads can hold reset and invite tokens, so failed ones are
      // kept a week, long enough to inspect and redrive.
      await boss.createQueue(this.deadLetterQueueName, { retentionSeconds: 7 * 24 * 3600, deleteAfterSeconds: 7 * 24 * 3600 })
      await boss.createQueue(this.queueName_, {
        deadLetter: this.deadLetterQueueName,
        heartbeatSeconds: Math.max(10, this.options_.heartbeatSeconds ?? 30),
        expireInSeconds: 3600,
        deleteAfterSeconds: 3600,
      })
      return boss
    })()
    this.queuesReady_.catch(() => {
      this.queuesReady_ = undefined
    })
    return this.queuesReady_
  }

  private hasSubscribers(name: string): boolean {
    return Boolean(this.eventToSubscribersMap.get(name)?.length || this.eventToSubscribersMap.get("*")?.length)
  }

  /** Same precedence as RedisEventBusService.buildEvents: message options, emit options, module defaults. */
  protected buildEvents(messages: Message[], options: EmitJobOptions = {}): StagedEvent[] {
    const base: EmitJobOptions = {
      priority: options.internal ? EventPriority.LOWEST : EventPriority.DEFAULT,
      ...this.jobOptions_,
      ...options,
    }
    return messages.map((message) => {
      const opts: EmitJobOptions = { ...base, ...(message.options ?? {}) }
      if (opts.priority !== undefined && opts.priority !== null && (opts.priority < 1 || opts.priority > EventPriority.LOWEST)) {
        this.logger_.warn(`Invalid priority value: ${opts.priority} for event ${message.name}. Must be between 1 and ${EventPriority.LOWEST}`)
        opts.priority = EventPriority.DEFAULT
      }
      return {
        name: message.name,
        opts,
        data: {
          name: message.name,
          data: message.data,
          metadata: message.metadata as Record<string, unknown> | undefined,
          attempts: Math.max(1, Math.trunc(Number(opts.attempts ?? 1)) || 1),
          internal: Boolean(opts.internal),
        },
      }
    })
  }

  /** BullMQ-style options to pg-boss's. */
  protected toSendOptions(opts: EmitJobOptions, attempts: number): SendOptions {
    const backoff = typeof opts.backoff === "number" ? { type: "fixed", delay: opts.backoff } : opts.backoff
    const retryDelaySeconds = Math.max(1, Math.ceil((backoff?.delay ?? 1000) / 1000))
    return {
      // One retry more than Medusa asked for, used only when a worker dies
      // mid-event (pg-boss fails the attempt when its heartbeat stops). The
      // handler counts Medusa's attempts itself and dead-letters at the last.
      retryLimit: attempts,
      retryDelay: retryDelaySeconds,
      retryBackoff: backoff?.type === "exponential",
      retryDelayMax: 300,
      // pg-boss runs higher numbers first; BullMQ runs lower numbers first.
      priority: EventPriority.LOWEST - (opts.priority ?? EventPriority.DEFAULT),
      ...(opts.delay ? { startAfter: Math.ceil(Number(opts.delay) / 1000) } : {}),
    }
  }

  protected async addJobs(events: StagedEvent[]): Promise<void> {
    if (!events.length) return
    const boss = await this.queues()
    await Promise.all(
      events.map(async ({ data, opts }) => {
        const send = this.toSendOptions(opts, data.attempts)
        if (opts.jobId) send.id = jobUuid(`event:${opts.jobId}`)
        await boss.send(this.queueName_, data, send)
      })
    )
  }

  async emit<T = unknown>(eventsData: Message<T> | Message<T>[], options: Record<string, unknown> = {}): Promise<void> {
    const messages = (Array.isArray(eventsData) ? eventsData : [eventsData]).map((message) => ({
      ...message,
      metadata: this.withCreatedAtMetadata(message.metadata),
    }))
    const { groupedEventsTTL: rawTtl = 600, ...emitOptions } = options as EmitJobOptions
    const groupedEventsTTL = Math.min(Math.max(Number(rawTtl) || 600, 1), 7 * 24 * 3600)

    const direct = messages.filter((message) => !isPresent(message.metadata?.eventGroupId))
    const grouped = new Map<string, Message[]>()
    for (const message of messages) {
      const groupId = message.metadata?.eventGroupId
      if (!isPresent(groupId)) continue
      const list = grouped.get(groupId as string) ?? []
      list.push(message as Message)
      grouped.set(groupId as string, list)
    }

    const work: Promise<void>[] = []
    if (direct.length) {
      direct.forEach((message) => void this.callInterceptors(message, { isGrouped: false }))
      const withSubscribers = direct
        .filter((message) => this.hasSubscribers(message.name))
        .map((message) => ({ ...message, metadata: this.withPublishedAtMetadata(message.metadata) }))
      if (withSubscribers.length) work.push(this.addJobs(this.buildEvents(withSubscribers as Message[], emitOptions)))
    }
    for (const [groupId, list] of grouped) {
      work.push(this.groupEvents(groupId, this.buildEvents(list, emitOptions), Number(groupedEventsTTL)))
    }
    await Promise.all(work)
  }

  protected async groupEvents(groupId: string, events: StagedEvent[], ttlSeconds: number): Promise<void> {
    if (!events.length) return
    const values: unknown[] = []
    const rows = events.map((event, i) => {
      values.push(groupId, JSON.stringify(event), ttlSeconds)
      return `($${i * 3 + 1}, $${i * 3 + 2}, now() + make_interval(secs => $${i * 3 + 3}))`
    })
    await this.infra_.query(`insert into ${INFRA_SCHEMA}.event_group (group_id, event, expires_at) values ${rows.join(", ")}`, values)
  }

  protected async getGroupedEvents(groupId: string): Promise<StagedEvent[]> {
    const rows = await this.infra_.query<{ event: string }>(
      `select event from ${INFRA_SCHEMA}.event_group where group_id = $1 and expires_at > now() order by seq`,
      [groupId]
    )
    return rows.map((row) => JSON.parse(row.event) as StagedEvent)
  }

  async releaseGroupedEvents(eventGroupId: string): Promise<void> {
    const boss = await this.queues()
    // The staged rows are deleted and their jobs inserted in one
    // transaction: a crash between the two cannot lose the group, and two
    // releases of the same group (a retried workflow step) cannot both
    // publish it, because the second finds the rows gone or waits on their locks.
    const events = await this.infra_.transaction(async (client) => {
      const { rows } = await client.query<{ event: string; seq: string }>(
        `delete from ${INFRA_SCHEMA}.event_group where group_id = $1 and expires_at > now() returning event, seq`,
        [eventGroupId]
      )
      const staged = rows
        .sort((a, b) => Number(a.seq) - Number(b.seq))
        .map((row) => JSON.parse(row.event) as StagedEvent)
        .filter((event) => event && event.data)
      const withSubscribers = staged
        .filter((event) => this.hasSubscribers(event.name))
        .map((event) => ({
          ...event,
          data: { ...event.data, metadata: this.withPublishedAtMetadata(event.data.metadata) },
        }))
      const db = { executeSql: (text: string, values?: unknown[]) => client.query(text, values as unknown[]) }
      for (const { data, opts } of withSubscribers) {
        const send = this.toSendOptions(opts, data.attempts)
        if (opts.jobId) send.id = jobUuid(`event:${opts.jobId}`)
        await boss.send(this.queueName_, data, { ...send, db })
      }
      return staged
    })
    for (const event of events) {
      void this.callInterceptors(
        { name: event.name, data: event.data.data, metadata: event.data.metadata },
        { isGrouped: true, eventGroupId }
      )
    }
  }

  async clearGroupedEvents(eventGroupId: string, { eventNames }: { eventNames?: string[] } = {}): Promise<void> {
    if (!eventGroupId) return
    if (eventNames?.length) {
      await this.infra_.query(
        `delete from ${INFRA_SCHEMA}.event_group where group_id = $1 and (event::jsonb)->>'name' = any($2::text[])`,
        [eventGroupId, eventNames]
      )
      return
    }
    await this.infra_.query(`delete from ${INFRA_SCHEMA}.event_group where group_id = $1`, [eventGroupId])
  }

  protected async startWorker(): Promise<void> {
    const boss = await this.queues()
    this.workerId_ = await boss.work<EventJobData>(
      this.queueName_,
      {
        perJobResults: true,
        // A worker waits a polling interval after a fetch that was not full,
        // so one-job batches cap it at two events a second. Batches handled
        // side by side, fetched back to back while they come back full, keep
        // up with a catalog import's thousand events. The batch is also the
        // number of subscribers running at once, and each may hold one of
        // Medusa's pooled connections for a whole Locking Module execute(),
        // so it stays well under MEDUSA_DB_POOL_MAX (BullMQ ran one at a time).
        batchSize: Math.max(1, this.options_.concurrency ?? EVENT_BATCH),
        burstWhenBatchFull: true,
        localConcurrency: 1,
        pollingIntervalSeconds: Math.max(0.5, this.options_.pollingIntervalSeconds ?? 0.5),
      },
      async (jobs: Job<EventJobData>[]): Promise<JobResult[]> => Promise.all(jobs.map((job) => this.handle(job)))
    )
  }

  /** RedisEventBusService.worker_, with completed subscribers kept in medusa_infra.event_delivery. */
  protected async handle(job: Job<EventJobData>): Promise<JobResult> {
    const { name, data, metadata, attempts, internal } = job.data
    const subscribers = [...(this.eventToSubscribersMap.get(name) ?? []), ...(this.eventToSubscribersMap.get("*") ?? [])]
    const done = new Set(
      (
        await this.infra_.query<{ subscriber_id: string }>(
          `select subscriber_id from ${INFRA_SCHEMA}.event_delivery where job_id = $1`,
          [job.id]
        )
      ).map((row) => row.subscriber_id)
    )
    const pending = subscribers.filter((sub) => sub.id && !done.has(sub.id))
    const attempt = job.retryCount + 1
    const isFinal = attempt >= attempts

    if (!internal) {
      if (attempt > 1) this.logger_.info(`Retrying ${name} which has ${subscribers.length} subscribers (${pending.length} of them failed)`)
      else this.logger_.info(`Processing ${name} which has ${subscribers.length} subscribers`)
    }

    const event = { name, data, metadata: this.parseEventMetadataDates(metadata as never) }
    const failed: string[] = []
    await Promise.all(
      pending.map(async ({ id, subscriber }) => {
        try {
          await subscriber(event)
          await this.infra_.query(
            `insert into ${INFRA_SCHEMA}.event_delivery (job_id, subscriber_id) values ($1, $2) on conflict do nothing`,
            [job.id, id]
          )
        } catch (error) {
          failed.push(id)
          this.logger_.warn(`An error occurred while processing ${name}:`)
          this.logger_.warn(error as never)
        }
      })
    )

    if (!failed.length) return { id: job.id, status: "completed" }
    if (!isFinal) {
      this.logger_.warn(`One or more subscribers of ${name} failed. Retrying...`)
      return { id: job.id, status: "failed", output: { failedSubscribers: failed, attempt } }
    }
    this.logger_.error(`Subscribers of ${name} still failed after ${attempts} attempts; the event is in ${this.deadLetterQueueName}.`)
    return { id: job.id, status: "deadletter", output: { failedSubscribers: failed, attempt } }
  }
}
