import { EventEmitter } from "node:events"

import { INFRA_SCHEMA } from "../../infra/postgres/config"
import type { PgInfra } from "../../infra/postgres/runtime"

const CHANNEL = "medusa_workflow_events"
// NOTIFY payloads must be under 8000 bytes; leave room for the envelope.
const INLINE_LIMIT = 7000

type Envelope = { c: string; m?: string; r?: string }

/**
 * Cross-instance workflow notifications over LISTEN/NOTIFY.
 *
 * Medusa's WorkflowOrchestratorService (@medusajs/workflow-engine-redis
 * dist/services/workflow-orchestrator.js) takes a publisher and a subscriber
 * and uses four calls on them: `subscriber.on("message", (channel, message))`,
 * `subscriber.subscribe(channel)`, `subscriber.unsubscribe(channel)` and
 * `publisher.publish(channel, message)`. This class provides exactly those,
 * so the orchestrator runs unchanged.
 *
 * Every Medusa channel travels on one Postgres channel with the Medusa
 * channel inside the payload: Postgres truncates channel names to 63 bytes,
 * and workflow ids can be longer. Payloads over the NOTIFY limit are stored
 * in medusa_infra.notification_payload and the NOTIFY carries their id.
 *
 * These messages tell a waiting caller that a workflow it started on another
 * instance has moved on. They are not the durable path: the workflow's state
 * is in workflow_execution and the checkpoint table, and its retries and
 * timeouts are pg-boss jobs.
 */
export class PgWorkflowPubSub extends EventEmitter {
  private readonly channels = new Set<string>()
  private listening: Promise<void> | undefined

  constructor(private readonly infra: PgInfra) {
    super()
  }

  private readonly onNotification = (payload: string) => {
    void this.dispatch(payload)
  }

  private async dispatch(payload: string): Promise<void> {
    let envelope: Envelope
    try {
      envelope = JSON.parse(payload) as Envelope
    } catch {
      return
    }
    if (!this.channels.has(envelope.c)) return
    let message = envelope.m
    if (message === undefined && envelope.r) {
      const [row] = await this.infra.query<{ payload: string }>(
        `select payload from ${INFRA_SCHEMA}.notification_payload where id = $1`,
        [envelope.r]
      )
      message = row?.payload
    }
    if (message !== undefined) this.emit("message", envelope.c, message)
  }

  async subscribe(channel: string): Promise<void> {
    this.channels.add(channel)
    this.listening ??= this.infra.listener().listen(CHANNEL, this.onNotification)
    await this.listening
  }

  async unsubscribe(channel: string): Promise<void> {
    this.channels.delete(channel)
  }

  async publish(channel: string, message: string): Promise<void> {
    const inline = JSON.stringify({ c: channel, m: message } satisfies Envelope)
    if (Buffer.byteLength(inline, "utf8") <= INLINE_LIMIT) {
      await this.infra.notify(CHANNEL, inline)
      return
    }
    const [row] = await this.infra.query<{ id: string }>(
      `insert into ${INFRA_SCHEMA}.notification_payload (payload) values ($1) returning id`,
      [message]
    )
    await this.infra.notify(CHANNEL, JSON.stringify({ c: channel, r: row!.id } satisfies Envelope))
  }

  async close(): Promise<void> {
    this.channels.clear()
    await this.infra.listener().unlisten(CHANNEL, this.onNotification)
  }
}
