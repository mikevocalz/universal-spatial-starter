// Compositions the Events & Ticketing page adds to the Point of Sale page's
// pieces (components/pos/pos-ui.tsx): its own section tabs, the failure block
// that tells a missing route from an empty list, the pager, the date field
// and the quantity stepper. Same host elements and ui-* tokens as pos-ui.
import type { KeyboardEvent, ReactNode } from "react"
import { Button as DomButton } from "@acme/ui/html/elements"
import { Input, Label, Paragraph, Text, View } from "@acme/ui/html/host"
import { allowedDay } from "@acme/ui/calendar-date"

import type { TicketingRequestError } from "./ticketing-api"
import { errorMessage, PAGE, SHOW_SERVER_MESSAGE, UNAVAILABLE, type SectionId } from "./ticketing-copy"
import { ActionButton, FOCUS, InlineMessage, SelectField, StateBlock } from "../pos/pos-ui"

export const tabId = (section: SectionId) => `tix-tab-${section}`
export const panelId = (section: SectionId) => `tix-panel-${section}`

const nextIndex = (current: number, key: string, count: number): number | null => {
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % count
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + count) % count
  if (key === "Home") return 0
  if (key === "End") return count - 1
  return null
}

/** WAI-ARIA tabs (arrow keys, Home, End; one tab stop) from sm up, a labelled select below sm. */
export function TicketingTabs({
  sections,
  value,
  onChange,
}: {
  sections: readonly { value: SectionId; label: string }[]
  value: SectionId
  onChange: (section: SectionId) => void
}) {
  const index = sections.findIndex((s) => s.value === value)
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const next = nextIndex(index, event.key, sections.length)
    const target = next === null ? undefined : sections[next]
    if (!target) return
    event.preventDefault()
    onChange(target.value)
    document.getElementById(tabId(target.value))?.focus()
  }
  return (
    <>
      <View role="tablist" aria-label={PAGE.sectionsName} className="hidden flex-wrap gap-1 rounded-lg bg-ui-bg-component p-1 sm:flex">
        {sections.map((s) => {
          const selected = s.value === value
          return (
            <DomButton
              key={s.value}
              type="button"
              role="tab"
              id={tabId(s.value)}
              aria-selected={selected}
              aria-controls={selected ? panelId(s.value) : undefined}
              tabIndex={selected ? 0 : -1}
              onKeyDown={onKeyDown}
              onClick={() => onChange(s.value)}
              className={`txt-compact-small-plus inline-flex min-h-11 items-center rounded-md px-3 ${selected ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"} ${FOCUS}`}
            >
              {s.label}
            </DomButton>
          )
        })}
      </View>
      <View className="sm:hidden">
        <SelectField
          id="tix-section"
          label={PAGE.sectionLabel}
          value={value}
          onChange={(next) => {
            const match = sections.find((s) => s.value === next)
            if (match) onChange(match.value)
          }}
          options={sections}
        />
      </View>
    </>
  )
}

/**
 * One load's failure, worded by its code. A route the server does not serve
 * (route_missing) reads "not available on this server yet" with no retry,
 * which would answer the same.
 */
export function FailureBlock({ error, what, route, onRetry }: { error: TicketingRequestError; what: string; route: string; onRetry?: () => void }) {
  if (error.code === "route_missing") {
    return <StateBlock title={UNAVAILABLE.title(what)} body={UNAVAILABLE.body} extra={UNAVAILABLE.developer(route)} />
  }
  return (
    <StateBlock
      tone="error"
      title={errorMessage(error.code)}
      body={SHOW_SERVER_MESSAGE.has(error.code) ? error.message : undefined}
      action={onRetry && error.code !== "business_not_assigned" && error.code !== "forbidden" ? <ActionButton label={PAGE.retry} onPress={onRetry} /> : undefined}
    />
  )
}

/** A write's refusal under its form: the copy for its code, then the server's words when they say more. */
export function WriteError({ error, id }: { error: TicketingRequestError | null | undefined; id?: string }) {
  if (!error) return null
  return (
    <InlineMessage tone="error" id={id}>
      {SHOW_SERVER_MESSAGE.has(error.code) && error.message ? `${errorMessage(error.code)} ${error.message}` : errorMessage(error.code)}
    </InlineMessage>
  )
}

