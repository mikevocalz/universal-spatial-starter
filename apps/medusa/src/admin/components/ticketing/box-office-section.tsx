// Box office: pick the event and session, the tickets (seats for reserved
// sections) and add-ons, hold them for the buyer, take the card through
// Square, and hand over the tickets the checkout answer issued. The page
// never marks a ticket as issued on its own.
import { useEffect } from "react"
import { Paragraph, Text, View } from "@acme/ui/html/host"
import { useStore } from "@acme/ui/use-instance-store"

import type { TicketingEvent, TicketingHold } from "../../../../../../packages/commerce/ticketing/contract"
import { dataOf } from "./ticketing-api"
import { BOX, countdown, HOLD_STATUS, errorMessage, formatClock, formatDateTime, money, moneyOrNone, PAGE, SHOW_SERVER_MESSAGE } from "./ticketing-copy"
import { catalogueEvents, EMAIL, holdRequest, type StoreApi, type TicketingController, type TicketingPageState } from "./ticketing-store"
import { CardPayment } from "./card-payment"
import { SeatMap } from "./seat-map"
import { FailureBlock, Stepper, WriteError } from "./ticketing-ui"
import { ActionButton, Field, InlineMessage, Panel, SelectField, StateBlock, Status, Tag } from "../pos/pos-ui"

interface Props {
  page: StoreApi<TicketingPageState>
  controller: TicketingController
}

export function BoxOfficeSection({ page, controller }: Props) {
  const catalogue = useStore(page, (s) => s.catalogue)
  const events = useStore(page, catalogueEvents)
  const eventId = useStore(page, (s) => s.boxEventId)
  const sessionId = useStore(page, (s) => s.boxSessionId)
  const hold = useStore(page, (s) => s.hold)
  const issued = useStore(page, (s) => s.issued)
  const released = useStore(page, (s) => s.releasedNotice)

  const onSale = events.filter((e) => e.status === "on_sale" || e.id === eventId)
  const event = events.find((e) => e.id === eventId)
  const sessions = event?.sessions.filter((s) => s.status === "scheduled" || s.id === sessionId) ?? []

  return (
    <View className="flex flex-col gap-3">
      <Panel id="tix-box" heading={BOX.heading} description={BOX.description} busy={catalogue.status === "loading"}>
        {catalogue.status === "failed" ? <FailureBlock error={catalogue.error} what={BOX.eventsUnavailable} route="GET /admin/ticketing/events" onRetry={() => void controller.loadCatalogue()} /> : null}
        {catalogue.status === "ready" && onSale.length === 0 ? <StateBlock title={BOX.noEvents} /> : null}
        {onSale.length > 0 ? (
          <View className="flex flex-wrap items-end gap-3">
            <View className="w-full sm:w-72">
              <SelectField
                id="tix-box-event"
                label={BOX.event}
                value={eventId}
                disabled={Boolean(hold)}
                onChange={(value) => controller.selectBoxEvent(value)}
                options={[{ value: "", label: BOX.pickEvent }, ...onSale.map((e) => ({ value: e.id, label: e.title }))]}
              />
            </View>
            {event ? (
              <View className="w-full sm:w-72">
                <SelectField
                  id="tix-box-session"
                  label={BOX.session}
                  value={sessionId}
                  disabled={Boolean(hold)}
                  onChange={(value) => void controller.selectBoxSession(value)}
                  options={[{ value: "", label: BOX.pickSession }, ...sessions.map((s) => ({ value: s.id, label: formatDateTime(s.starts_at, event.venue.time_zone) }))]}
                />
              </View>
            ) : null}
            {sessionId ? <ActionButton label={BOX.refresh} onPress={() => void controller.refreshAvailability()} /> : null}
          </View>
        ) : catalogue.status !== "failed" && catalogue.status !== "ready" ? (
          <Status>{PAGE.loading}</Status>
        ) : null}
        {released ? <InlineMessage tone="success">{BOX.released}</InlineMessage> : null}
      </Panel>
      {event && sessionId && !hold ? <Selection page={page} controller={controller} event={event} sessionId={sessionId} /> : null}
      {hold && !issued ? <HoldPanel page={page} controller={controller} hold={hold} event={event} /> : null}
      {issued ? <IssuedPanel page={page} controller={controller} /> : null}
    </View>
  )
}

