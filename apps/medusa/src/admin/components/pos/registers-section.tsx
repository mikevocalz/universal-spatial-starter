// Registers & cash drawers: the current register session, open with a float,
// paid in / paid out, close with the counted cash, then the server's
// variance. Session history and its cash movements, and Square's own drawer
// shifts read only when the merchant granted them.
import { Fieldset, Input, Label, Legend, List, ListItem, Paragraph, Text, View } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useStore } from "@acme/ui/use-instance-store"

import type { MoneyMinor, SquarePosCashDrawerShiftListResponse, SquarePosRegisterSession } from "../../../../../../packages/commerce/square-pos/contract"
import { errorMessage, formatMoney, parseMinor } from "../../../../../../packages/commerce/square-pos/copy"
import type { RegisterState } from "../../../../../../packages/commerce/square-pos/register-store"
import { capability } from "../../../../../../packages/commerce/square-pos/tenders"
import { dataOf } from "./pos-api"
import { capabilityReason, DRAWER, formatTime, MOVEMENT, PAGE, SESSION, TENDER } from "./pos-copy"
import type { PosController, PosPageState, StoreApi } from "./pos-store"
import { ActionButton, Field, InlineMessage, MoneyRow, Panel, SmallForm, StateBlock, Status, Tag } from "./pos-ui"

interface Props {
  page: StoreApi<PosPageState>
  register: StoreApi<RegisterState>
  controller: PosController
}

type Shift = SquarePosCashDrawerShiftListResponse["shifts"][number]

/** The currency typed amounts are read in: the session's, else the cart's, else the catalog's. */
function useDrawerCurrency(register: StoreApi<RegisterState>): string | null {
  return useStore(register, (s) => s.session?.opening_float.currency ?? s.cart?.currency ?? s.variants.find((v) => v.price)?.price?.currency ?? null)
}

export function RegistersSection({ page, register, controller }: Props) {
  const sessionsOn = useStore(register, (s) => capability(s.capabilities, "register_sessions")?.enabled ?? false)
  const sessionsCapability = useStore(register, (s) => capability(s.capabilities, "register_sessions"))
  const registerId = useStore(register, (s) => s.registerId)

  if (!sessionsOn) {
    return (
      <Panel id="pos-drawer" heading={DRAWER.heading(registerId)}>
        <StateBlock title={SESSION.off} body={capabilityReason(sessionsCapability)} />
      </Panel>
    )
  }
  return (
    <View className="flex flex-col gap-3">
      <CurrentSession page={page} register={register} controller={controller} />
      <History page={page} register={register} controller={controller} />
      <SquareShifts page={page} register={register} />
    </View>
  )
}

function CurrentSession({ page, register, controller }: Props) {
  const session = useStore(register, (s) => s.session)
  const registerId = useStore(register, (s) => s.registerId)
  const error = useStore(register, (s) => (s.status === "ready" ? s.error : null))
  const permissions = useStore(register, (s) => s.me?.permissions)
  const busy = useStore(page, (s) => s.drawerBusy)
  const message = useStore(page, (s) => s.drawerMessage)
  const online = useStore(page, (s) => s.online)
  const currency = useDrawerCurrency(register)
  const canOpenClose = permissions?.includes("register_open_close") ?? false
  const canMove = permissions?.includes("cash_movement") ?? false
  const open = session?.status === "open"

  return (
    <Panel
      id="pos-drawer"
      heading={DRAWER.heading(registerId)}
      busy={busy !== null}
      actions={session ? <Tag tone={open ? "green" : "neutral"}>{open ? DRAWER.open : DRAWER.closed}</Tag> : <Tag tone="neutral">{DRAWER.closed}</Tag>}
    >
      {session ? <SessionSummary session={session} /> : null}
      {error ? <InlineMessage tone="error">{errorMessage(error.code)}</InlineMessage> : null}
      {!currency ? <InlineMessage tone="muted">{DRAWER.noCurrency}</InlineMessage> : null}
      {!open ? (
        canOpenClose ? (
          <OpenForm page={page} controller={controller} currency={currency} disabled={!online || busy !== null} busy={busy === "open"} />
        ) : (
          <Paragraph className="txt-small text-ui-fg-subtle">{DRAWER.noOpenClose}</Paragraph>
        )
      ) : (
        <View className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {canMove ? (
            <MoveForm page={page} controller={controller} currency={currency} disabled={!online || busy !== null} busy={busy === "move"} recorded={message === "recorded"} />
          ) : (
            <Paragraph className="txt-small text-ui-fg-subtle">{DRAWER.noMovement}</Paragraph>
          )}
          {canOpenClose ? (
            <CloseForm page={page} controller={controller} currency={currency} disabled={!online || busy !== null} busy={busy === "close"} />
          ) : (
            <Paragraph className="txt-small text-ui-fg-subtle">{DRAWER.noOpenClose}</Paragraph>
          )}
        </View>
      )}
    </Panel>
  )
}

