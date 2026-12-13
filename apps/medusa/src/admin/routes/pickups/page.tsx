// Pickups: the showroom desk's queue of pickup and curbside orders
// (GET /admin/pickups). Staff mark an order ready, see when a curbside
// customer is outside, and record the handover, which creates Medusa's
// fulfilment at the showroom and takes the stock there. An order whose stock
// is held at another location waits for a transfer; "Check stock again"
// moves its reservation once the showroom has it.
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Alert, Button, Container, Heading, Skeleton, StatusBadge, Table, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { Link, View } from "../../../../../../packages/ui/html/host.web"

import { errorText, sdk } from "../../lib/sdk"
import type { PickupRow } from "../../lib/types"

const STATUS: Record<PickupRow["status"], { label: string; color: "green" | "orange" | "blue" | "grey" | "red" }> = {
  preparing: { label: "Preparing", color: "grey" },
  ready: { label: "Ready to collect", color: "blue" },
  arrived: { label: "Customer outside", color: "orange" },
  collected: { label: "Collected", color: "green" },
  canceled: { label: "Cancelled", color: "red" },
}

type Action = "ready" | "collected" | "assign-stock"

function nextActions(row: PickupRow): { action: Action; label: string }[] {
  if (row.status === "collected" || row.status === "canceled") return []
  if (row.needs_transfer) return [{ action: "assign-stock", label: "Check stock again" }]
  if (row.status === "preparing") return [{ action: "ready", label: "Mark ready" }]
  return [{ action: "collected", label: "Mark handed over" }]
}

const PickupsPage = () => {
  const [rows, setRows] = useState<PickupRow[] | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const { pickups } = await sdk.client.fetch<{ pickups: PickupRow[] }>("/admin/pickups")
      if (signal?.aborted) return
      setRows(pickups)
      setLoadError(null)
    } catch (error) {
      if (!signal?.aborted) setLoadError(errorText(error))
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    // Let Strict Mode clean up a discarded mount before starting the request.
    queueMicrotask(() => {
      if (!controller.signal.aborted) void load(controller.signal)
    })
    return () => controller.abort()
  }, [load])

  const act = async (row: PickupRow, action: Action) => {
    setBusy(row.id)
    try {
      const path = action === "assign-stock" ? `/admin/pickups/${row.id}/assign-stock` : `/admin/pickups/${row.id}/status`
      const { pickup } = await sdk.client.fetch<{ pickup: PickupRow }>(path, { method: "POST", body: action === "assign-stock" ? {} : { action } })
      const order = `Order #${row.order?.display_id ?? ""}`
      if (action === "assign-stock") {
        if (pickup.needs_transfer) toast.warning(`${order} still waits for stock`, { description: `Transfer it to ${row.location?.name ?? "the showroom"} first.` })
        else toast.success(`${order} stock is at ${row.location?.name ?? "the showroom"}`)
      } else {
        toast.success(action === "ready" ? `${order} is ready to collect` : `${order} handed over`)
      }
    } catch (error) {
      toast.error("That didn't go through", { description: errorText(error) })
    } finally {
      setBusy(null)
      void load()
    }
  }

  return (
    <Container className="divide-y p-0">
      <View className="flex items-start justify-between gap-x-4 px-6 py-4">
        <View className="flex flex-col gap-y-1">
          <Heading level="h1">Pickups</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Orders to be collected from a store, oldest first. Mark an order ready when it is packed, and handed over when the customer has it.
          </Text>
        </View>
        <Button size="small" variant="secondary" className="shrink-0" onClick={() => void load()}>
          Refresh
        </Button>
      </View>

      {loadError ? (
        <View className="px-6 py-4">
          <Alert variant="error">Couldn&apos;t load pickups: {loadError}</Alert>
        </View>
      ) : rows === null ? (
        <View className="flex flex-col gap-y-3 px-6 py-4" aria-busy="true" aria-label="Loading pickups">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-10 w-full" />
        </View>
      ) : rows.length === 0 ? (
        <View className="px-6 py-4">
          <Text size="small" className="text-ui-fg-subtle">
            No pickups waiting. Orders placed with Showroom pickup or Curbside pickup appear here.
          </Text>
        </View>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Order</Table.HeaderCell>
              <Table.HeaderCell>Customer</Table.HeaderCell>
              <Table.HeaderCell>Collection</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>
                <Text className="sr-only">Actions</Text>
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map((row) => {
              const status = STATUS[row.status]
              return (
                <Table.Row key={row.id}>
                  <Table.Cell>
                    <Link className="text-ui-fg-interactive hover:underline" href={`/app/orders/${encodeURIComponent(row.order_id)}`}>
                      #{row.order?.display_id ?? row.order_id}
                    </Link>
                  </Table.Cell>
                  <Table.Cell>{row.order?.email ?? ""}</Table.Cell>
                  <Table.Cell>
                    <View className="flex flex-col py-2">
                      <Text size="small">
                        {row.mode === "curbside" ? "Curbside" : "In store"} at {row.location?.name ?? "the showroom"}
                      </Text>
                      {row.vehicle ? (
                        <Text size="small" className="text-ui-fg-subtle">
                          Car: {row.vehicle}
                        </Text>
                      ) : null}
                      {row.needs_transfer ? (
                        <Text size="small" className="text-ui-fg-error">
                          Stock is at another location. Transfer it here, then check stock again.
                        </Text>
                      ) : null}
                    </View>
                  </Table.Cell>
                  <Table.Cell>
                    <StatusBadge color={status.color}>{status.label}</StatusBadge>
                  </Table.Cell>
                  <Table.Cell className="text-right">
                    {nextActions(row).map(({ action, label }) => (
                      <Button
                        key={action}
                        size="small"
                        variant={action === "collected" ? "primary" : "secondary"}
                        isLoading={busy === row.id}
                        disabled={busy !== null}
                        aria-label={`${label}: order #${row.order?.display_id ?? row.order_id}`}
                        onClick={() => void act(row, action)}
                      >
                        {label}
                      </Button>
                    ))}
                  </Table.Cell>
                </Table.Row>
              )
            })}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Pickups" })
export default PickupsPage
