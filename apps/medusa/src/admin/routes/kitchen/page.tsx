import { defineRouteConfig } from "@medusajs/admin-sdk"
import { useCallback, useEffect, useRef, useState } from "react"
import { KitchenDisplay, newRequestId, settle } from "@acme/ui/admin/kitchen"
import type { KitchenAction, KitchenTicket, QueuedAction } from "@acme/ui/admin/kitchen"
import { errorText, sdk } from "../../lib/sdk"

// The staff kitchen display: one location's queue, refreshed every few
// seconds. Each tap carries the ticket version it was made against and a
// request id; a tap that gets no answer (offline, server restarting) is kept
// in this browser and sent again with the same request id, so the server acts
// on it once. A 409 means another screen changed the ticket first: the queue
// is reloaded and staff decide again.

type Location = { id: string; name: string; accepting_orders: boolean }
type Queue = { location: Location; tickets: KitchenTicket[] }

const POLL_MS = 5000
const QUEUE_KEY = "acme.kitchen.queue"
const LOCATION_KEY = "acme.kitchen.location"

function stored<T>(key: string, fallback: T): T {
  try {
    const value = globalThis.localStorage?.getItem(key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}
function store(key: string, value: unknown) {
  try {
    globalThis.localStorage?.setItem(key, JSON.stringify(value))
  } catch {
    // Private windows can refuse storage; the queue then lives only in memory.
  }
}

/** No answer at all, or the server failed: worth sending again with the same request id. */
const retryable = (error: unknown) => {
  const status = (error as { status?: number }).status
  return status === undefined || status >= 500
}

const KitchenPage = () => {
  const [locations, setLocations] = useState<Location[]>()
  const [locationId, setLocationId] = useState<string>(() => stored(LOCATION_KEY, ""))
  const [data, setData] = useState<Queue>()
  const [error, setError] = useState<string>()
  const [notice, setNotice] = useState<string>()
  const [queue, setQueue] = useState<QueuedAction[]>(() => stored(QUEUE_KEY, []))
  const [sending, setSending] = useState<ReadonlySet<string>>(new Set())
  const [now, setNow] = useState(() => new Date())
  const [revision, refresh] = useState(0)
  const flushing = useRef(false)

  useEffect(() => store(QUEUE_KEY, queue), [queue])

  useEffect(() => {
    sdk.client
      .fetch<{ locations: Location[] }>("/admin/restaurant/locations")
      .then(({ locations }) => {
        setLocations(locations)
        setLocationId((current) => (locations.some((l) => l.id === current) ? current : locations[0]?.id ?? ""))
      })
      .catch((cause) => setError(errorText(cause)))
  }, [])

  useEffect(() => {
    if (!locationId) return
    store(LOCATION_KEY, locationId)
    let active = true
    const load = () =>
      sdk.client
        .fetch<Queue>(`/admin/kitchen/locations/${encodeURIComponent(locationId)}/tickets`)
        .then((value) => {
          if (!active) return
          setData(value)
          setError(undefined)
          setNow(new Date())
        })
        .catch((cause) => active && setError(`Couldn't load orders. ${errorText(cause)}`))
    load()
    const timer = setInterval(load, POLL_MS)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [locationId, revision])

  const send = useCallback(async (item: QueuedAction): Promise<void> => {
    setSending((s) => new Set(s).add(item.ticket_id))
    try {
      await sdk.client.fetch(`/admin/kitchen/tickets/${encodeURIComponent(item.ticket_id)}/transitions`, {
        method: "POST",
        body: { action: item.action, expected_version: item.expected_version, request_id: item.request_id, reason: item.reason, item_ids: item.item_ids },
      })
      setQueue((q) => settle(q, item.request_id, true))
    } catch (cause) {
      if (retryable(cause)) {
        setQueue((q) => (q.some((x) => x.request_id === item.request_id) ? q : [...q, item]))
        return
      }
      setQueue((q) => settle(q, item.request_id, true))
      const status = (cause as { status?: number }).status
      setNotice(status === 409 ? "Another screen changed this order first. Check the updated order and try again." : errorText(cause))
    } finally {
      setSending((s) => {
        const next = new Set(s)
        next.delete(item.ticket_id)
        return next
      })
      refresh((n) => n + 1)
    }
  }, [])

  // Sends saved taps again, oldest first, when the browser is back online and every few seconds.
  useEffect(() => {
    const flush = async () => {
      if (flushing.current) return
      flushing.current = true
      try {
        for (const item of stored<QueuedAction[]>(QUEUE_KEY, [])) await send(item)
      } finally {
        flushing.current = false
      }
    }
    const timer = setInterval(() => queue.length && flush(), POLL_MS)
    globalThis.addEventListener?.("online", flush)
    return () => {
      clearInterval(timer)
      globalThis.removeEventListener?.("online", flush)
    }
  }, [queue.length, send])

  const act = (ticket: KitchenTicket, action: QueuedAction["action"], extra: Pick<QueuedAction, "reason" | "item_ids"> = {}) => {
    setNotice(undefined)
    void send({ ticket_id: ticket.id, action, expected_version: ticket.version, request_id: newRequestId(), ...extra })
  }

  const busy = new Set([...sending, ...queue.map((q) => q.ticket_id)])
  const current = data?.location.id === locationId ? data : undefined
  return (
    <KitchenDisplay
      title={current ? `Kitchen: ${current.location.name}` : "Kitchen"}
      locations={locations ?? []}
      locationId={locationId}
      onLocationChange={setLocationId}
      accepting={current?.location.accepting_orders ?? true}
      tickets={current?.tickets ?? []}
      now={now}
      loading={!current && !error}
      error={locations && !locations.length ? "No kitchens are set up for you yet. Ask an admin to add a restaurant location." : error}
      notice={notice}
      queued={queue.length}
      busy={busy}
      onAction={(ticket, action: KitchenAction, reason) => act(ticket, action, reason ? { reason } : {})}
      onRejectItem={(ticket, itemId, reason) => act(ticket, "reject_items", { item_ids: [itemId], ...(reason ? { reason } : {}) })}
      onRefresh={() => refresh((n) => n + 1)}
    />
  )
}

export const config = defineRouteConfig({ label: "Kitchen" })
export default KitchenPage