function SessionSummary({ session }: { session: SquarePosRegisterSession }) {
  const variance = session.variance
  return (
    <View className="flex flex-col gap-3">
      <Paragraph className="txt-small text-ui-fg-subtle">
        {DRAWER.openedAt(formatTime(session.opened_at), session.opened_by)}
        {session.closed_at ? ` · ${DRAWER.closedAt(formatTime(session.closed_at), session.closed_by ?? "")}` : ""}
      </Paragraph>
      <View className="grid max-w-md grid-cols-1 gap-1.5">
        <MoneyRow label={DRAWER.float} value={session.opening_float} />
        <MoneyRow label={DRAWER.cashSales} value={session.cash_sales} />
        <MoneyRow label={DRAWER.paidIn} value={session.paid_in} />
        <MoneyRow label={DRAWER.paidOut} value={session.paid_out} />
        <MoneyRow label={DRAWER.cashRefunds} value={session.cash_refunds} />
        <MoneyRow label={DRAWER.expected} value={session.expected_cash} strong />
        {session.counted_cash ? <MoneyRow label={DRAWER.counted} value={session.counted_cash} /> : null}
        {variance ? (
          <View role="status" className="flex items-baseline justify-between gap-4">
            <Text className="txt-compact-medium-plus text-ui-fg-base">{DRAWER.variance}</Text>
            <Tag tone={variance.amount === 0 ? "green" : "orange"}>{formatMoney(variance)}</Tag>
          </View>
        ) : null}
        {session.note ? <Paragraph className="txt-small text-ui-fg-subtle">{session.note}</Paragraph> : null}
      </View>
    </View>
  )
}

function amountState(text: string, currency: string | null): { minor: number | null; error: string | null } {
  if (!currency || !text.trim()) return { minor: null, error: null }
  const minor = parseMinor(text, currency)
  return { minor, error: minor === null ? TENDER.amountInvalid : null }
}

function OpenForm({ page, controller, currency, disabled, busy }: { page: StoreApi<PosPageState>; controller: PosController; currency: string | null; disabled: boolean; busy: boolean }) {
  const float = useStore(page, (s) => s.drawerFloat)
  const { minor, error } = amountState(float, currency)
  return (
    <SmallForm label={DRAWER.openHeading} onSubmit={() => {
        if (minor !== null && !disabled) void controller.openRegister(minor)
      }} className="max-w-sm">
      <Text className="txt-compact-small-plus text-ui-fg-base">{DRAWER.openHeading}</Text>
      <Field id="pos-float" label={DRAWER.floatLabel} inputMode="decimal" value={float} onChange={(value) => page.setState({ drawerFloat: value })} error={error} disabled={!currency || busy} />
      <ActionButton type="submit" variant="primary" label={DRAWER.openButton} busyLabel={DRAWER.opening} busy={busy} disabled={disabled || minor === null} />
    </SmallForm>
  )
}

