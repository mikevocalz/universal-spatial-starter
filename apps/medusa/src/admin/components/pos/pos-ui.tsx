// Small compositions of the kit's DOM host elements for the Point of Sale
// page. The @acme/ui/admin barrel renders through react-native and Uniwind,
// which Medusa's admin bundle does not carry, so this page builds on
// @acme/ui/html/host and @acme/ui/html/elements and colours them with the
// dashboard's own ui-* Tailwind tokens, as components/square/sync-ui.tsx does.
import { useRef, type KeyboardEvent, type ReactNode, type Ref } from "react"
import { Button as DomButton, Form as DomForm } from "@acme/ui/html/elements"
import { Button, Header, Heading, Input, Label, Paragraph, Section, Select, Text, View } from "@acme/ui/html/host"

import type { MoneyMinor } from "../../../../../../packages/commerce/square-pos/contract"
import { formatMoney } from "../../../../../../packages/commerce/square-pos/copy"
import type { SectionId } from "./pos-copy"

export const FOCUS = "outline-none focus-visible:shadow-borders-focus"

const BUTTON = {
  primary: "bg-ui-button-inverted text-ui-fg-on-inverted shadow-buttons-inverted hover:bg-ui-button-inverted-hover",
  secondary: "bg-ui-button-neutral text-ui-fg-base shadow-buttons-neutral hover:bg-ui-button-neutral-hover",
  danger: "bg-ui-button-danger text-ui-fg-on-color shadow-buttons-danger hover:bg-ui-button-danger-hover",
} as const

