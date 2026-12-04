import { createHash, randomUUID } from "node:crypto"

import { raw } from "@medusajs/framework/mikro-orm/core"
import {
  SkipCancelledExecutionError,
  SkipExecutionError,
  SkipStepAlreadyFinishedError,
  TransactionCheckpoint,
  type DistributedTransactionType,
  type IDistributedSchedulerStorage,
  type IDistributedTransactionStorage,
  type SchedulerOptions,
  type TransactionOptions,
  type TransactionStep,
} from "@medusajs/framework/orchestration"
import type { Logger, ModulesSdkTypes } from "@medusajs/framework/types"
import { isDefined, isPresent, MedusaError, promiseAll, TransactionState, TransactionStepState } from "@medusajs/framework/utils"
import { CronExpressionParser } from "cron-parser"
import type { Job, JobResult, PgBoss } from "../../infra/postgres/pg-boss"

import { INFRA_SCHEMA } from "../../infra/postgres/config"
import { jobUuid } from "../../infra/postgres/ids"
import { removeKeyedIfPending, sendKeyed } from "../../infra/postgres/jobs"
import type { PgInfra } from "../../infra/postgres/runtime"

// A port of RedisDistributedTransactionStorage
// (@medusajs/workflow-engine-redis dist/utils/workflow-orchestrator-storage.js)
// to Postgres. It implements the same two contracts,
// IDistributedTransactionStorage and IDistributedSchedulerStorage
// (@medusajs/orchestration dist/transaction/datastore/abstract-storage.d.ts),
// and keeps the Redis version's logic method for method. What Redis held:
//
//   Redis                               here
//   checkpoint key (SET … EX ttl [NX])  medusa_infra.workflow_checkpoint
//   key:lock (SET NX EX 2)              medusa_infra.workflow_lease
//   BullMQ main queue (retries,         pg-boss queue medusa-workflows
//     step and transaction timeouts)
//   BullMQ job queue (schedules)        pg-boss queue medusa-workflows-jobs
//                                       + medusa_infra.workflow_schedule
//   BullMQ cleaner (every 30 min)       a timer in each worker process
//
// Everything above survives a restart; the Redis keys needed Redis
// persistence for that.

enum JobType {
  SCHEDULE = "schedule",
  RETRY = "retry",
  STEP_TIMEOUT = "step_timeout",
  TRANSACTION_TIMEOUT = "transaction_timeout",
}

const THIRTY_MINUTES_IN_MS = 30 * 60 * 1000
const LEASE_SECONDS = 2

const doneStates = new Set<string>([
  TransactionStepState.DONE,
  TransactionStepState.REVERTED,
  TransactionStepState.FAILED,
  TransactionStepState.SKIPPED,
  TransactionStepState.SKIPPED_FAILURE,
  TransactionStepState.TIMEOUT,
])
const finishedStates = new Set<string>([TransactionState.DONE, TransactionState.FAILED, TransactionState.REVERTED])
const failedStates = new Set<string>([TransactionState.FAILED, TransactionState.REVERTED])

type TransactionJobData = {
  workflowId: string
  transactionId: string
  transactionMetadata?: Record<string, unknown>
  stepId?: string
}

type ScheduleJobData = { jobId: string; scheduledFor: string; optionsHash: string }

type StoredCheckpoint = { flow: TransactionCheckpoint["flow"]; errors: TransactionCheckpoint["errors"] }

// The orchestrator is Medusa's own class; only `run` is called here.
type Orchestrator = {
  run(workflowId: string, options: Record<string, unknown>): Promise<unknown>
}

export type WorkflowEnginePostgresOptions = {
  /** pg-boss queue for retries and timeouts. */
  queueName?: string
  /** pg-boss queue for scheduled workflows. */
  jobQueueName?: string
  /** Jobs one worker process runs at once, per queue. */
  concurrency?: number
  pollingIntervalSeconds?: number
  /** A worker silent this long is taken as dead and its job retried elsewhere (pg-boss minimum 10). */
  heartbeatSeconds?: number
}

