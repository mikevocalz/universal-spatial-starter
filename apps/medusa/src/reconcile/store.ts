import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateEntityId } from "@medusajs/framework/utils"

import type { ReconcileCounts, ReconcileFinding } from "./diff"

// Reconcile reports live in Medusa's own Postgres database, in one table the
// migration script src/migration-scripts/payload-reconcile-report.ts creates.
// Reads and writes go through Medusa's knex connection
// (ContainerRegistrationKeys.PG_CONNECTION) with bound parameters only.
// A table instead of a custom module: no module registration, no
// medusa-config.ts change, and the report is plain rows an operator can query.

export const REPORT_TABLE = "payload_reconcile_report"

/** Findings stored per report. The counts always cover every finding. */
export const MAX_STORED_FINDINGS = 1000

/** Reports older than this are pruned when a new one is written. Catalog data is never touched. */
export const REPORT_RETENTION_DAYS = 90

export type ReconcileState = "succeeded" | "drift" | "failed" | "not_configured"

export type ReconcileReport = ReconcileCounts & {
  id: string
  state: ReconcileState
  started_at: string
  finished_at: string
  findings: ReconcileFinding[]
  /** True when more findings existed than MAX_STORED_FINDINGS. */
  truncated: boolean
  /** For `failed`: why the run stopped. */
  error: string | null
}

export type ReconcileReportSummary = Omit<ReconcileReport, "findings">

/** The slice of Knex this file uses (knex's own types are not a direct dependency). */
type Builder = {
  insert(row: Record<string, unknown>): Promise<unknown>
  select(...columns: string[]): Builder
  where(column: string, op: string, value: unknown): Builder
  where(column: string, value: unknown): Builder
  orderBy(column: string, direction: "asc" | "desc"): Builder
  limit(n: number): Builder
  first(): Promise<Record<string, unknown> | undefined>
  del(): Promise<number>
  then: Promise<Record<string, unknown>[]>["then"]
}
type Knex = (table: string) => Builder

function db(container: MedusaContainer): Knex {
  return container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as unknown as Knex
}

const SUMMARY_COLUMNS = [
  "id",
  "state",
  "started_at",
  "finished_at",
  "medusa_products",
  "payload_documents",
  "missing_in_payload",
  "orphaned_in_payload",
  "variant_mismatches",
  "truncated",
  "error",
]

const iso = (value: unknown) => (value instanceof Date ? value.toISOString() : String(value))

function toSummary(row: Record<string, unknown>): ReconcileReportSummary {
  return {
    id: String(row.id),
    state: row.state as ReconcileState,
    started_at: iso(row.started_at),
    finished_at: iso(row.finished_at),
    medusa_products: Number(row.medusa_products),
    payload_documents: Number(row.payload_documents),
    missing_in_payload: Number(row.missing_in_payload),
    orphaned_in_payload: Number(row.orphaned_in_payload),
    variant_mismatches: Number(row.variant_mismatches),
    truncated: Boolean(row.truncated),
    error: (row.error as string | null) ?? null,
  }
}

/** Stores a finished run and prunes reports past the retention window. Returns the new report's id. */
export async function saveReport(container: MedusaContainer, report: Omit<ReconcileReport, "id" | "truncated">): Promise<string> {
  const id = generateEntityId(undefined, "precon")
  const truncated = report.findings.length > MAX_STORED_FINDINGS
  const knex = db(container)
  await knex(REPORT_TABLE).insert({
    id,
    state: report.state,
    started_at: report.started_at,
    finished_at: report.finished_at,
    medusa_products: report.medusa_products,
    payload_documents: report.payload_documents,
    missing_in_payload: report.missing_in_payload,
    orphaned_in_payload: report.orphaned_in_payload,
    variant_mismatches: report.variant_mismatches,
    findings: JSON.stringify(report.findings.slice(0, MAX_STORED_FINDINGS)),
    truncated,
    error: report.error,
  })
  const cutoff = new Date(Date.now() - REPORT_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString()
  await knex(REPORT_TABLE).where("started_at", "<", cutoff).del()
  return id
}

/** The newest reports, without their findings. */
export async function listReports(container: MedusaContainer, limit: number): Promise<ReconcileReportSummary[]> {
  const rows = await db(container)(REPORT_TABLE).select(...SUMMARY_COLUMNS).orderBy("started_at", "desc").limit(limit)
  return rows.map(toSummary)
}

/** One report with its findings, or null. */
export async function getReport(container: MedusaContainer, id: string): Promise<ReconcileReport | null> {
  const row = await db(container)(REPORT_TABLE).select(...SUMMARY_COLUMNS, "findings").where("id", id).first()
  if (!row) return null
  const findings = typeof row.findings === "string" ? (JSON.parse(row.findings) as ReconcileFinding[]) : ((row.findings as ReconcileFinding[]) ?? [])
  return { ...toSummary(row), findings }
}
