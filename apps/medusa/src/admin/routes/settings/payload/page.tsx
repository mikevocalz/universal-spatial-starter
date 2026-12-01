// Settings > Payload (Prompt 3, M3; M1 follow-up F1). A UI route under
// src/admin/routes/settings shows in the Settings sidebar
// (https://docs.medusajs.com/learn/fundamentals/admin/ui-routes, "Create
// Settings Page"); `defineRouteConfig` is @medusajs/admin-sdk
// dist/index.d.ts `RouteConfig`. Components are @medusajs/ui 4.3.1.
//
// One primary action (sync now) and the last run's result, which the server
// keeps in the store's metadata (src/payload-sync-status.ts), so it survives
// a reload and is the same for every admin. Toasts render in the
// dashboard's own <Toaster /> (@medusajs/dashboard src/providers/providers.tsx).
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Alert, Button, Container, Heading, Skeleton, StatusBadge, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useRef, useState } from "react"
import { View, List, ListItem, Link, Button as SemanticButton } from "../../../../../../../packages/ui/html/host.web"

import { ReconcileReportPanel } from "../../../components/reconcile-report"
import { errorText, sdk } from "../../../lib/sdk"
import type { SyncRun, SyncStatusResponse } from "../../../lib/types"

const POLL_MS = 3000

const STATE: Record<SyncRun["state"], { label: string; color: "green" | "orange" | "red" | "blue" | "grey" }> = {
  running: { label: "Syncing", color: "blue" },
  succeeded: { label: "Synced", color: "green" },
  failed: { label: "Finished with problems", color: "orange" },
  error: { label: "Stopped", color: "red" },
  not_configured: { label: "Not connected", color: "grey" },
}

function when(iso: string | null): string {
  if (!iso) return ""
  return new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <View className="flex flex-col gap-y-1">
      <Text size="small" className="text-ui-fg-subtle">
        {label}
      </Text>
      <Text size="xlarge" weight="plus" className="tabular-nums">
        {value}
      </Text>
    </View>
  )
}

function LastRun({ run }: { run: SyncRun }) {
  const state = STATE[run.state]
  return (
    <View className="flex flex-col gap-y-4 px-6 py-4">
      <View className="flex items-center justify-between gap-x-4">
        <StatusBadge color={state.color}>{state.label}</StatusBadge>
        <Text size="small" className="text-ui-fg-subtle">
          {run.state === "running" ? `Started ${when(run.started_at)}` : `Finished ${when(run.finished_at)}`}
        </Text>
      </View>
      {run.report ? (
        <View className="grid grid-cols-2 gap-4 sm:grid-cols-5">
          <Count label="Products checked" value={run.report.products} />
          <Count label="Created" value={run.report.created} />
          <Count label="Updated" value={run.report.updated} />
          <Count label="Removed" value={run.report.deleted} />
          <Count label="Failed" value={run.report.failed.length} />
        </View>
      ) : null}
      {run.state === "not_configured" ? (
        <Text size="small" className="text-ui-fg-subtle">
          The last run did nothing because Payload is not connected.
        </Text>
      ) : null}
      {run.state === "error" ? (
        <Alert variant="error">The sync stopped before it finished: {run.error}. Press Sync now to try again.</Alert>
      ) : null}
      {run.report && run.report.failed.length > 0 ? (
        <View className="flex flex-col gap-y-2">
          <Text size="small" weight="plus">
            These products did not reach Payload. Fix the problem shown, then sync again.
          </Text>
          <List className="flex flex-col gap-y-1">
            {run.report.failed.map((failure) => (
              <ListItem key={failure.product_id}>
                <Text size="small" className="text-ui-fg-subtle">
                  <Link className="text-ui-fg-interactive hover:underline" href={`/app/products/${encodeURIComponent(failure.product_id)}`}>
                    {failure.product_id}
                  </Link>
                  : {failure.error}
                </Text>
              </ListItem>
            ))}
          </List>
        </View>
      ) : null}
    </View>
  )
}

const PayloadSettingsPage = () => {
  const [status, setStatus] = useState<SyncStatusResponse | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [starting, setStarting] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  const load = useCallback(async () => {
    try {
      const next = await sdk.client.fetch<SyncStatusResponse>("/admin/payload/sync")
      setStatus(next)
      setLoadError(null)
      return next
    } catch (error) {
      setLoadError(errorText(error))
      return null
    }
  }, [])

  // Poll only while a run is going.
  const watch = useCallback(async () => {
    clearTimeout(timer.current)
    const next = await load()
    if (next?.last_run?.state === "running") timer.current = setTimeout(() => void watch(), POLL_MS)
  }, [load])

  useEffect(() => {
    void watch()
    return () => clearTimeout(timer.current)
  }, [watch])

  const start = async () => {
    setStarting(true)
    try {
      await sdk.client.fetch("/admin/payload/sync", { method: "POST" })
      toast.info("Sync started", { description: "Every product is being checked against Payload." })
    } catch (error) {
      toast.error("The sync did not start", { description: errorText(error) })
    } finally {
      setStarting(false)
      void watch()
    }
  }

  const running = status?.last_run?.state === "running"

  return (
    <View className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <View className="flex items-start justify-between gap-x-4 px-6 py-4">
          <View className="flex flex-col gap-y-1">
            <Heading level="h2">Payload</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Product words, photographs and 3D models live in Payload. Medusa sends every product there on its own after each change. Sync now
              checks every product at once, for example after Payload was down.
            </Text>
          </View>
          <Button size="small" variant="secondary" className="shrink-0" onClick={() => void start()} isLoading={starting} disabled={!status?.configured || running || starting}>
            {running ? "Syncing…" : "Sync now"}
          </Button>
        </View>

        {loadError ? (
          <View className="px-6 py-4">
            <Alert variant="error" dismissible={false}>
              Couldn&apos;t load the last sync: {loadError}{" "}
              <SemanticButton type="button" className="text-ui-fg-interactive underline" onPress={() => void watch()}>
                Try again
              </SemanticButton>
            </Alert>
          </View>
        ) : status === null ? (
          <View className="flex flex-col gap-y-3 px-6 py-4" aria-busy="true" aria-label="Loading the last sync">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-10 w-full" />
          </View>
        ) : !status.configured ? (
          <View className="px-6 py-4">
            <Alert variant="warning">
              Payload is not connected, so products are not being sent there. Your developer sets PAYLOAD_SERVER_URL and PAYLOAD_API_KEY on the Medusa
              server.
            </Alert>
          </View>
        ) : status.last_run === null ? (
          <View className="px-6 py-4">
            <Text size="small" className="text-ui-fg-subtle">
              No full sync has run yet. Products still reach Payload one by one as you change them.
            </Text>
          </View>
        ) : (
          <LastRun run={status.last_run} />
        )}
      </Container>
      <ReconcileReportPanel />
    </View>
  )
}

export const config = defineRouteConfig({
  label: "Payload",
})

export default PayloadSettingsPage
