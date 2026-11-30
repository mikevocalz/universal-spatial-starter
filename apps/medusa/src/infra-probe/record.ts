import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { PROBE_GATE, PROBE_TABLE } from "./enabled"

type Knex = { raw(sql: string, bindings?: unknown[]): Promise<{ rows: Record<string, unknown>[] }> }

const knex = (container: MedusaContainer) => container.resolve<Knex>(ContainerRegistrationKeys.PG_CONNECTION)

/** One row per thing the probe saw, tagged with the process that saw it. */
export async function record(container: MedusaContainer, kind: string, ref: string): Promise<void> {
  await knex(container).raw(`insert into ${PROBE_TABLE} (kind, ref, pid, instance) values (?, ?, ?, ?)`, [
    kind,
    ref,
    process.pid,
    process.env.MEDUSA_INSTANCE_NAME ?? null,
  ])
}

export async function forget(container: MedusaContainer, kind: string, ref: string): Promise<void> {
  await knex(container).raw(`delete from ${PROBE_TABLE} where kind = ? and ref = ?`, [kind, ref])
}

export async function count(container: MedusaContainer, kind: string, ref: string): Promise<number> {
  const { rows } = await knex(container).raw(`select count(*)::int as n from ${PROBE_TABLE} where kind = ? and ref = ?`, [kind, ref])
  return Number(rows[0]?.n ?? 0)
}

/** A row the test inserts to tell a step how to behave on its next run. */
export async function gate(container: MedusaContainer, ref: string): Promise<string | null> {
  const { rows } = await knex(container).raw(`select mode from ${PROBE_GATE} where ref = ?`, [ref])
  return (rows[0]?.mode as string | undefined) ?? null
}