function MoveForm({ page, controller, currency, disabled, busy, recorded }: { page: StoreApi<PosPageState>; controller: PosController; currency: string | null; disabled: boolean; busy: boolean; recorded: boolean }) {
  const type = useStore(page, (s) => s.moveType)
  const amount = useStore(page, (s) => s.moveAmount)
  const reason = useStore(page, (s) => s.moveReason)
  const { minor, error } = amountState(amount, currency)
  const ok = minor !== null && minor > 0 && reason.trim() !== ""
  return (
    <SmallForm label={DRAWER.moveHeading} onSubmit={() => {
        if (ok && !disabled && minor !== null) void controller.moveCash(minor, reason.trim())
      }}>
      <Text className="txt-compact-small-plus text-ui-fg-base">{DRAWER.moveHeading}</Text>
      <Fieldset className="flex gap-4">
        <Legend className="sr-only">{DRAWER.moveLegend}</Legend>
        {(["paid_in", "paid_out"] as const).map((value) => (
          <View key={value} className="flex min-h-11 items-center gap-2">
            <Input id={`pos-move-${value}`} type="radio" name="pos-move" value={value} checked={type === value} onChange={() => page.setState({ moveType: value, drawerMessage: null })} className="size-5 accent-ui-fg-base" />
            <Label htmlFor={`pos-move-${value}`} className="txt-compact-small-plus text-ui-fg-base">
              {MOVEMENT[value]}
            </Label>
          </View>
        ))}
      </Fieldset>
      <Field id="pos-move-amount" label={DRAWER.amountLabel} inputMode="decimal" value={amount} onChange={(value) => page.setState({ moveAmount: value, drawerMessage: null })} error={error} disabled={!currency || busy} />
      <Field id="pos-move-reason" label={DRAWER.reasonLabel} value={reason} onChange={(value) => page.setState({ moveReason: value, drawerMessage: null })} disabled={busy} />
      {recorded ? <InlineMessage tone="success">{DRAWER.recorded}</InlineMessage> : null}
      <ActionButton type="submit" label={DRAWER.record} busyLabel={DRAWER.recording} busy={busy} disabled={disabled || !ok} />
    </SmallForm>
  )
}

function CloseForm({ page, controller, currency, disabled, busy }: { page: StoreApi<PosPageState>; controller: PosController; currency: string | null; disabled: boolean; busy: boolean }) {
  const counted = useStore(page, (s) => s.counted)
  const note = useStore(page, (s) => s.closeNote)
  const { minor, error } = amountState(counted, currency)
  return (
    <SmallForm label={DRAWER.closeHeading} onSubmit={() => {
        if (minor !== null && !disabled) void controller.closeRegister(minor, note)
      }}>
      <Text className="txt-compact-small-plus text-ui-fg-base">{DRAWER.closeHeading}</Text>
      <Field id="pos-counted" label={DRAWER.countedLabel} hint={DRAWER.countedHint} inputMode="decimal" value={counted} onChange={(value) => page.setState({ counted: value })} error={error} disabled={!currency || busy} />
      <Field id="pos-close-note" label={DRAWER.noteLabel} value={note} onChange={(value) => page.setState({ closeNote: value })} disabled={busy} />
      <ActionButton type="submit" variant="primary" label={DRAWER.closeButton} busyLabel={DRAWER.closing} busy={busy} disabled={disabled || minor === null} />
    </SmallForm>
  )
}

