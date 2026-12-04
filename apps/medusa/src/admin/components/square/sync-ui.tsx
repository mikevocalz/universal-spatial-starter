// Small compositions of the kit's DOM host elements for the Square sync
// screen. The @acme/ui/admin barrel renders through react-native and
// Uniwind, which Medusa's admin bundle does not carry, so this screen builds
// on @acme/ui/html/host, @acme/ui/html/elements and @acme/ui/admin/table and
// colours them with the dashboard's own ui-* Tailwind tokens.
import type { KeyboardEvent, ReactNode } from "react"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { Button as DomButton } from "@acme/ui/html/elements"
import { Button, Header, Heading, Label, Paragraph, Section, Select, Text, View } from "@acme/ui/html/host"

import type { SquareSyncPage } from "./sync-api"
import { failureCopy, LOADING, PAGER, RETRY, UNSUPPORTED, type SectionId } from "./sync-copy"
import { dataOf, PAGE_SIZE, type Remote } from "./sync-store"

const FOCUS = "outline-none focus-visible:shadow-borders-focus"

const BUTTON = {
  primary: "bg-ui-button-inverted text-ui-fg-on-inverted shadow-buttons-inverted hover:bg-ui-button-inverted-hover",
  secondary: "bg-ui-button-neutral text-ui-fg-base shadow-buttons-neutral hover:bg-ui-button-neutral-hover",
} as const

export function ActionButton({
  label,
  busyLabel,
  busy = false,
  disabled = false,
  onPress,
  variant = "secondary",
  accessibleName,
}: {
  label: string
  busyLabel?: string
  busy?: boolean
  disabled?: boolean
  onPress: () => void
  variant?: keyof typeof BUTTON
  /** Names the row the button acts on, for screen readers: "Replay payment.updated from 3 Dec". */
  accessibleName?: string
}) {
  return (
    <Button
      onPress={onPress}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      aria-label={accessibleName ? (busy && busyLabel ? `${busyLabel} ${accessibleName}` : accessibleName) : undefined}
      className={`txt-compact-small-plus min-h-11 items-center justify-center whitespace-nowrap rounded-md px-3 disabled:cursor-not-allowed disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled disabled:shadow-none ${BUTTON[variant]} ${FOCUS}`}
    >
      {busy && busyLabel ? busyLabel : label}
    </Button>
  )
}

export type Tone = "green" | "orange" | "red" | "neutral" | "blue"

const TAG: Record<Tone, string> = {
  green: "bg-ui-tag-green-bg text-ui-tag-green-text border-ui-tag-green-border",
  orange: "bg-ui-tag-orange-bg text-ui-tag-orange-text border-ui-tag-orange-border",
  red: "bg-ui-tag-red-bg text-ui-tag-red-text border-ui-tag-red-border",
  neutral: "bg-ui-tag-neutral-bg text-ui-tag-neutral-text border-ui-tag-neutral-border",
  blue: "bg-ui-tag-blue-bg text-ui-tag-blue-text border-ui-tag-blue-border",
}

/** A status word on a tinted chip. The word carries the meaning; the tint only repeats it. */
export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <Text className={`txt-compact-xsmall-plus inline-flex items-center rounded-md border px-1.5 py-0.5 ${TAG[tone]}`}>{children}</Text>
}

/** A titled card, the dashboard's Container look on a semantic section. */
export function Panel({ id, heading, description, actions, children }: { id: string; heading: string; description?: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <Section aria-labelledby={`${id}-heading`} className="flex flex-col divide-y divide-ui-border-base rounded-lg bg-ui-bg-base shadow-elevation-card-rest">
      <Header className="flex flex-wrap items-start justify-between gap-3 px-6 py-4">
        <View className="flex min-w-0 flex-col gap-1">
          <Heading level={3} id={`${id}-heading`} className="txt-compact-medium-plus text-ui-fg-base">
            {heading}
          </Heading>
          {description ? <Paragraph className="txt-small max-w-prose text-ui-fg-subtle">{description}</Paragraph> : null}
        </View>
        {actions}
      </Header>
      <View className="flex flex-col gap-4 px-6 py-4">{children}</View>
    </Section>
  )
}

/** Empty, error, unsupported and permission messages: a title, what to do, an optional action. */
export function StateBlock({ title, body, tone = "neutral", action, extra }: { title: string; body: string; tone?: "neutral" | "error"; action?: ReactNode; extra?: string }) {
  return (
    <View role={tone === "error" ? "alert" : undefined} className="flex flex-col items-start gap-2 py-2">
      <Text className={`txt-compact-small-plus ${tone === "error" ? "text-ui-fg-error" : "text-ui-fg-base"}`}>{title}</Text>
      <Paragraph className="txt-small max-w-prose text-ui-fg-subtle">{body}</Paragraph>
      {extra ? <Paragraph className="txt-compact-xsmall text-ui-fg-muted">{extra}</Paragraph> : null}
      {action}
    </View>
  )
}

/** One load's failure, worded by kind, with a retry. A 404 on a list route reads as "not on this server". */
export function FailureBlock({ remote, onRetry, unsupported }: { remote: Remote<unknown>; onRetry: () => void; unsupported?: { what: string; route: string } }) {
  if (remote.status !== "failed") return null
  if (remote.failure.kind === "missing" && unsupported) {
    return <StateBlock title={UNSUPPORTED.title(unsupported.what)} body={UNSUPPORTED.body(unsupported.what)} extra={UNSUPPORTED.developer(unsupported.route)} />
  }
  const copy = failureCopy(remote.failure, "load")
  const retryable = remote.failure.kind !== "forbidden" && remote.failure.kind !== "signed_out"
  return <StateBlock tone="error" title={copy.title} body={copy.body} action={retryable ? <ActionButton label={RETRY} onPress={onRetry} /> : undefined} />
}