type Dependencies = {
  workflowExecutionService: ModulesSdkTypes.IMedusaInternalService<any>
  workflowPgInfra: PgInfra
  workflowEnginePostgresOptions?: WorkflowEnginePostgresOptions
  logger: Logger
  isWorkerMode: boolean
}

function nextIntervalStart(interval: number, from = Date.now()): number {
  // BullMQ's `every` schedulers fire at interval boundaries (Redis storage, getNextIntervalStart).
  return (Math.floor(from / interval) + 1) * interval
}

/** JSON with sorted keys: jsonb reorders object keys, so a plain stringify of the stored row would not match. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`
  if (value && typeof value === "object") {
    return `{${Object.keys(value as Record<string, unknown>)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((value as Record<string, unknown>)[k])}`)
      .join(",")}}`
  }
  return JSON.stringify(value)
}

function hashCanonicalOptions(options: SchedulerOptions): string {
  return createHash("sha1").update(canonical(options)).digest("hex").slice(0, 16)
}

export function optionsHash(options: SchedulerOptions): string {
  // Match the on-disk JSON shape (e.g. JobLoader supplies an undefined
  // numberOfExecutions for a string cron, which jsonb cannot store).
  return hashCanonicalOptions(JSON.parse(JSON.stringify(options)) as SchedulerOptions)
}

function matchesScheduleOptions(options: SchedulerOptions, hash: string): boolean {
  if (optionsHash(options) === hash) return true
  // A queued pre-upgrade cron slot keeps its stable job ID when a worker
  // re-registers it. Accept only the legacy JobLoader representation of
  // these same persisted options, not a different cron or execution limit.
  return "cron" in options && options.numberOfExecutions === undefined &&
    hashCanonicalOptions({ ...options, numberOfExecutions: undefined }) === hash
}

export class PostgresDistributedTransactionStorage implements IDistributedTransactionStorage, IDistributedSchedulerStorage {
  private readonly workflowExecutionService_: Dependencies["workflowExecutionService"]
  private readonly logger_: Logger
  private readonly infra_: PgInfra
  private readonly isWorkerMode_: boolean
  private readonly queueName: string
  private readonly jobQueueName: string
  private readonly options_: WorkflowEnginePostgresOptions
  private workflowOrchestratorService_: Orchestrator | undefined
  private queues_: Promise<PgBoss> | undefined
  private workerIds_: string[] = []
  private cleaner_: NodeJS.Timeout | undefined
  /** Schedule registrations still being written. */
  private readonly registering_ = new Set<Promise<void>>()
  /** Schedules whose last registration failed, by job id. */
  private readonly failedSchedules_ = new Map<string, Error>()

  constructor({ workflowExecutionService, workflowPgInfra, workflowEnginePostgresOptions, logger, isWorkerMode }: Dependencies) {
    this.workflowExecutionService_ = workflowExecutionService
    this.logger_ = logger
    this.infra_ = workflowPgInfra
    this.isWorkerMode_ = isWorkerMode
    this.options_ = workflowEnginePostgresOptions ?? {}
    this.queueName = this.options_.queueName ?? "medusa-workflows"
    this.jobQueueName = this.options_.jobQueueName ?? "medusa-workflows-jobs"
  }

  setWorkflowOrchestratorService(workflowOrchestratorService: Orchestrator): void {
    this.workflowOrchestratorService_ = workflowOrchestratorService
  }

  private queues(): Promise<PgBoss> {
    this.queues_ ??= (async () => {
      const boss = await this.infra_.boss()
      const heartbeatSeconds = Math.max(10, this.options_.heartbeatSeconds ?? 30)
      // A crashed worker's job is retried (heartbeat lost); a job that throws
      // is retried twice with backoff. executeTransaction re-reads the
      // checkpoint, so running it again is safe.
      await boss.createQueue(this.queueName, {
        heartbeatSeconds,
        expireInSeconds: 3600,
        retryLimit: 2,
        retryDelay: 1,
        retryBackoff: true,
        deleteAfterSeconds: 3600,
      })
      // A schedule run is never retried (BullMQ attempts: 1); the next run is
      // already queued before this one starts.
      await boss.createQueue(this.jobQueueName, {
        heartbeatSeconds,
        expireInSeconds: 3600,
        retryLimit: 0,
        deleteAfterSeconds: 24 * 3600,
      })
      return boss
    })()
    this.queues_.catch(() => {
      this.queues_ = undefined
    })
    return this.queues_
  }

  async onApplicationStart(): Promise<void> {
    if (!this.isWorkerMode_) return
    // The jobs loader registers every scheduled workflow just before this
    // hook, and WorkflowManager does not await those writes. Waiting for them
    // here means the app only counts as started once its schedules are
    // stored, so nothing that follows the start (a deploy's health check, a
    // test harness copying the database) races them. A schedule that could
    // not be stored fails the start instead of going missing.
    while (this.registering_.size) await Promise.all(this.registering_)
    if (this.failedSchedules_.size) {
      const failed = [...this.failedSchedules_].map(([jobId, error]) => `${jobId}: ${error.message}`)
      throw new Error(`[workflow-engine-postgres] could not store scheduled jobs (${failed.join("; ")})`)
    }
    const boss = await this.queues()
    const allowedJobs = new Set<string>([JobType.RETRY, JobType.STEP_TIMEOUT, JobType.TRANSACTION_TIMEOUT])
    // Batches handled side by side; see the event bus for why batch size 1
    // is slow and why the batch stays small.
    const work = {
      batchSize: Math.max(1, this.options_.concurrency ?? 3),
      burstWhenBatchFull: true,
      localConcurrency: 1,
      pollingIntervalSeconds: Math.max(0.5, this.options_.pollingIntervalSeconds ?? 0.5),
    }
    // Per-job results: one job that throws is retried alone, not with its batch.
    const settle = async (job: { id: string }, run: () => Promise<void>): Promise<JobResult> => {
      try {
        await run()
        return { id: job.id, status: "completed" }
      } catch (error) {
        if (SkipExecutionError.isSkipExecutionError(error as Error)) return { id: job.id, status: "completed" }
        this.logger_.warn(`[workflow-engine-postgres] job ${job.id} failed: ${(error as Error).message}`)
        return { id: job.id, status: "failed", output: { message: (error as Error).message } }
      }
    }
    this.workerIds_.push(
      await boss.work<TransactionJobData & { type: JobType }>(this.queueName, { ...work, perJobResults: true }, async (jobs) =>
        Promise.all(
          jobs.map((job) =>
            settle(job, async () => {
              this.logger_.debug?.(`executing job ${job.data.type} for ${job.data.workflowId} from queue ${this.queueName}`)
              if (!allowedJobs.has(job.data.type)) return
              await this.executeTransaction(job.data.workflowId, job.data.transactionId, job.data.transactionMetadata)
            })
          )
        )
      )
    )
    this.workerIds_.push(
      await boss.work<ScheduleJobData>(this.jobQueueName, { ...work, perJobResults: true }, async (jobs) =>
        Promise.all(jobs.map((job) => settle(job, () => this.runScheduledJob(job))))
      )
    )
    this.infra_.startSweeper()
    this.cleaner_ = setInterval(() => {
      this.clearExpiredExecutions().catch((error: Error) => this.logger_.warn(`[workflow-engine-postgres] cleaner: ${error.message}`))
    }, THIRTY_MINUTES_IN_MS)
    this.cleaner_.unref()
  }

  async onApplicationPrepareShutdown(): Promise<void> {
    // Let running jobs finish, as the Redis storage's worker.close() does.
    if (this.cleaner_) clearInterval(this.cleaner_)
    const boss = await this.queues_?.catch(() => undefined)
    if (!boss) return
    await Promise.all(
      [this.queueName, this.jobQueueName].map((name) => boss.offWork(name, { wait: true }).catch(() => undefined))
    )
    this.workerIds_ = []
  }

  async onApplicationShutdown(): Promise<void> {
    await this.infra_.release("workflowPgInfra")
  }

  private async saveToDb(data: TransactionCheckpoint, retentionTime?: number): Promise<void> {
    const isNotStarted = data.flow.state === TransactionState.NOT_STARTED
    const asyncVersion = data.flow._v
    const isFinished = finishedStates.has(data.flow.state)
    const isWaitingToCompensate = data.flow.state === TransactionState.WAITING_TO_COMPENSATE
    const isFlowInvoking = data.flow.state === TransactionState.INVOKING
    const stepsArray = Object.values(data.flow.steps) as TransactionStep[]
    let currentStep: TransactionStep | undefined
    const targetStates = isFlowInvoking
      ? new Set<string>([TransactionStepState.INVOKING, TransactionStepState.DONE, TransactionStepState.FAILED])
      : new Set<string>([TransactionStepState.COMPENSATING])

    for (let i = stepsArray.length - 1; i >= 0; i--) {
      const step = stepsArray[i]!
      if (step.id === "_root") break
      if (targetStates.has(step.invoke?.state) && !currentStep) {
        currentStep = step
        break
      }
    }

    let shouldStoreCurrentSteps = false
    if (currentStep) {
      for (const step of stepsArray) {
        if (step.id === "_root") continue
        if (step.depth === currentStep.depth && step?.definition?.store === true) {
          shouldStoreCurrentSteps = true
          break
        }
      }
    }

    if (!(isNotStarted || isFinished || isWaitingToCompensate) && !shouldStoreCurrentSteps && !asyncVersion) return

    await this.workflowExecutionService_.upsert([
      {
        workflow_id: data.flow.modelId,
        transaction_id: data.flow.transactionId,
        run_id: data.flow.runId,
        execution: data.flow,
        context: { data: data.context, errors: data.errors },
        state: data.flow.state,
        retention_time: retentionTime,
      },
    ])
  }

  private async deleteFromDb(data: TransactionCheckpoint): Promise<void> {
    await this.workflowExecutionService_.delete([{ run_id: data.flow.runId }])
  }

  private async executeTransaction(workflowId: string, transactionId: string, transactionMetadata: Record<string, unknown> = {}) {
    return await this.workflowOrchestratorService_!.run(workflowId, {
      transactionId,
      logOnError: true,
      throwOnError: false,
      context: {
        eventGroupId: transactionMetadata.eventGroupId,
        parentStepIdempotencyKey: transactionMetadata.parentStepIdempotencyKey,
        preventReleaseEvents: transactionMetadata.preventReleaseEvents,
      },
    })
  }

  private async executeScheduledJob(jobId: string, scheduledFor: Date): Promise<void> {
    try {
      await this.workflowOrchestratorService_!.run(jobId, {
        logOnError: true,
        input: { scheduledFor: scheduledFor.toISOString() },
      })
    } catch (e) {
      if (e instanceof MedusaError && e.type === MedusaError.Types.NOT_FOUND) {
        this.logger_?.warn(`Tried to execute a scheduled workflow with ID ${jobId} that does not exist, removing it from the scheduler.`)
        await this.remove(jobId)
        return
      }
      throw e
    }
  }

  /** The stored checkpoint (the Redis key), ignoring an expired one as Redis would. */
  private async rawGet(key: string): Promise<string | null> {
    const [row] = await this.infra_.query<{ data: string }>(
      `select data from ${INFRA_SCHEMA}.workflow_checkpoint where key = $1 and (expires_at is null or expires_at > now())`,
      [key]
    )
    return row?.data ?? null
  }

  async get(
    key: string,
    options?: TransactionOptions & { isCancelling?: boolean; _cachedRawData?: string | null }
  ): Promise<TransactionCheckpoint | undefined> {
    const [, workflowId, transactionId] = key.split(":")
    const [trx, rawData] = await promiseAll([
      this.workflowExecutionService_
        .list(
          { workflow_id: workflowId, transaction_id: transactionId },
          { select: ["execution", "context"], order: { id: "desc" }, take: 1 }
        )
        .then((rows: any[]) => rows[0])
        .catch(() => undefined),
      options?._cachedRawData !== undefined ? Promise.resolve(options._cachedRawData) : this.rawGet(key),
    ])

    if (trx) {
      let flow: StoredCheckpoint["flow"] | undefined
      let errors: StoredCheckpoint["errors"] | undefined
      if (rawData) {
        const data = JSON.parse(rawData) as StoredCheckpoint
        flow = data.flow
        errors = data.errors
      }
      const { idempotent } = options ?? {}
      const execution = trx.execution
      if (!idempotent) {
        const isFailedOrReverted = failedStates.has(execution.state)
        const isDone = execution.state === TransactionState.DONE
        const isCancellingAndFailedOrReverted = options?.isCancelling && isFailedOrReverted
        const isNotCancellingAndDoneOrFailedOrReverted = !options?.isCancelling && (isDone || isFailedOrReverted)
        if (isCancellingAndFailedOrReverted || isNotCancellingAndDoneOrFailedOrReverted) return
      }
      return new TransactionCheckpoint(flow ?? trx.execution, trx.context?.data, errors ?? trx.context?.errors)
    }
    return
  }

  async save(key: string, data: TransactionCheckpoint, ttl?: number, options?: TransactionOptions): Promise<TransactionCheckpoint> {
    const { retentionTime } = (options ?? {}) as { retentionTime?: number }
    let lockAcquired = false
    let storedData: TransactionCheckpoint | undefined
    const leaseOwner = randomUUID()

    if (data.flow._v) {
      lockAcquired = await this.acquireLease(key, leaseOwner)
      if (!lockAcquired) throw new Error("Lock not acquired")
    }

    try {
      if (lockAcquired) {
        storedData = await this.get(key, { isCancelling: !!data.flow.cancelledAt } as never)
        TransactionCheckpoint.mergeCheckpoints(data, storedData)
      }

      const hasFinished = finishedStates.has(data.flow.state)
      await this.preventRaceConditionExecutionIfNecessary({ data, key, options, storedData })

      // Only insert if absent, as Redis SET NX does.
      const shouldSetNX = data.flow.state === TransactionState.NOT_STARTED && !data.flow.transactionId.startsWith("auto-")

      if (retentionTime) Object.assign(data, { retention_time: retentionTime })

      const persist = async () => {
        if (hasFinished) {
          await this.infra_.query(`delete from ${INFRA_SCHEMA}.workflow_checkpoint where key = $1`, [key])
          return
        }
        const stringified = JSON.stringify({ errors: data.errors, flow: data.flow })
        const expires = ttl ? `now() + ($3 || ' seconds')::interval` : "null"
        const values = ttl ? [key, stringified, ttl] : [key, stringified]
        if (shouldSetNX) {
          // An expired row counts as absent, as an expired Redis key does.
          const rows = await this.infra_.query(
            `insert into ${INFRA_SCHEMA}.workflow_checkpoint as c (key, data, expires_at) values ($1, $2, ${expires})
             on conflict (key) do update set data = excluded.data, expires_at = excluded.expires_at, updated_at = now()
               where c.expires_at is not null and c.expires_at <= now()
             returning key`,
            values
          )
          if (!rows.length) {
            throw new SkipExecutionError("Transaction already started for transactionId: " + data.flow.transactionId)
          }
          return
        }
        await this.infra_.query(
          `insert into ${INFRA_SCHEMA}.workflow_checkpoint (key, data, expires_at) values ($1, $2, ${expires})
           on conflict (key) do update set data = excluded.data, expires_at = excluded.expires_at, updated_at = now()`,
          values
        )
      }

      if (hasFinished && !retentionTime) {
        if (!data.flow.metadata?.parentStepIdempotencyKey) {
          await promiseAll([this.deleteFromDb(data), persist()])
        } else {
          await promiseAll([this.saveToDb(data, retentionTime), persist()])
        }
      } else {
        await promiseAll([this.saveToDb(data, retentionTime), persist()])
      }
      return data
    } finally {
      if (lockAcquired) await this.releaseLease(key, leaseOwner)
    }
  }

  /** SET key:lock 1 EX 2 NX: taken if absent or expired. The owner token keeps a late release from freeing someone else's lease. */
  private async acquireLease(key: string, owner: string): Promise<boolean> {
    const rows = await this.infra_.query(
      `insert into ${INFRA_SCHEMA}.workflow_lease as l (key, owner, expires_at) values ($1, $3, now() + make_interval(secs => $2))
       on conflict (key) do update set owner = excluded.owner, expires_at = excluded.expires_at where l.expires_at <= now()
       returning key`,
      [key, LEASE_SECONDS, owner]
    )
    return rows.length > 0
  }

  private async releaseLease(key: string, owner: string): Promise<void> {
    await this.infra_.query(`delete from ${INFRA_SCHEMA}.workflow_lease where key = $1 and owner = $2`, [key, owner])
  }

  private async preventRaceConditionExecutionIfNecessary({
    data,
    key,
    options,
    storedData,
  }: {
    data: TransactionCheckpoint
    key: string
    options?: TransactionOptions
    storedData?: TransactionCheckpoint
  }): Promise<void> {
    const isInitialCheckpoint = data.flow.state === TransactionState.NOT_STARTED
    const currentFlow = data.flow
    let data_: any = storedData ?? {}
    if (!storedData) {
      const rawData = await this.rawGet(key)
      if (rawData) {
        data_ = JSON.parse(rawData)
      } else {
        const getOptions = { ...options, isCancelling: !!data.flow.cancelledAt, _cachedRawData: rawData }
        data_ = (await this.get(key, getOptions as never)) ?? { flow: {} }
      }
    }
    const { flow: latestUpdatedFlow } = data_

    const stepId = (options as { stepId?: string } | undefined)?.stepId
    if (stepId) {
      const currentStep = data.flow.steps[stepId]
      const latestStep = latestUpdatedFlow.steps?.[stepId]
      if (latestStep && currentStep) {
        const isCompensating = data.flow.state === TransactionState.COMPENSATING
        const latestState = isCompensating ? latestStep.compensate?.state : latestStep.invoke?.state
        if (doneStates.has(latestState)) {
          throw new SkipStepAlreadyFinishedError(`Step ${stepId} already finished by another execution`)
        }
      }
    }

    if (!isInitialCheckpoint && !isPresent(latestUpdatedFlow) && !data.flow.metadata?.parentStepIdempotencyKey) {
      // The finished execution deleted the checkpoint already.
      throw new SkipExecutionError("Already finished by another execution")
    }

    if (!!latestUpdatedFlow.cancelledAt && currentFlow.cancelledAt == null) {
      throw new SkipCancelledExecutionError("Workflow execution has been cancelled during the execution")
    }
  }

  // ---- delayed jobs (the Redis storage's BullMQ main queue) ----

  /** The Redis storage's job id, before it swaps ":" for "|" (getLegacyJobId). */
  private jobKey(type: JobType, transaction: DistributedTransactionType, step?: TransactionStep, interval?: number): string {
    const key = [type, transaction.modelId, transaction.transactionId]
    if (step) {
      key.push(step.id)
      if (type !== JobType.STEP_TIMEOUT) key.push(String(step.attempts))
      if (type === JobType.RETRY && isDefined(interval) && interval > 0) key.push("retry")
      if (step.isCompensating()) key.push("compensate")
    }
    return key.join(":")
  }

  private async enqueue(type: JobType, transaction: DistributedTransactionType, step: TransactionStep | undefined, delaySeconds: number, interval?: number) {
    const boss = await this.queues()
    const data: TransactionJobData & { type: JobType } = {
      type,
      workflowId: transaction.modelId,
      transactionId: transaction.transactionId,
      transactionMetadata: transaction.getFlow().metadata as Record<string, unknown>,
      ...(step ? { stepId: step.id } : {}),
    }
    await sendKeyed(boss, this.queueName, this.jobKey(type, transaction, step, interval), data, {
      ...(delaySeconds > 0 ? { startAfter: Math.ceil(delaySeconds) } : {}),
    })
  }

  private async removeJob(type: JobType, transaction: DistributedTransactionType, step?: TransactionStep, interval?: number) {
    const boss = await this.queues()
    await removeKeyedIfPending(boss, this.queueName, this.jobKey(type, transaction, step, interval))
  }

  async scheduleRetry(transaction: DistributedTransactionType, step: TransactionStep, _timestamp: number, interval: number): Promise<void> {
    await this.enqueue(JobType.RETRY, transaction, step, interval > 0 ? interval : 0, interval)
  }

  async clearRetry(transaction: DistributedTransactionType, step: TransactionStep): Promise<void> {
    const interval = step.definition.retryInterval || step.definition.retryIntervalAwaiting || 0
    await this.removeJob(JobType.RETRY, transaction, step, interval)
  }

  async scheduleTransactionTimeout(transaction: DistributedTransactionType, _timestamp: number, interval: number): Promise<void> {
    await this.enqueue(JobType.TRANSACTION_TIMEOUT, transaction, undefined, interval)
  }

  async clearTransactionTimeout(transaction: DistributedTransactionType): Promise<void> {
    await this.removeJob(JobType.TRANSACTION_TIMEOUT, transaction)
  }

  async scheduleStepTimeout(transaction: DistributedTransactionType, step: TransactionStep, _timestamp: number, interval: number): Promise<void> {
    await this.enqueue(JobType.STEP_TIMEOUT, transaction, step, interval)
  }

  async clearStepTimeout(transaction: DistributedTransactionType, step: TransactionStep): Promise<void> {
    await this.removeJob(JobType.STEP_TIMEOUT, transaction, step)
  }

  // ---- scheduler (IDistributedSchedulerStorage) ----

  private nextRunAt(options: SchedulerOptions, from = Date.now()): number {
    if ("cron" in options && options.cron) {
      return CronExpressionParser.parse(options.cron, { currentDate: new Date(from) }).next().toDate().getTime()
    }
    const interval = (options as { interval: number }).interval
    return nextIntervalStart(interval, from)
  }

  private async enqueueScheduleRun(boss: PgBoss, jobId: string, options: SchedulerOptions, from = Date.now()) {
    const runAt = this.nextRunAt(options, from)
    const data: ScheduleJobData = { jobId, scheduledFor: new Date(runAt).toISOString(), optionsHash: optionsHash(options) }
    // The id names the slot, so every instance that schedules the same job
    // for the same moment queues it once, and a slot that already ran (a
    // worker restarting inside it) is never queued again.
    await boss.send(this.jobQueueName, data, { id: jobUuid(`${JobType.SCHEDULE}:${jobId}:${runAt}`), startAfter: new Date(runAt) })
  }

  async schedule(jobDefinition: string | { jobId: string }, schedulerOptions: SchedulerOptions): Promise<void> {
    const jobId = typeof jobDefinition === "string" ? jobDefinition : jobDefinition.jobId
    if ("cron" in schedulerOptions && "interval" in schedulerOptions) {
      throw new Error(`Unable to register a job with both scheduler options interval and cron.`)
    }
    // As in the Redis storage, only worker-mode processes keep the schedule.
    if (!this.isWorkerMode_) return
    // WorkflowManager.register calls this without awaiting it, so the write is
    // tracked here and onApplicationStart waits for it (see there).
    const write = this.storeSchedule(jobId, schedulerOptions)
    const tracked: Promise<void> = write
      .then(
        () => void this.failedSchedules_.delete(jobId),
        (error: Error) => void this.failedSchedules_.set(jobId, error)
      )
      .finally(() => this.registering_.delete(tracked))
    this.registering_.add(tracked)
    await write
  }

  private async storeSchedule(jobId: string, schedulerOptions: SchedulerOptions): Promise<void> {
    const boss = await this.queues()
    // Same job id, same row: re-registering replaces the options, as
    // upsertJobScheduler does for the same key.
    // Every worker boot registers every schedule again. The count of runs
    // left only resets when the options change, so a job limited to N runs
    // does not start over at each deploy.
    await this.infra_.query(
      `insert into ${INFRA_SCHEMA}.workflow_schedule as s (job_id, options, remaining) values ($1, $2, $3)
       on conflict (job_id) do update set options = excluded.options,
         remaining = case when s.options = excluded.options then s.remaining else excluded.remaining end,
         updated_at = now()`,
      [jobId, JSON.stringify(schedulerOptions), schedulerOptions.numberOfExecutions ?? null]
    )
    const [row] = await this.infra_.query<{ remaining: number | null }>(
      `select remaining from ${INFRA_SCHEMA}.workflow_schedule where job_id = $1`,
      [jobId]
    )
    if (row && row.remaining !== null && row.remaining <= 0) return
    await this.enqueueScheduleRun(boss, jobId, schedulerOptions)
  }

  private async runScheduledJob(job: Job<ScheduleJobData>): Promise<void> {
    const { jobId, scheduledFor, optionsHash: hash } = job.data
    this.logger_.debug?.(`executing scheduled job ${jobId} from queue ${this.jobQueueName}`)
    const [row] = await this.infra_.query<{ options: SchedulerOptions; remaining: number | null }>(
      `select options, remaining from ${INFRA_SCHEMA}.workflow_schedule where job_id = $1`,
      [jobId]
    )
    // Removed, or re-registered with other options (that registration queued its own run).
    if (!row || !matchesScheduleOptions(row.options, hash)) return
    let exhausted = false
    if (row.remaining !== null) {
      const left = await this.infra_.query<{ remaining: number }>(
        `update ${INFRA_SCHEMA}.workflow_schedule set remaining = remaining - 1, updated_at = now()
         where job_id = $1 and remaining > 0 returning remaining`,
        [jobId]
      )
      if (!left.length) return
      exhausted = left[0]!.remaining <= 0
    }
    // Queue the next run first, so a crash in this one cannot end the schedule.
    const boss = await this.queues()
    const due = new Date(scheduledFor).getTime()
    if (!exhausted) await this.enqueueScheduleRun(boss, jobId, row.options, Math.max(due, Date.now()))
    await this.executeScheduledJob(jobId, new Date(scheduledFor))
  }

  async remove(jobId: string): Promise<void> {
    // A queued run finds no row and does nothing.
    await this.infra_.query(`delete from ${INFRA_SCHEMA}.workflow_schedule where job_id = $1`, [jobId])
  }

  async removeAll(): Promise<void> {
    await this.infra_.query(`delete from ${INFRA_SCHEMA}.workflow_schedule`)
  }

  async clearExpiredExecutions(): Promise<void> {
    await this.workflowExecutionService_.delete({
      retention_time: { $ne: null },
      updated_at: { $lte: raw(() => `CURRENT_TIMESTAMP - (INTERVAL '1 second' * "retention_time")`) },
      state: { $in: [TransactionState.DONE, TransactionState.FAILED, TransactionState.REVERTED] },
    })
  }
}