export function ActionButton({
  label,
  busyLabel,
  busy = false,
  disabled = false,
  onPress,
  variant = "secondary",
  accessibleName,
  type = "button",
  wide = false,
}: {
  label: string
  busyLabel?: string
  busy?: boolean
  disabled?: boolean
  onPress?: () => void
  variant?: keyof typeof BUTTON
  /** Names what the button acts on, for screen readers: "Remove Oak stool". */
  accessibleName?: string
  type?: "button" | "submit"
  wide?: boolean
}) {
  return (
    <Button
      type={type}
      onPress={onPress}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      aria-label={accessibleName ? (busy && busyLabel ? `${busyLabel} ${accessibleName}` : accessibleName) : undefined}
      className={`txt-compact-small-plus min-h-11 items-center justify-center whitespace-nowrap rounded-md px-3 disabled:cursor-not-allowed disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled disabled:shadow-none ${wide ? "w-full" : ""} ${BUTTON[variant]} ${FOCUS}`}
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

/** A status word on a tinted chip. The word carries the meaning; the tint repeats it. */
export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <Text className={`txt-compact-xsmall-plus inline-flex items-center rounded-md border px-1.5 py-0.5 ${TAG[tone]}`}>{children}</Text>
}

/** A titled card: the dashboard's Container look on a semantic section. */
export function Panel({ id, heading, description, actions, children, busy }: { id: string; heading: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; busy?: boolean }) {
  return (
    <Section aria-labelledby={`${id}-heading`} aria-busy={busy || undefined} className="flex min-w-0 flex-col divide-y divide-ui-border-base rounded-lg bg-ui-bg-base shadow-elevation-card-rest">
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
export function StateBlock({ title, body, tone = "neutral", action, extra }: { title: string; body?: string; tone?: "neutral" | "error"; action?: ReactNode; extra?: string }) {
  return (
    <View role={tone === "error" ? "alert" : undefined} className="flex flex-col items-start gap-2 py-2">
      <Text className={`txt-compact-small-plus ${tone === "error" ? "text-ui-fg-error" : "text-ui-fg-base"}`}>{title}</Text>
      {body ? <Paragraph className="txt-small max-w-prose text-ui-fg-subtle">{body}</Paragraph> : null}
      {extra ? <Paragraph className="txt-compact-xsmall text-ui-fg-muted">{extra}</Paragraph> : null}
      {action}
    </View>
  )
}

/** One-line inline result under a form: an error (assertive) or a success (polite). */
export function InlineMessage({ tone, children, id }: { tone: "error" | "success" | "muted"; children: ReactNode; id?: string }) {
  const colour = tone === "error" ? "text-ui-fg-error" : tone === "success" ? "text-ui-tag-green-text" : "text-ui-fg-muted"
  return (
    <Paragraph id={id} role={tone === "error" ? "alert" : "status"} className={`txt-small ${colour}`}>
      {children}
    </Paragraph>
  )
}

export function Status({ children }: { children: ReactNode }) {
  return (
    <Text role="status" className="txt-compact-small text-ui-fg-muted">
      {children}
    </Text>
  )
}

const FIELD = `txt-compact-small min-h-11 w-full rounded-md bg-ui-bg-field px-3 text-ui-fg-base shadow-borders-base placeholder:text-ui-fg-muted aria-[invalid=true]:shadow-borders-error disabled:cursor-not-allowed disabled:bg-ui-bg-disabled disabled:text-ui-fg-disabled ${FOCUS}`

/** A labelled text input with an optional hint and error, wired with aria-describedby. */
export function Field({
  id,
  label,
  value,
  onChange,
  hint,
  error,
  placeholder,
  disabled,
  inputMode,
  type = "text",
  autoComplete = "off",
  maxLength,
  inputRef,
  autoFocus,
  onEnter,
  required,
  className = "",
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  hint?: string
  error?: string | null
  placeholder?: string
  disabled?: boolean
  inputMode?: "text" | "decimal" | "email" | "search"
  type?: "text" | "email" | "search"
  autoComplete?: string
  maxLength?: number
  inputRef?: Ref<HTMLInputElement>
  autoFocus?: boolean
  /** Enter outside a form (the barcode field) calls this instead of submitting. */
  onEnter?: () => void
  required?: boolean
  className?: string
}) {
  const searchInputRef = useRef<HTMLInputElement>(null)
  const isSearch = type === "search"
  const described = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined
  const onKeyDown = onEnter
    ? (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key !== "Enter") return
        event.preventDefault()
        onEnter()
      }
    : undefined
  return (
    <View className={`flex min-w-0 flex-col gap-1 ${className}`}>
      <Label htmlFor={id} className="txt-compact-small-plus text-ui-fg-base">
        {label}
      </Label>
      <View role={isSearch ? "search" : undefined} className={isSearch ? "relative" : undefined}>
        {isSearch ? (
          <View aria-hidden className="pointer-events-none absolute inset-y-0 left-0 flex w-10 items-center justify-center text-ui-fg-muted">
            <View className="relative mr-0.5 h-3 w-3 rounded-full border-2 border-current after:absolute after:-bottom-1 after:-right-1 after:h-1.5 after:w-0.5 after:-rotate-45 after:rounded-full after:bg-current" />
          </View>
        ) : null}
        <Input
          ref={isSearch ? searchInputRef : inputRef}
          id={id}
          type={type}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          inputMode={inputMode}
          autoComplete={autoComplete}
          spellCheck={false}
          maxLength={maxLength}
          // Focus on load is the scanner's entry point (docs/design/square/pos-register/handoff.md).
          autoFocus={autoFocus}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={described}
          className={isSearch ? `${FIELD} pl-10 pr-12 [&::-webkit-search-cancel-button]:appearance-none` : FIELD}
        />
        {isSearch && value && !disabled ? (
          <DomButton
            type="button"
            aria-label="Clear search"
            className={`absolute inset-y-0 right-0 w-11 rounded-md text-xl text-ui-fg-muted hover:bg-ui-bg-field-hover ${FOCUS}`}
            onClick={() => { onChange(""); searchInputRef.current?.focus() }}
          >
            ×
          </DomButton>
        ) : null}
      </View>
      {hint ? (
        <Paragraph id={`${id}-hint`} className="txt-compact-xsmall text-ui-fg-subtle">
          {hint}
        </Paragraph>
      ) : null}
      {error ? (
        <Paragraph id={`${id}-error`} className="txt-compact-xsmall text-ui-fg-error">
          {error}
        </Paragraph>
      ) : null}
    </View>
  )
}

export function SelectField({
  id,
  label,
  value,
  onChange,
  options,
  disabled,
  hint,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
  options: readonly { value: string; label: string }[]
  disabled?: boolean
  hint?: string
}) {
  return (
    <View className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={id} className="txt-compact-small-plus text-ui-fg-base">
        {label}
      </Label>
      <Select id={id} value={value} onValueChange={onChange} options={options} disabled={disabled} aria-describedby={hint ? `${id}-hint` : undefined} className={FIELD} />
      {hint ? (
        <Paragraph id={`${id}-hint`} className="txt-compact-xsmall text-ui-fg-subtle">
          {hint}
        </Paragraph>
      ) : null}
    </View>
  )
}

/** A real form, so Enter submits; the page never reloads. */
export function SmallForm({ label, onSubmit, children, className = "" }: { label: string; onSubmit: () => void; children: ReactNode; className?: string }) {
  return (
    <DomForm
      aria-label={label}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
      className={`flex flex-col gap-3 ${className}`}
    >
      {children}
    </DomForm>
  )
}

/** A label and an amount on one line; amounts use tabular figures so columns line up. */
export function MoneyRow({ label, value, strong = false }: { label: string; value: MoneyMinor | null; strong?: boolean }) {
  return (
    <View className={`flex items-baseline justify-between gap-4 ${strong ? "txt-compact-medium-plus text-ui-fg-base" : "txt-compact-small text-ui-fg-subtle"}`}>
      <Text>{label}</Text>
      <Text className="tabular-nums text-ui-fg-base">{value ? formatMoney(value) : "–"}</Text>
    </View>
  )
}

export const tabId = (section: SectionId) => `pos-tab-${section}`
export const panelId = (section: SectionId) => `pos-panel-${section}`

const nextIndex = (current: number, key: string, count: number): number | null => {
  if (key === "ArrowRight" || key === "ArrowDown") return (current + 1) % count
  if (key === "ArrowLeft" || key === "ArrowUp") return (current - 1 + count) % count
  if (key === "Home") return 0
  if (key === "End") return count - 1
  return null
}

/** WAI-ARIA tabs (arrow keys, Home, End; one tab stop) from sm up, a labelled select below sm. */
export function SectionTabs({
  sections,
  value,
  onChange,
  name,
  selectLabel,
}: {
  sections: readonly { value: SectionId; label: string }[]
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
              className={`txt-compact-small-plus inline-flex min-h-11 items-center rounded-md px-3 ${selected ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"} ${FOCUS}`}
            >
              {s.label}
            </DomButton>
          )
        })}
      </View>
      <View className="sm:hidden">
        <SelectField
          id="pos-section"
          label={selectLabel}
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