export function Pager({ offset, count, onPage, busy }: { offset: number; count: number; onPage: (offset: number) => void; busy: boolean }) {
  if (count <= PAGE_SIZE && offset === 0) return null
  const from = count === 0 ? 0 : offset + 1
  const to = Math.min(offset + PAGE_SIZE, count)
  return (
    <View className="flex flex-wrap items-center justify-between gap-3">
      <Text className="txt-compact-small text-ui-fg-subtle tabular-nums" aria-live="polite">
        {PAGER.range(from, to, count)}
      </Text>
      <View className="flex gap-2">
        <ActionButton label={PAGER.previous} disabled={busy || offset === 0} onPress={() => onPage(Math.max(0, offset - PAGE_SIZE))} />
        <ActionButton label={PAGER.next} disabled={busy || offset + PAGE_SIZE >= count} onPress={() => onPage(offset + PAGE_SIZE)} />
      </View>
    </View>
  )
}

/** A paged list route as a table, with its loading, empty, failed and unsupported states. */
export function RemoteTable<Row extends object>({
  remote,
  offset,
  columns,
  caption,
  empty,
  getRowId,
  onPage,
  onRetry,
  unsupported,
  fallback,
}: {
  remote: Remote<SquareSyncPage<Row>>
  offset: number
  columns: ColumnDef<Row>[]
  caption: string
  empty: { title: string; body: string }
  getRowId: (row: Row) => string
  onPage: (offset: number) => void
  onRetry: () => void
  unsupported: { what: string; route: string }
  /** Rows the overview already carries, shown when the list route answers 404 on this server. */
  fallback?: { rows: Row[]; note: string }
}) {
  const page = dataOf(remote)
  if (remote.status === "failed" && !page && remote.failure.kind === "missing" && fallback) {
    return (
      <View className="flex flex-col gap-3">
        <Paragraph className="txt-small text-ui-fg-subtle">{fallback.note}</Paragraph>
        <DataTable
          data={fallback.rows}
          columns={columns}
          caption={caption}
          getRowId={getRowId}
          emptyState={<StateBlock title={empty.title} body={empty.body} />}
          mode={{ kind: "client" }}
        />
      </View>
    )
  }
  if (remote.status === "failed" && !page) return <FailureBlock remote={remote} onRetry={onRetry} unsupported={unsupported} />
  const loading = remote.status === "idle" || (remote.status === "loading" && !page)
  return (
    <View className="flex flex-col gap-3">
      {remote.status === "failed" ? <FailureBlock remote={remote} onRetry={onRetry} unsupported={unsupported} /> : null}
      <DataTable
        data={page?.rows ?? []}
        columns={columns}
        caption={caption}
        getRowId={getRowId}
        loading={loading}
        loadingRows={3}
        emptyState={<StateBlock title={empty.title} body={empty.body} />}
        mode={{ kind: "client" }}
      />
      {page ? <Pager offset={offset} count={page.count} busy={remote.status === "loading"} onPage={onPage} /> : null}
      {remote.status === "loading" && page ? (
        <Text role="status" className="txt-compact-small text-ui-fg-muted">
          {LOADING}
        </Text>
      ) : null}
    </View>
  )
}

export const tabId = (section: SectionId) => `square-sync-tab-${section}`
export const panelId = (section: SectionId) => `square-sync-panel-${section}`

const nextIndex = (current: number, key: string, count: number): number | null => {
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % count
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + count) % count
  if (key === "Home") return 0
  if (key === "End") return count - 1
  return null
}

/**
 * The section switch: a WAI-ARIA tab list (arrow keys, Home, End; one tab
 * stop) from sm up, and a labelled select below sm, where ten tabs do not fit.
 */
export function SectionSwitch({
  sections,
  value,
  onChange,
  name,
  selectLabel,
}: {
  sections: readonly { value: SectionId; label: string; count?: number }[]
  value: SectionId
  onChange: (section: SectionId) => void
  name: string
  selectLabel: string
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
      <View role="tablist" aria-label={name} className="hidden flex-wrap gap-1 rounded-lg bg-ui-bg-component p-1 sm:flex">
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
              className={`txt-compact-small-plus inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 ${selected ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"} ${FOCUS}`}
            >
              {s.label}
              {s.count ? (
                <>
                  <Text aria-hidden className="txt-compact-xsmall-plus rounded-full bg-ui-tag-orange-bg px-1.5 text-ui-tag-orange-text tabular-nums">
                    {s.count}
                  </Text>
                  <Text className="sr-only">{`, ${s.count} to review`}</Text>
                </>
              ) : null}
            </DomButton>
          )
        })}
      </View>
      <View className="flex flex-col gap-1 sm:hidden">
        <Label htmlFor="square-sync-section" className="txt-compact-small-plus text-ui-fg-base">
          {selectLabel}
        </Label>
        <Select
          id="square-sync-section"
          value={value}
          onValueChange={(next) => {
            const match = sections.find((s) => s.value === next)
            if (match) onChange(match.value)
          }}
          options={sections.map((s) => ({ value: s.value, label: s.count ? `${s.label} (${s.count})` : s.label }))}
          className={`txt-compact-small min-h-11 rounded-md bg-ui-bg-field px-3 text-ui-fg-base shadow-borders-base ${FOCUS}`}
        />
      </View>
    </>
  )
}
