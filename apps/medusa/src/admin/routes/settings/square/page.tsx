// Settings > Square sync: the reconciliation and replay dashboard for the
// Square POS sync (src/modules/square-sync). Reads GET /admin/square-sync and
// one binding's reconciliation; its actions are "Process events now", "Replay" on a
// stored event and "Mark resolved" on a conflict. Connecting a merchant and
// choosing locations use the admin API (src/api/admin/square-sync); the Square
// grant itself is made and revoked in Payload's Square settings.
// Components are @medusajs/ui, as in Settings > Payload.
import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Alert, Button, Container, Heading, Skeleton, StatusBadge, Text, toast } from "@medusajs/ui"
import { useCallback, useEffect, useState } from "react"
import { View, List, ListItem } from "../../../../../../../packages/ui/html/host.web"

import { errorText, sdk } from "../../../lib/sdk"

type Binding = { id: string; organization_id: string; merchant_id: string; state: "active" | "disconnected"; catalog_stale_at: string | null }
type StatusCount = { binding_id: string | null; status: string; n: number }
type Conflict = { id: string; kind: string; subject: string; occurrences: number }
type StoredEvent = { id: string; event_type: string; occurred_at: string; status: string; status_reason: string | null; duplicate_count: number }
type Location = { binding_id: string; square_location_id: string; stock_location_id: string; inventory_direction: string }
type Overview = {
  bindings: Binding[]
  locations: Location[]
  inbox: StatusCount[]
  outbox: StatusCount[]
  conflicts: Conflict[]
  recent_events: StoredEvent[]
  capabilities: { webhook: boolean; square_api: boolean; environment: "sandbox" }
}
type OrderRow = { square_order_id: string; currency: string | null; total_minor: number | null; paid_minor: number; refunded_minor: number; balance: string }
type Reconciliation = { orders: OrderRow[]; payments_without_order: number; needs_attention: number }

const DIRECTION: Record<string, string> = {
  square_to_medusa: "Square counts set Medusa stock",
  medusa_to_square: "Online sales update Square",
  none: "Stock not synced",
}

const CONFLICT: Record<string, string> = {
  unmapped_variation: "Square variation with no Medusa variant",
  unmapped_inventory_item: "Sold item with no Square variation",
  invalid_quantity: "Square count that is not a whole number",
  variation_deleted: "Mapped variation deleted in Square",
  variant_already_mapped: "Variant already follows another variation",
  payment_mismatch: "Payment changed order, amount or currency",
  refund_mismatch: "Refund changed payment, amount or currency",
}

const money = (minor: number | null, currency: string | null) =>
  minor === null || !currency ? "Unknown" : new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minor / 100)

const total = (rows: StatusCount[], status: string) => rows.filter((r) => r.status === status).reduce((sum, r) => sum + r.n, 0)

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

