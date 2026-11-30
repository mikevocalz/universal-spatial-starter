// The nightly reconcile's latest report (Prompt 3, M7), under Settings >
// Payload. Read-only: the job writes reports, this lists what it found. The
// fix for drift is the Sync now button above it.
import { Alert, Container, Heading, Skeleton, StatusBadge, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"

import { errorText, sdk } from "../lib/sdk"
import type { ReconcileFinding, ReconcileReport, ReconcileReportSummary } from "../lib/types"

const STATE: Record<ReconcileReportSummary["state"], { label: string; color: "green" | "orange" | "red" | "grey" }> = {
  succeeded: { label: "In step", color: "green" },
  drift: { label: "Drift found", color: "orange" },
  failed: { label: "Did not run", color: "red" },
  not_configured: { label: "Not connected", color: "grey" },
}

const SHOWN = 25

function describe(finding: ReconcileFinding): string {
  switch (finding.kind) {
    case "missing_in_payload":
      return `${finding.handle} (${finding.medusa_id}) has no Payload document.`
    case "orphaned_in_payload":
      return finding.medusa_id
        ? `Payload document ${finding.payload_id} (${finding.handle ?? "no handle"}) points at ${finding.medusa_id}, which Medusa no longer has.`
        : `Payload document ${finding.payload_id} (${finding.handle ?? "no handle"}) is not linked to any Medusa product.`
    case "variant_mismatch": {
      const parts = [
        finding.missing_variant_ids.length ? `${finding.missing_variant_ids.length} variant(s) missing in Payload` : "",
        finding.extra_variant_ids.length ? `${finding.extra_variant_ids.length} extra in Payload` : "",
        finding.title_mismatches.length ? `${finding.title_mismatches.length} title(s) differ` : "",
      ].filter(Boolean)
      return `${finding.handle} (${finding.medusa_id}): ${parts.join(", ")}.`
    }
  }
}

export function ReconcileReportPanel() {
  const [report, setReport] = useState<ReconcileReport | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    void (async () => {
      try {
        const { reports } = await sdk.client.fetch<{ reports: ReconcileReportSummary[] }>("/admin/payload/reconcile", { query: { limit: 1 } })
        const latest = reports[0]
        const next = latest ? (await sdk.client.fetch<{ report: ReconcileReport }>(`/admin/payload/reconcile/${encodeURIComponent(latest.id)}`)).report : null
        if (live) setReport(next)
      } catch (e) {
        if (live) setError(errorText(e))
      }
    })()
    return () => {
      live = false
    }
  }, [])

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-y-1 px-6 py-4">
        <Heading level="h2">Nightly check</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Every night Medusa compares its products with Payload&apos;s and lists what differs. It changes nothing. Sync now fixes most of what it finds.
        </Text>
      </div>
      {error ? (
        <div className="px-6 py-4">
          <Alert variant="error">Couldn&apos;t load the nightly check: {error}</Alert>
        </div>
      ) : report === undefined ? (
        <div className="flex flex-col gap-y-3 px-6 py-4" aria-busy="true" aria-label="Loading the nightly check">
          <Skeleton className="h-5 w-32" />
        </div>
      ) : report === null ? (
        <div className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            The check has not run yet. It runs once a night.
          </Text>
        </div>
      ) : (
        <div className="flex flex-col gap-y-4 px-6 py-4">
          <div className="flex items-center justify-between gap-x-4">
            <StatusBadge color={STATE[report.state].color}>{STATE[report.state].label}</StatusBadge>
            <Text size="small" className="text-ui-fg-subtle">
              {new Date(report.finished_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
            </Text>
          </div>
          {report.state === "failed" ? <Alert variant="error">The check stopped: {report.error}</Alert> : null}
          {report.state === "drift" || report.state === "succeeded" ? (
            <Text size="small">
              {report.medusa_products} products in Medusa, {report.payload_documents} in Payload. {report.missing_in_payload} missing in Payload,{" "}
              {report.orphaned_in_payload} only in Payload, {report.variant_mismatches} with variants that differ.
            </Text>
          ) : null}
          {report.findings.length > 0 ? (
            <ul className="flex flex-col gap-y-1">
              {report.findings.slice(0, SHOWN).map((finding, index) => (
                <li key={index}>
                  <Text size="small" className="text-ui-fg-subtle">
                    {describe(finding)}
                  </Text>
                </li>
              ))}
            </ul>
          ) : null}
          {report.findings.length > SHOWN || report.truncated ? (
            <Text size="small" className="text-ui-fg-subtle">
              Showing {Math.min(SHOWN, report.findings.length)} of{" "}
              {report.missing_in_payload + report.orphaned_in_payload + report.variant_mismatches}. The full list is at GET /admin/payload/reconcile/{report.id}.
            </Text>
          ) : null}
        </div>
      )}
    </Container>
  )
}
