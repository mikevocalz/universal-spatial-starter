import { useEffect, useId, useState } from "react"
import { allowedDay } from "@acme/ui/calendar-date"
import { Select } from "@acme/ui/admin/form-controls"
import { Input, Label, Paragraph, Section, View } from "@acme/ui/html/elements"
import { Button, Heading } from "@acme/ui/html/host"
import type { CalendarEntry } from "@acme/ui/admin/schedule"

import { errorText, sdk } from "../../lib/sdk"

type Window = { id: string; label: string; start_hour: number; end_hour: number }
type Booking = { schedule_revision: number; date: string; window: Window; time_zone: string }
type Availability = { booking: Booking; options: Window[] }
const hours = (hour: number) => String(hour).padStart(2, "0") + ":00"
const windowLabel = (window: Window) => `${window.label} (${hours(window.start_hour)}–${hours(window.end_hour)})`

/** The calendar uses existing configured delivery windows, not arbitrary times. */
export function DeliveryReschedule({
  day, entries, onSaved,
}: {
  day: string
  entries: readonly CalendarEntry[]
  onSaved: (day: string, description: string) => void
}) {
  const dateField = useId()
  const [bookingId, setBookingId] = useState("")
  const [date, setDate] = useState(day)
  const [target, setTarget] = useState("")
  const [saving, setSaving] = useState(false)
  const [sequence, setSequence] = useState(0)
  const [result, setResult] = useState<{ key: string; data?: Availability; error?: string }>()
  const [failure, setFailure] = useState<string>()
  const entry = entries.find((row) => row.id === bookingId && row.status === "confirmed" && row.href)
  const endpoint = entry ? "/admin/delivery-calendar/" + encodeURIComponent(entry.id) + "/reschedule" : undefined
  const key = endpoint && date ? [endpoint, date, sequence].join("|") : undefined

  useEffect(() => {
    if (!key || !endpoint) return
    let current = true
    sdk.client.fetch<Availability>(endpoint + "?date=" + encodeURIComponent(date))
      .then((data) => { if (current) setResult({ key, data }) })
      .catch((cause) => { if (current) setResult({ key, error: errorText(cause) }) })
    return () => { current = false }
  }, [date, endpoint, key])

  const current = key && result?.key === key ? result : undefined
  const options = current?.data?.options ?? []
  const window = options.find((candidate) => candidate.id === target)

  async function save() {
    if (!endpoint || !current?.data || !window || saving) return
    setSaving(true)
    setFailure(undefined)
    try {
      const { booking } = await sdk.client.fetch<{ booking: Booking }>(endpoint, {
        method: "POST",
        body: { date, window_id: window.id, expected_revision: current.data.booking.schedule_revision },
      })
      setBookingId("")
      setTarget("")
      onSaved(booking.date, `Delivery moved to ${booking.date}, ${windowLabel(booking.window)} (${booking.time_zone}).`)
    } catch (cause) {
      setFailure(errorText(cause))
      setTarget("")
      setSequence((value) => value + 1)
    } finally {
      setSaving(false)
    }
  }

  const confirmed = entries.filter((row) => row.status === "confirmed" && row.href)
  if (!confirmed.length) return null
  return (
    <Section aria-label="Reschedule delivery" aria-busy={saving} className="acme-admin acme-panel acme-stack">
      <Heading level={2}>Reschedule delivery</Heading>
      <Paragraph className="acme-muted">Choose another available window in the order’s delivery zone. Active checkout holds can’t be moved.</Paragraph>
      <Select label="Confirmed delivery" value={entry?.id ?? ""} options={[{ value: "", label: "Choose an order" }, ...confirmed.map((row) => ({ value: row.id, label: row.title }))]}
        onValueChange={(id) => { setBookingId(id); setDate(day); setTarget(""); setFailure(undefined) }} disabled={saving} />
      {entry ? <View className="acme-stack">
        <Label htmlFor={dateField}>New delivery date</Label>
        <Input id={dateField} type="date" className="acme-control" value={date} disabled={saving}
          onChange={(event) => {
            const next = event.currentTarget.value
            if (!next || allowedDay(next)) { setDate(next); setTarget(""); setFailure(undefined) }
          }} />
        {current?.data ? <Paragraph>Current delivery: {current.data.booking.date}, {windowLabel(current.data.booking.window)} ({current.data.booking.time_zone})</Paragraph> : null}
        {key && !current ? <Paragraph role="status">Checking available delivery windows…</Paragraph> : null}
        {current?.error ? <Paragraph role="alert">{current.error}</Paragraph> : null}
        {failure ? <Paragraph role="alert">{failure}</Paragraph> : null}
        {current?.data && !options.length ? <Paragraph role="status">No other windows are available on this date.</Paragraph> : null}
        {options.length ? <Select label="New delivery window" value={target} disabled={saving}
          options={[{ value: "", label: "Choose a window" }, ...options.map((option) => ({ value: option.id, label: windowLabel(option) }))]}
          onValueChange={setTarget} /> : null}
        <Button type="button" disabled={!window || saving} onPress={save} className="acme-action">{saving ? "Moving delivery…" : "Move delivery"}</Button>
      </View> : null}
    </Section>
  )
}