function History({ page, controller }: Props) {
  const history = useStore(page, (s) => s.history)
  const selected = useStore(page, (s) => s.historySelected)
  const movements = useStore(page, (s) => s.movements)
  const rows = dataOf(history)?.sessions ?? []
  const selectedSession = rows.find((row) => row.id === selected) ?? null
  const moves = dataOf(movements)?.movements ?? []

  const money = (value: MoneyMinor | null) => (value ? formatMoney(value) : "–")
  const columns: ColumnDef<SquarePosRegisterSession>[] = [
    { id: "opened", header: DRAWER.opened, accessorFn: (row) => row.opened_at, cell: ({ row }) => formatTime(row.original.opened_at) },
    { id: "closed", header: DRAWER.closedColumn, accessorFn: (row) => row.closed_at ?? "", cell: ({ row }) => (row.original.closed_at ? formatTime(row.original.closed_at) : DRAWER.stillOpen) },
    { id: "float", header: DRAWER.float, enableSorting: false, cell: ({ row }) => money(row.original.opening_float) },
    { id: "expected", header: DRAWER.expected, enableSorting: false, cell: ({ row }) => money(row.original.expected_cash) },
    { id: "counted", header: DRAWER.counted, enableSorting: false, cell: ({ row }) => money(row.original.counted_cash) },
    {
      id: "variance",
      header: DRAWER.variance,
      enableSorting: false,
      cell: ({ row }) => (row.original.variance ? <Tag tone={row.original.variance.amount === 0 ? "green" : "orange"}>{formatMoney(row.original.variance)}</Tag> : "–"),
    },
    {
      id: "movements",
      header: DRAWER.showMovements,
      enableSorting: false,
      cell: ({ row }) => (
        <ActionButton label={DRAWER.showMovements} accessibleName={DRAWER.showMovementsName(formatTime(row.original.opened_at))} onPress={() => void controller.loadMovements(row.original.id)} />
      ),
    },
  ]

  return (
    <Panel id="pos-history" heading={DRAWER.historyHeading}>
      {history.status === "failed" ? (
        <StateBlock tone="error" title={errorMessage(history.error.code)} action={<ActionButton label={PAGE.retry} onPress={() => void controller.loadHistory()} />} />
      ) : null}
      <DataTable
        data={rows}
        columns={columns}
        caption={DRAWER.historyCaption}
        getRowId={(row) => row.id}
        selectedRowId={selected ?? undefined}
        loading={!dataOf(history) && history.status !== "failed"}
        emptyState={<StateBlock title={DRAWER.historyEmptyTitle} body={DRAWER.historyEmptyBody} />}
        mode={{ kind: "client" }}
      />
      {selectedSession ? (
        <View className="flex flex-col gap-2">
          <Text className="txt-compact-small-plus text-ui-fg-base">{DRAWER.movementsHeading(formatTime(selectedSession.opened_at))}</Text>
          {movements.status === "loading" ? <Status>{PAGE.loading}</Status> : null}
          {movements.status === "failed" ? <InlineMessage tone="error">{errorMessage(movements.error.code)}</InlineMessage> : null}
          {movements.status === "ready" && moves.length === 0 ? <Paragraph className="txt-small text-ui-fg-subtle">{DRAWER.movementsEmpty}</Paragraph> : null}
          {moves.length > 0 ? (
            <List aria-label={DRAWER.movementsHeading(formatTime(selectedSession.opened_at))} className="flex flex-col divide-y divide-ui-border-base">
              {moves.map((move) => (
                <ListItem key={move.id} className="flex flex-wrap items-baseline justify-between gap-2 py-1.5">
                  <View className="flex min-w-0 flex-col">
                    <Text className="txt-compact-small-plus text-ui-fg-base">{MOVEMENT[move.type]}</Text>
                    <Text className="txt-compact-xsmall text-ui-fg-subtle">{[formatTime(move.created_at), move.reason].filter(Boolean).join(" · ")}</Text>
                  </View>
                  <Text className="txt-compact-small tabular-nums text-ui-fg-base">{formatMoney(move.amount)}</Text>
                </ListItem>
              ))}
            </List>
          ) : null}
        </View>
      ) : null}
    </Panel>
  )
}

function SquareShifts({ page, register }: Pick<Props, "page" | "register">) {
  const item = useStore(register, (s) => capability(s.capabilities, "cash_drawer_shifts"))
  const shifts = useStore(page, (s) => s.shifts)
  const money = (value: MoneyMinor | null) => (value ? formatMoney(value) : "–")
  const columns: ColumnDef<Shift>[] = [
    { id: "opened", header: DRAWER.opened, accessorFn: (row) => row.opened_at ?? "", cell: ({ row }) => formatTime(row.original.opened_at) },
    { id: "closed", header: DRAWER.closedColumn, accessorFn: (row) => row.closed_at ?? "", cell: ({ row }) => formatTime(row.original.closed_at) || DRAWER.stillOpen },
    { id: "state", header: DRAWER.state, accessorFn: (row) => row.state },
    { id: "opened_cash", header: DRAWER.float, enableSorting: false, cell: ({ row }) => money(row.original.opened_cash) },
    { id: "expected", header: DRAWER.expected, enableSorting: false, cell: ({ row }) => money(row.original.expected_cash) },
    { id: "closed_cash", header: DRAWER.counted, enableSorting: false, cell: ({ row }) => money(row.original.closed_cash) },
    { id: "description", header: DRAWER.description, enableSorting: false, accessorFn: (row) => row.description ?? "" },
  ]
  return (
    <Panel id="pos-shifts" heading={DRAWER.shiftsHeading} description={DRAWER.shiftsBody}>
      {!item?.enabled ? (
        <StateBlock title={DRAWER.shiftsHeading} body={capabilityReason(item)} />
      ) : shifts.status === "failed" ? (
        <StateBlock tone="error" title={errorMessage(shifts.error.code)} />
      ) : (
        <DataTable
          data={dataOf(shifts)?.shifts ?? []}
          columns={columns}
          caption={DRAWER.shiftsCaption}
          getRowId={(row) => row.id}
          loading={!dataOf(shifts)}
          emptyState={<StateBlock title={DRAWER.shiftsEmpty} />}
          mode={{ kind: "client" }}
        />
      )}
    </Panel>
  )
}