/** "21–40 of 133" with Previous and Next. Shown only when there is more than one page. */
export function Pager({ offset, pageSize, count, busy, onPage }: { offset: number; pageSize: number; count: number; busy: boolean; onPage: (offset: number) => void }) {
  if (count <= pageSize) return null
  return (
    <View className="flex flex-wrap items-center justify-between gap-3">
      <Text className="txt-compact-small tabular-nums text-ui-fg-subtle" aria-live="polite">
        {PAGE.range(offset + 1, Math.min(offset + pageSize, count), count)}
      </Text>
      <View className="flex gap-2">
        <ActionButton label={PAGE.previous} disabled={offset === 0 || busy} onPress={() => onPage(Math.max(0, offset - pageSize))} />
        <ActionButton label={PAGE.next} disabled={offset + pageSize >= count || busy} onPress={() => onPage(offset + pageSize)} />
      </View>
    </View>
  )
}

const FIELD = `txt-compact-small min-h-11 w-full rounded-md bg-ui-bg-field px-3 text-ui-fg-base shadow-borders-base disabled:cursor-not-allowed disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${FOCUS}`

/**
 * A civil-day field with the shared calendar contract (@acme/ui/calendar-date):
 * the browser's date input, accepting only days `allowedDay` accepts, as the
 * shared CalendarDatePicker does.
 */
export function DateField({ id, label, value, onChange, min, max, disabled }: { id: string; label: string; value: string; onChange: (day: string) => void; min?: string; max?: string; disabled?: boolean }) {
  return (
    <View className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={id} className="txt-compact-small-plus text-ui-fg-base">
        {label}
      </Label>
      <Input
        id={id}
        type="date"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(event) => {
          const day = event.currentTarget.value
          if (day === "" || allowedDay(day, min, max)) onChange(day)
        }}
        className={FIELD}
      />
    </View>
  )
}

/** A quantity with − and + buttons; the number is announced with the item's name. */
export function Stepper({ name, value, max, disabled, onChange, decreaseLabel, increaseLabel, quantityLabel }: {
  name: string
  value: number
  max: number
  disabled?: boolean
  onChange: (next: number) => void
  decreaseLabel: string
  increaseLabel: string
  quantityLabel: string
}) {
  const step = "txt-compact-medium-plus inline-flex size-11 items-center justify-center rounded-md bg-ui-button-neutral text-ui-fg-base shadow-buttons-neutral hover:bg-ui-button-neutral-hover disabled:cursor-not-allowed disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled disabled:shadow-none"
  return (
    <View role="group" aria-label={name} className="flex items-center gap-2">
      <DomButton type="button" aria-label={decreaseLabel} disabled={disabled || value <= 0} onClick={() => onChange(value - 1)} className={`${step} ${FOCUS}`}>
        −
      </DomButton>
      <Text aria-label={quantityLabel} aria-live="polite" className="txt-compact-medium-plus w-8 text-center tabular-nums text-ui-fg-base">
        {value}
      </Text>
      <DomButton type="button" aria-label={increaseLabel} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} className={`${step} ${FOCUS}`}>
        +
      </DomButton>
    </View>
  )
}

/** A short success line after a write, polite. */
export function Notice({ children }: { children: ReactNode }) {
  return <InlineMessage tone="success">{children}</InlineMessage>
}

/** A form's frame: a heading inside the panel, fields, then Save and Cancel. */
export function FormFrame({ heading, id, children }: { heading: string; id: string; children: ReactNode }) {
  return (
    <View role="group" aria-labelledby={`${id}-title`} className="flex flex-col gap-4 rounded-lg bg-ui-bg-subtle p-4 shadow-borders-base">
      <Text id={`${id}-title`} className="txt-compact-medium-plus text-ui-fg-base">
        {heading}
      </Text>
      {children}
    </View>
  )
}

export function Hint({ children }: { children: ReactNode }) {
  return <Paragraph className="txt-compact-xsmall text-ui-fg-subtle">{children}</Paragraph>
}