// ---------------------------------------------------------------- choosing

function Selection({ page, controller, event, sessionId }: Props & { event: TicketingEvent; sessionId: string }) {
  const state = useStore(page, (s) => s)
  const availability = dataOf(state.availability)
  const promoters = dataOf(state.promoters) ?? []
  const reserved = new Set(event.venue.sections.filter((s) => s.kind === "reserved").map((s) => s.id))
  const types = event.ticket_types.filter((t) => t.session_id === sessionId)
  const request = holdRequest(state, event)
  const email = state.buyerEmail.trim()
  const emailError = state.boxTouched && email && !EMAIL.test(email) ? BOX.emailInvalid : null
  const hasReserved = types.some((t) => reserved.has(t.section_id))
  const seatLabel = (typeId: string) =>
    (dataOf(state.seats)?.sections ?? [])
      .flatMap((section) => section.seats)
      .filter((seat) => state.seatPicks[seat.id] === typeId)
      .map((seat) => `${seat.row}${seat.number}`)
      .join(", ")

  return (
    <Panel id="tix-box-choose" heading={BOX.ticketsHeading} busy={state.availability.status === "loading"}>
      {state.availability.status === "failed" ? (
        <FailureBlock error={state.availability.error} what={BOX.availabilityUnavailable} route={`GET /admin/ticketing/sessions/${sessionId}/availability`} onRetry={() => void controller.refreshAvailability()} />
      ) : null}
      <View className="flex flex-col divide-y divide-ui-border-base">
        {types.map((type) => {
          const left = availability?.ticket_types.find((a) => a.id === type.id)
          const remaining = left?.remaining_tickets ?? 0
          const isReserved = reserved.has(type.section_id)
          return (
            <View key={type.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <View className="flex min-w-0 flex-col gap-0.5">
                <Text className="txt-compact-small-plus text-ui-fg-base">{type.name}</Text>
                <View className="flex flex-wrap items-center gap-2">
                  <Text className="txt-compact-small tabular-nums text-ui-fg-subtle">{moneyOrNone(type.price)}</Text>
                  {left ? remaining === 0 ? <Tag tone="red">{BOX.soldOut}</Tag> : <Text className="txt-compact-small tabular-nums text-ui-fg-subtle">{BOX.left(remaining)}</Text> : null}
                </View>
              </View>
              {isReserved ? (
                <Text className="txt-compact-small text-ui-fg-subtle">{BOX.seatsChosen(seatLabel(type.id))}</Text>
              ) : (
                <Stepper
                  name={type.name}
                  value={state.quantities[type.id] ?? 0}
                  max={remaining}
                  disabled={!left || type.price === null}
                  onChange={(next) => controller.setQuantity(type.id, next)}
                  decreaseLabel={BOX.decrease(type.name)}
                  increaseLabel={BOX.increase(type.name)}
                  quantityLabel={BOX.quantity(type.name)}
                />
              )}
            </View>
          )
        })}
      </View>
      {hasReserved ? <SeatMap page={page} controller={controller} event={event} sessionId={sessionId} locked={false} /> : null}
      {event.add_ons.length > 0 ? (
        <View role="group" aria-labelledby="tix-box-addons" className="flex flex-col gap-2">
          <Text id="tix-box-addons" className="txt-compact-medium-plus text-ui-fg-base">
            {BOX.addOnsHeading}
          </Text>
          {event.add_ons.map((addOn) => (
            <View key={addOn.id} className="flex flex-wrap items-center justify-between gap-3">
              <Text className="txt-compact-small text-ui-fg-base">
                {addOn.title} · <Text className="tabular-nums text-ui-fg-subtle">{moneyOrNone(addOn.price)}</Text>
              </Text>
              <Stepper
                name={addOn.title}
                value={state.addOnQuantities[addOn.variant_id] ?? 0}
                max={20}
                disabled={addOn.price === null}
                onChange={(next) => controller.setAddOnQuantity(addOn.variant_id, next)}
                decreaseLabel={BOX.decrease(addOn.title)}
                increaseLabel={BOX.increase(addOn.title)}
                quantityLabel={BOX.quantity(addOn.title)}
              />
            </View>
          ))}
        </View>
      ) : null}
      <View role="group" aria-labelledby="tix-box-buyer" className="flex flex-col gap-3">
        <Text id="tix-box-buyer" className="txt-compact-medium-plus text-ui-fg-base">
          {BOX.buyerHeading}
        </Text>
        <View className="grid gap-3 sm:grid-cols-2">
          <Field id="tix-box-email" label={BOX.email} hint={BOX.emailHint} type="email" inputMode="email" value={state.buyerEmail} error={emailError} onChange={(value) => controller.patch({ buyerEmail: value })} />
          <SelectField
            id="tix-box-promoter"
            label={BOX.promoter}
            value={state.promoterId}
            onChange={(value) => controller.patch({ promoterId: value })}
            options={[{ value: "", label: BOX.noPromoter }, ...promoters.map((p) => ({ value: p.id, label: p.name }))]}
          />
        </View>
      </View>
      {state.boxTouched && !request ? <InlineMessage tone="error">{BOX.nothingChosen}</InlineMessage> : null}
      <WriteError error={state.holdError} />
      {state.registerMissing ? <InlineMessage tone="error">{BOX.noRegisterLocation}</InlineMessage> : null}
      <View>
        <ActionButton label={BOX.hold} busyLabel={BOX.holding} busy={state.holding} variant="primary" disabled={!state.online} onPress={() => void controller.placeHold(event)} />
        <ActionButton label={BOX.toRegister} busyLabel={BOX.toRegisterBusy} busy={state.holding} disabled={!state.online} onPress={() => void controller.sellAtRegister(event)} />
      </View>
      <Text className="txt-compact-small text-ui-fg-subtle">{BOX.toRegisterHint}</Text>
    </Panel>
  )
}

// ---------------------------------------------------------------- held

function HoldLines({ page, hold, event }: { page: StoreApi<TicketingPageState>; hold: TicketingHold; event: TicketingEvent | undefined }) {
  const seatMap = dataOf(useStore(page, (s) => s.seats))
  const seats: Record<string, string> = Object.fromEntries((seatMap?.sections ?? []).flatMap((section) => section.seats.map((seat) => [seat.id, BOX.seatLine(seat.row, seat.number)])))
  const byType = new Map<string, TicketingHold["tickets"]>()
  for (const ticket of hold.tickets) byType.set(ticket.ticket_type_id, [...(byType.get(ticket.ticket_type_id) ?? []), ticket])
  const addOnCount = hold.add_ons.reduce((sum, a) => sum + a.quantity, 0)
  return (
    <View className="flex flex-col gap-1">
      {[...byType.entries()].map(([typeId, tickets]) => {
        const name = event?.ticket_types.find((t) => t.id === typeId)?.name ?? typeId
        const seatNames = tickets.flatMap((t) => { const label = t.seat_id ? seats[t.seat_id] : undefined; return label ? [label] : [] })
        const amount = tickets.reduce((sum, t) => sum + t.unit_amount_minor, 0)
        return (
          <View key={typeId} className="flex items-baseline justify-between gap-4 txt-compact-small">
            <Text className="text-ui-fg-base">
              {BOX.ticketLine(tickets.length, name)}
              {seatNames.length ? <Text className="text-ui-fg-subtle"> · {seatNames.join("; ")}</Text> : null}
            </Text>
            <Text className="tabular-nums text-ui-fg-base">{money(amount, hold.currency_code)}</Text>
          </View>
        )
      })}
      {hold.add_ons.map((addOn) => {
        const title = event?.add_ons.find((a) => a.variant_id === addOn.variant_id)?.title
        return (
          <View key={addOn.variant_id} className="flex items-baseline justify-between gap-4 txt-compact-small">
            <Text className="text-ui-fg-base">{title ? BOX.ticketLine(addOn.quantity, title) : BOX.addOnLine(addOn.quantity)}</Text>
            <Text className="tabular-nums text-ui-fg-base">{money(addOn.unit_amount_minor * addOn.quantity, hold.currency_code)}</Text>
          </View>
        )
      })}
      {addOnCount === 0 && hold.tickets.length === 0 ? <Text className="txt-compact-small text-ui-fg-subtle">{PAGE.none}</Text> : null}
      <View className="flex items-baseline justify-between gap-4 border-t border-ui-border-base pt-2 txt-compact-medium-plus text-ui-fg-base">
        <Text>{BOX.total}</Text>
        <Text className="tabular-nums">{money(hold.amount_minor, hold.currency_code)}</Text>
      </View>
    </View>
  )
}

function HoldPanel({ page, controller, hold, event }: Props & { hold: TicketingHold; event: TicketingEvent | undefined }) {
  const now = useStore(page, (s) => s.now)
  const kind = useStore(page, (s) => s.holdKind)
  const charging = useStore(page, (s) => s.charging)
  const releasing = useStore(page, (s) => s.releasing)
  const chargeError = useStore(page, (s) => s.chargeError)
  const tokenError = useStore(page, (s) => s.tokenError)
  const cardSetup = useStore(page, (s) => s.cardSetup)
  const online = useStore(page, (s) => s.online)
  const held = hold.status === "held"
  const left = new Date(hold.expires_at).getTime() - now
  const expired = held && left <= 0
  const ended = chargeError?.code === "hold_expired" || chargeError?.code === "hold_lapsed_refunded"

  useEffect(() => {
    if (!held) return
    const timer = window.setInterval(controller.tick, 1000)
    return () => window.clearInterval(timer)
  }, [held, controller])

  // Spoken only at the milestones, so a screen reader is not read every second.
  const milestone = expired ? BOX.expiredTitle : left <= 60_000 ? BOX.announce1 : left <= 300_000 ? BOX.announce5 : ""
  const amount = money(hold.amount_minor, hold.currency_code)
  const setup = cardSetup.setup

  return (
    <Panel
      id="tix-box-hold"
      heading={kind === "upgrade" ? BOX.upgradeHeading : BOX.heldHeading}
      description={kind === "upgrade" ? BOX.upgradeBody : undefined}
      actions={
        held ? (
          <View className="flex flex-wrap items-center gap-2">
            <Text className="txt-compact-small text-ui-fg-subtle">{BOX.heldUntil(formatClock(hold.expires_at))}</Text>
            <Tag tone={expired ? "red" : left <= 120_000 ? "orange" : "neutral"}>{BOX.timeLeft(countdown(left))}</Tag>
          </View>
        ) : undefined
      }
    >
      <Text aria-live="polite" className="sr-only">
        {milestone}
      </Text>
      <HoldLines page={page} hold={hold} event={event} />
      {expired || ended ? (
        <StateBlock
          tone="error"
          title={ended && chargeError ? errorMessage(chargeError.code) : BOX.expiredTitle}
          body={ended ? undefined : BOX.expiredBody}
          action={<ActionButton label={BOX.newSale} onPress={controller.newSale} />}
        />
      ) : held ? (
        <>
          <Text className="txt-compact-medium-plus text-ui-fg-base">{BOX.cardHeading}</Text>
          {hold.amount_minor === 0 ? <InlineMessage tone="muted">{BOX.zeroTotal}</InlineMessage> : null}
          {cardSetup.status === "loading" || cardSetup.status === "idle" ? <Status>{BOX.cardSetupLoading}</Status> : null}
          {cardSetup.status === "failed" ? (
            <StateBlock tone="error" title={BOX.cardSetupFailed} body={cardSetup.message ?? undefined} action={<ActionButton label={PAGE.retry} onPress={() => void controller.loadCardSetup()} />} />
          ) : null}
          {setup?.kind === "no_location" ? <StateBlock title={BOX.cardNoLocation} /> : null}
          {setup?.kind === "not_enabled" ? <StateBlock title={BOX.cardNotEnabled} /> : null}
          {setup?.kind === "ready" ? <CardPayment page={page} controller={controller} webPayments={setup.webPayments} amount={amount} disabled={!online || releasing} /> : null}
          {tokenError ? <InlineMessage tone="error">{tokenError}</InlineMessage> : null}
          {chargeError ? (
            <InlineMessage tone="error">{SHOW_SERVER_MESSAGE.has(chargeError.code) ? `${errorMessage(chargeError.code)} ${chargeError.message}` : errorMessage(chargeError.code)}</InlineMessage>
          ) : null}
          <View className="flex flex-wrap gap-2">
            {chargeError?.code === "payment_unverified" ? <ActionButton label={BOX.checkHold} onPress={() => void controller.checkHold()} /> : null}
            <ActionButton label={BOX.release} busyLabel={BOX.releasing} busy={releasing} variant="danger" disabled={charging || !online} onPress={() => void controller.releaseHold()} />
          </View>
        </>
      ) : (
        <View className="flex flex-col gap-2">
          <Paragraph className="txt-small text-ui-fg-subtle">{HOLD_STATUS[hold.status]}</Paragraph>
          <ActionButton label={BOX.newSale} onPress={controller.newSale} />
        </View>
      )}
    </Panel>
  )
}

// ---------------------------------------------------------------- issued

function IssuedPanel({ page, controller }: Props) {
  const issued = useStore(page, (s) => s.issued)
  const copied = useStore(page, (s) => s.copiedIndex)
  if (!issued) return null
  const copy = (index: number, payload: string) => {
    void navigator.clipboard?.writeText(payload).then(() => page.setState({ copiedIndex: index }))
  }
  return (
    <Panel id="tix-box-issued" heading={BOX.issuedHeading(issued.tickets.length)} actions={<ActionButton label={BOX.newSale} variant="primary" onPress={controller.newSale} />}>
      <View role="status" className="flex flex-col gap-1">
        <Text className="txt-compact-small text-ui-fg-subtle">{BOX.orderLine(issued.order_id)}</Text>
        <Text className="txt-compact-small text-ui-fg-subtle">{BOX.paymentLine(issued.square_payment_id)}</Text>
      </View>
      <View className="grid gap-3 md:grid-cols-2">
        {issued.tickets.map((ticket, index) => (
          <View key={ticket.credential_id} role="group" aria-label={BOX.ticket(index + 1)} className="flex flex-col gap-2 rounded-lg bg-ui-bg-subtle p-4 shadow-borders-base">
            <View className="flex items-center justify-between gap-2">
              <Text className="txt-compact-medium-plus text-ui-fg-base">{BOX.ticket(index + 1)}</Text>
              <Tag tone="green">{BOX.admits(ticket.admits)}</Tag>
            </View>
            <Text className="txt-compact-xsmall text-ui-fg-subtle">
              {BOX.credential}: {ticket.credential_id}
            </Text>
            <Text className="txt-compact-xsmall-plus text-ui-fg-base">{BOX.qr}</Text>
            <Text className="txt-compact-xsmall select-all break-all rounded-md bg-ui-bg-base p-2 font-mono text-ui-fg-base shadow-borders-base">{ticket.qr_payload}</Text>
            <Text className="txt-compact-xsmall text-ui-fg-subtle">{BOX.qrHint}</Text>
            <View className="flex items-center gap-2">
              <ActionButton label={BOX.copy} accessibleName={BOX.copyName(index + 1)} onPress={() => copy(index, ticket.qr_payload)} />
              {copied === index ? <InlineMessage tone="success">{BOX.copied}</InlineMessage> : null}
            </View>
          </View>
        ))}
      </View>
    </Panel>
  )
}
