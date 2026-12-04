// The seat map of a session's reserved sections, drawn from
// GET /admin/ticketing/sessions/:id/seats: one group per section, one row of
// toggle buttons per row. Each seat says its state in words; the look
// repeats it (outline available, filled selected, hatched held, solid sold).
import { Button as DomButton } from "@acme/ui/html/elements"
import { List, ListItem, Text, View } from "@acme/ui/html/host"
import { useStore } from "@acme/ui/use-instance-store"

import type { TicketingEvent, TicketingSeatMapResponse, TicketingSeatState } from "../../../../../../packages/commerce/ticketing/contract"
import { dataOf } from "./ticketing-api"
import { SEAT_STATE, SEATS } from "./ticketing-copy"
import type { StoreApi, TicketingController, TicketingPageState } from "./ticketing-store"
import { FailureBlock } from "./ticketing-ui"
import { FOCUS, SelectField, StateBlock, Status } from "../pos/pos-ui"

type SeatLook = TicketingSeatState | "selected"

const LOOK: Readonly<Record<SeatLook, string>> = {
  available: "bg-ui-bg-base text-ui-fg-base shadow-borders-base hover:bg-ui-bg-base-hover",
  selected: "bg-ui-button-inverted text-ui-fg-on-inverted shadow-buttons-inverted",
  held: "cursor-not-allowed text-ui-fg-muted bg-[repeating-linear-gradient(135deg,var(--bg-disabled)_0_4px,var(--bg-base)_4px_8px)] shadow-borders-base",
  sold: "cursor-not-allowed bg-ui-fg-muted text-ui-fg-on-inverted",
}

const seatClass = (look: SeatLook) => `txt-compact-xsmall-plus inline-flex size-9 items-center justify-center rounded-md tabular-nums ${LOOK[look]} ${FOCUS}`

function Legend() {
  const looks: SeatLook[] = ["available", "selected", "held", "sold"]
  return (
    <List aria-label={SEATS.legend} className="flex flex-wrap gap-4">
      {looks.map((look) => (
        <ListItem key={look} className="flex items-center gap-2">
          <Text aria-hidden className={`inline-block size-5 rounded ${LOOK[look]}`} />
          <Text className="txt-compact-small text-ui-fg-subtle">{SEAT_STATE[look]}</Text>
        </ListItem>
      ))}
    </List>
  )
}

/** Rows in the order the server sent them, seats by number. */
function rowsOf(seats: TicketingSeatMapResponse["sections"][number]["seats"]) {
  const rows = new Map<string, typeof seats>()
  for (const seat of seats) rows.set(seat.row, [...(rows.get(seat.row) ?? []), seat])
  return [...rows.entries()].map(([row, list]) => ({ row, seats: [...list].sort((a, b) => Number(a.number) - Number(b.number) || a.number.localeCompare(b.number)) }))
}

export function SeatMap({ page, controller, event, sessionId, locked }: { page: StoreApi<TicketingPageState>; controller: TicketingController; event: TicketingEvent; sessionId: string; locked: boolean }) {
  const remote = useStore(page, (s) => s.seats)
  const picks = useStore(page, (s) => s.seatPicks)
  const sectionType = useStore(page, (s) => s.sectionType)
  const data = dataOf(remote)

  if (remote.status === "failed" && remote.error.code === "route_missing") return <StateBlock title={SEATS.unavailableTitle} body={SEATS.unavailableBody} />
  if (remote.status === "failed" && !data) return <FailureBlock error={remote.error} what={SEATS.heading} route={`GET /admin/ticketing/sessions/${sessionId}/seats`} onRetry={() => void controller.refreshAvailability()} />
  if (!data) return <Status>{SEATS.heading}…</Status>
  if (data.sections.length === 0) return null

  return (
    <View className="flex flex-col gap-4">
      <Legend />
      {data.sections.map((section) => {
        const types = event.ticket_types.filter((t) => t.session_id === sessionId && t.section_id === section.id)
        const chosenType = types.find((t) => t.id === sectionType[section.id]) ?? types[0]
        return (
          <View key={section.id} role="group" aria-label={SEATS.sectionName(section.name)} className="flex flex-col gap-3">
            <View className="flex flex-wrap items-end justify-between gap-3">
              <Text className="txt-compact-small-plus text-ui-fg-base">{SEATS.sectionName(section.name)}</Text>
              {types.length > 1 ? (
                <View className="w-60">
                  <SelectField
                    id={`tix-seat-type-${section.id}`}
                    label={SEATS.typeFor(section.name)}
                    value={chosenType?.id ?? ""}
                    disabled={locked}
                    onChange={(value) => controller.setSectionType(section.id, value)}
                    options={types.map((t) => ({ value: t.id, label: t.name }))}
                  />
                </View>
              ) : null}
            </View>
            {types.length === 0 ? <Text className="txt-compact-small text-ui-fg-subtle">{SEATS.noType}</Text> : null}
            <View className="flex flex-col gap-1 overflow-x-auto pb-1">
              {rowsOf(section.seats).map(({ row, seats }) => (
                <View key={row} role="group" aria-label={SEATS.row(row)} className="flex items-center gap-1">
                  <Text aria-hidden className="txt-compact-xsmall-plus w-6 shrink-0 text-ui-fg-subtle">
                    {row}
                  </Text>
                  {seats.map((seat) => {
                    const picked = Boolean(picks[seat.id])
                    const look: SeatLook = picked ? "selected" : seat.state
                    const blocked = seat.state !== "available" && !picked
                    return (
                      <DomButton
                        key={seat.id}
                        type="button"
                        aria-pressed={seat.state === "available" ? picked : undefined}
                        aria-label={SEATS.seatName(seat.row, seat.number, SEAT_STATE[look])}
                        disabled={blocked || locked || (!picked && !chosenType)}
                        onClick={() => controller.toggleSeat(seat.id, chosenType?.id)}
                        className={seatClass(look)}
                      >
                        {seat.number}
                      </DomButton>
                    )
                  })}
                </View>
              ))}
            </View>
          </View>
        )
      })}
    </View>
  )
}
