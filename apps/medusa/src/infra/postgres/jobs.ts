import type { PgBoss, SendOptions } from "./pg-boss"

import { jobUuid } from "./ids"

const FINISHED = new Set(["completed", "failed", "cancelled"])
// `retry` means an attempt already started, which BullMQ counts in attemptsStarted.
const PENDING = new Set(["created"])

/**
 * Sends a job whose id is derived from `key`. While a job with that key is
 * pending or running, a second send is a no-op, as a repeated BullMQ jobId is.
 * BullMQ forgets a job when it completes (`removeOnComplete: true` in the
 * Redis modules), while pg-boss keeps finished jobs for `deleteAfterSeconds`,
 * so a finished job with the same key is deleted and the send goes through.
 */
export async function sendKeyed(
  boss: PgBoss,
  queue: string,
  key: string,
  data: object,
  options: SendOptions = {}
): Promise<string | null> {
  const id = jobUuid(key)
  for (let attempt = 0; attempt < 3; attempt++) {
    const sent = await boss.send(queue, data, { ...options, id })
    if (sent) return sent
    const [existing] = await boss.findJobs(queue, { id })
    // Pending or running: the job is already there, as BullMQ would say.
    if (existing && !FINISHED.has(existing.state)) return null
    // Finished: forget it and send again. Gone (maintenance deleted it
    // between the two calls): send again.
    if (existing) await boss.deleteJob(queue, id)
  }
  return null
}

/**
 * Removes the keyed job only if no worker has started it, as the Redis
 * engine's removeJob does (`attemptsStarted === 0`): a running job is the one
 * calling this, and deleting it would lose its completion.
 */
export async function removeKeyedIfPending(boss: PgBoss, queue: string, key: string): Promise<boolean> {
  const id = jobUuid(key)
  const [existing] = await boss.findJobs(queue, { id })
  if (!existing || !PENDING.has(existing.state)) return false
  await boss.deleteJob(queue, id)
  return true
}