const SquareSyncPage = () => {
  const [data, setData] = useState<Overview | null>(null)
  const [report, setReport] = useState<Reconciliation | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const active = data?.bindings.find((b) => b.state === "active") ?? null

  const load = useCallback(async () => {
    try {
      const next = await sdk.client.fetch<Overview>("/admin/square-sync")
      setData(next)
      const binding = next.bindings.find((b) => b.state === "active")
      setReport(binding ? await sdk.client.fetch<Reconciliation>(`/admin/square-sync/bindings/${binding.id}/reconciliation`) : null)
      setLoadError(null)
    } catch (error) {
      setLoadError(errorText(error))
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const act = async (key: string, path: string, done: string) => {
    setBusy(key)
    try {
      await sdk.client.fetch(path, { method: "POST" })
      toast.success(done)
    } catch (error) {
      toast.error("The action failed", { description: `${errorText(error)} Try again, or check the event below.` })
    } finally {
      setBusy(null)
      void load()
    }
  }

  if (loadError) return <Alert variant="error">Square sync could not load: {loadError}</Alert>
  if (!data) return <Skeleton className="h-48 w-full" />

  return (
    <View className="flex flex-col gap-y-3">
      <Container className="divide-y p-0">
        <View className="flex items-start justify-between gap-x-4 px-6 py-4">
          <View className="flex flex-col gap-y-1">
            <Heading level="h2">Square sync</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Square Sandbox only. POS orders, payments and refunds are recorded here and never charged again. Each location has one stock owner.
            </Text>
          </View>
          <Button size="small" variant="primary" isLoading={busy === "process"} onClick={() => void act("process", "/admin/square-sync/process", "Queued Square events processed")}>
            Process events now
          </Button>
        </View>
        <View className="flex flex-wrap gap-2 px-6 py-4">
          <StatusBadge color={data.capabilities.webhook ? "green" : "grey"}>{data.capabilities.webhook ? "Webhook receiving" : "Webhook off"}</StatusBadge>
          <StatusBadge color={data.capabilities.square_api ? "green" : "orange"}>
            {data.capabilities.square_api ? "Square API available" : "Imports and updates to Square paused: no Square credentials yet"}
          </StatusBadge>
          {active ? (
            <StatusBadge color="green">Merchant {active.merchant_id}</StatusBadge>
          ) : (
            <StatusBadge color="grey">No merchant connected</StatusBadge>
          )}
          {active?.catalog_stale_at ? <StatusBadge color="orange">Catalog changed in Square: run a catalog import</StatusBadge> : null}
        </View>
        <View className="grid grid-cols-2 gap-4 px-6 py-4 sm:grid-cols-5">
          <Count label="Events waiting" value={total(data.inbox, "pending") + total(data.inbox, "failed")} />
          <Count label="Events applied" value={total(data.inbox, "processed")} />
          <Count label="Events held" value={total(data.inbox, "conflict")} />
          <Count label="Updates to send" value={total(data.outbox, "pending") + total(data.outbox, "failed")} />
          <Count label="Updates sent" value={total(data.outbox, "sent")} />
        </View>
        {data.locations.length ? (
          <View className="flex flex-col gap-y-2 px-6 py-4">
            <Heading level="h3">Stock locations</Heading>
            <List className="flex flex-col gap-y-1">
              {data.locations.map((l) => (
                <ListItem key={`${l.binding_id}:${l.square_location_id}`}>
                  <Text size="small">
                    Square {l.square_location_id} to {l.stock_location_id}: {DIRECTION[l.inventory_direction] ?? l.inventory_direction}
                  </Text>
                </ListItem>
              ))}
            </List>
          </View>
        ) : null}
      </Container>

      <Container className="flex flex-col gap-y-2 px-6 py-4">
        <Heading level="h2">Conflicts</Heading>
        {data.conflicts.length === 0 ? (
          <Text size="small" className="text-ui-fg-subtle">
            No conflicts. Nothing needs a decision.
          </Text>
        ) : (
          <List className="flex flex-col gap-y-2">
            {data.conflicts.map((c) => (
              <ListItem key={c.id} className="flex items-center justify-between gap-x-4">
                <Text size="small">
                  {CONFLICT[c.kind] ?? c.kind}: {c.subject}
                  {c.occurrences > 1 ? ` (${c.occurrences} times)` : ""}
                </Text>
                <Button
                  size="small"
                  variant="secondary"
                  aria-label={`Mark resolved: ${CONFLICT[c.kind] ?? c.kind}, ${c.subject}`}
                  isLoading={busy === c.id}
                  onClick={() => void act(c.id, `/admin/square-sync/conflicts/${c.id}/resolve`, "Marked resolved")}>
                  Mark resolved
                </Button>
              </ListItem>
            ))}
          </List>
        )}
      </Container>

      {report ? (
        <Container className="flex flex-col gap-y-2 px-6 py-4">
          <Heading level="h2">Reconciliation</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            {report.needs_attention} order(s) need attention. {report.payments_without_order} payment(s) have no imported order yet.
          </Text>
          <List className="flex flex-col gap-y-1">
            {report.orders.slice(0, 25).map((o) => (
              <ListItem key={o.square_order_id}>
                <Text size="small">
                  {o.square_order_id}: total {money(o.total_minor, o.currency)}, paid {money(o.paid_minor, o.currency)}, refunded {money(o.refunded_minor, o.currency)},{" "}
                  {o.balance.replace(/_/g, " ")}
                </Text>
              </ListItem>
            ))}
          </List>
        </Container>
      ) : null}

      <Container className="flex flex-col gap-y-2 px-6 py-4">
        <Heading level="h2">Recent events</Heading>
        <List className="flex flex-col gap-y-2">
          {data.recent_events.map((e) => (
            <ListItem key={e.id} className="flex items-center justify-between gap-x-4">
              <Text size="small">
                {e.event_type}, {new Date(e.occurred_at).toLocaleString()}: {e.status}
                {e.status_reason ? ` (${e.status_reason.replace(/_/g, " ")})` : ""}
                {e.duplicate_count ? `, ${e.duplicate_count} repeat delivery(ies) ignored` : ""}
              </Text>
              {e.status !== "pending" && active ? (
                <Button
                  size="small"
                  variant="secondary"
                  aria-label={`Replay ${e.event_type} from ${new Date(e.occurred_at).toLocaleString()}`}
                  isLoading={busy === e.id}
                  onClick={() => void act(e.id, `/admin/square-sync/inbox/${e.id}/replay`, "Event queued again")}>
                  Replay
                </Button>
              ) : null}
            </ListItem>
          ))}
        </List>
      </Container>
    </View>
  )
}

export const config = defineRouteConfig({ label: "Square sync" })

export default SquareSyncPage
