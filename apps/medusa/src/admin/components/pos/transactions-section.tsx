// Transactions: the location's checkouts, one sale's payments and items, and
// refunds by amount (the contract has no per-line refund; an exchange is a
// refund followed by a new sale for the same customer).
import { View, Paragraph, Text, List, ListItem } from "@acme/ui/html/host"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { useStore } from "@acme/ui/use-instance-store"

import type { SquarePosCheckout, SquarePosCheckoutStatus } from "../../../../../../packages/commerce/square-pos/contract"
import { CHECKOUT_STATUS_LABEL, errorMessage, formatMoney, parseMinor, TENDER_LABEL } from "../../../../../../packages/commerce/square-pos/copy"
import type { RegisterState } from "../../../../../../packages/commerce/square-pos/register-store"
import { dataOf } from "./pos-api"
import { formatTime, PAGE, REFUND_STATUS, TENDER, TRANSACTIONS } from "./pos-copy"
import { TRANSACTIONS_PAGE, type PosController, type PosPageState, type StoreApi } from "./pos-store"
import { ActionButton, Field, InlineMessage, MoneyRow, Panel, SmallForm, StateBlock, Status, Tag, type Tone } from "./pos-ui"
import { PaymentList } from "./register-section"

interface Props {
  page: StoreApi<PosPageState>
  register: StoreApi<RegisterState>
  controller: PosController
}

export const STATUS_TONE: Readonly<Record<SquarePosCheckoutStatus, Tone>> = {
  awaiting_payment: "blue",
  paid: "green",
  completed: "green",
  failed: "red",
  canceled: "neutral",
  partially_refunded: "orange",
  refunded: "neutral",
}

const REFUNDABLE: ReadonlySet<SquarePosCheckoutStatus> = new Set(["paid", "completed", "partially_refunded"])

export function TransactionsSection({ page, register, controller }: Props) {
  const list = useStore(page, (s) => s.txList)
  const offset = useStore(page, (s) => s.txOffset)
  const selected = useStore(page, (s) => s.txSelected)
  const data = dataOf(list)

  const columns: ColumnDef<SquarePosCheckout>[] = [
    { id: "time", header: TRANSACTIONS.time, accessorFn: (row) => row.created_at, cell: ({ row }) => <Text className="tabular-nums">{formatTime(row.original.created_at)}</Text> },
    {
      id: "status",
      header: TRANSACTIONS.status,
      accessorFn: (row) => row.status,
      cell: ({ row }) => <Tag tone={STATUS_TONE[row.original.status]}>{CHECKOUT_STATUS_LABEL[row.original.status]}</Tag>,
    },
    { id: "total", header: TRANSACTIONS.total, accessorFn: (row) => row.total.amount, cell: ({ row }) => <Text className="tabular-nums">{formatMoney(row.original.total)}</Text> },
    {
      id: "tenders",
      header: TRANSACTIONS.tenders,
      enableSorting: false,
      accessorFn: (row) => row.payments.map((p) => TENDER_LABEL[p.tender_type]).join(", "),
    },
    {
      id: "actions",
      header: TRANSACTIONS.actions,
      enableSorting: false,
      cell: ({ row }) => (
        <ActionButton
          label={TRANSACTIONS.view}
          accessibleName={TRANSACTIONS.viewName(formatTime(row.original.created_at))}
          onPress={() => void controller.openTransaction(row.original.id)}
        />
      ),
    },
  ]

  return (
    <View className="flex flex-col gap-3">
      <Panel id="pos-sales" heading={TRANSACTIONS.heading} actions={<ActionButton label={TRANSACTIONS.reload} accessibleName={TRANSACTIONS.reloadName} onPress={() => void controller.loadTransactions(offset)} />}>
        {list.status === "failed" ? (
          <StateBlock tone="error" title={errorMessage(list.error.code)} action={<ActionButton label={PAGE.retry} onPress={() => void controller.loadTransactions(offset)} />} />
        ) : null}
        <DataTable
          data={data?.checkouts ?? []}
          columns={columns}
          caption={TRANSACTIONS.caption}
          getRowId={(row) => row.id}
          selectedRowId={selected ?? undefined}
          loading={!data && (list.status === "loading" || list.status === "idle")}
          emptyState={<StateBlock title={TRANSACTIONS.emptyTitle} body={TRANSACTIONS.emptyBody} />}
          mode={{ kind: "client", pageSize: TRANSACTIONS_PAGE }}
        />
        {data && data.count > TRANSACTIONS_PAGE ? (
          <View className="flex flex-wrap items-center justify-between gap-3">
            <Text className="txt-compact-small tabular-nums text-ui-fg-subtle" aria-live="polite">
              {TRANSACTIONS.range(offset + 1, Math.min(offset + TRANSACTIONS_PAGE, data.count), data.count)}
            </Text>
            <View className="flex gap-2">
              <ActionButton label={TRANSACTIONS.previous} disabled={offset === 0 || list.status === "loading"} onPress={() => void controller.loadTransactions(Math.max(0, offset - TRANSACTIONS_PAGE))} />
              <ActionButton label={TRANSACTIONS.next} disabled={offset + TRANSACTIONS_PAGE >= data.count || list.status === "loading"} onPress={() => void controller.loadTransactions(offset + TRANSACTIONS_PAGE)} />
            </View>
          </View>
        ) : null}
      </Panel>
      {selected ? <SaleDetail page={page} register={register} controller={controller} /> : null}
    </View>
  )
}

function SaleDetail({ page, register, controller }: Props) {
  const detail = useStore(page, (s) => s.txDetail)
  const cartRemote = useStore(page, (s) => s.txCart)
  const refunds = useStore(page, (s) => s.txRefunds)
  const canRefund = useStore(register, (s) => s.me?.permissions.includes("refund") ?? false)
  const checkout = dataOf(detail)

  if (!checkout) {
    return (
      <Panel id="pos-sale-detail" heading={TRANSACTIONS.detailHeading}>
        {detail.status === "failed" ? <StateBlock tone="error" title={errorMessage(detail.error.code)} /> : <Status>{PAGE.loading}</Status>}
      </Panel>
    )
  }

  const cart = dataOf(cartRemote)
  return (
    <Panel
      id="pos-sale-detail"
      heading={`${TRANSACTIONS.detailHeading}, ${formatTime(checkout.created_at)}`}
      description={<Text className="break-all font-mono">{checkout.id}</Text>}
      actions={<ActionButton label={TRANSACTIONS.close} onPress={controller.closeTransaction} />}
    >
      <View className="flex flex-wrap items-center gap-2">
        <Tag tone={STATUS_TONE[checkout.status]}>{CHECKOUT_STATUS_LABEL[checkout.status]}</Tag>
        {checkout.failure_code ? <Text className="txt-compact-xsmall font-mono text-ui-fg-subtle">{checkout.failure_code}</Text> : null}
      </View>
      <View className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <View className="flex flex-col gap-3">
          <View className="flex flex-col gap-1.5">
            <MoneyRow label={TRANSACTIONS.discount} value={checkout.discount} />
            <MoneyRow label={TRANSACTIONS.tax} value={checkout.tax} />
            <MoneyRow label={TRANSACTIONS.total} value={checkout.total} strong />
            {checkout.refunded.amount > 0 ? <MoneyRow label={TRANSACTIONS.refunded} value={checkout.refunded} /> : null}
          </View>
          <Text className="txt-compact-small-plus text-ui-fg-base">{TRANSACTIONS.itemsSold}</Text>
          {cartRemote.status === "failed" ? <InlineMessage tone="muted">{TRANSACTIONS.itemsFailed}</InlineMessage> : null}
          {cartRemote.status === "loading" ? <Status>{PAGE.loading}</Status> : null}
          {cart ? (
            <List aria-label={TRANSACTIONS.itemsSold} className="flex flex-col divide-y divide-ui-border-base">
              {cart.lines.map((line) => (
                <ListItem key={line.id} className="flex items-baseline justify-between gap-3 py-1.5">
                  <Text className="txt-compact-small text-ui-fg-base">{`${line.quantity} × ${line.variant_title ? `${line.product_title}, ${line.variant_title}` : line.product_title}`}</Text>
                  <Text className="txt-compact-small tabular-nums text-ui-fg-subtle">{formatMoney(line.total)}</Text>
                </ListItem>
              ))}
            </List>
          ) : null}
          <Text className="txt-compact-small-plus text-ui-fg-base">{TRANSACTIONS.payments}</Text>
          <PaymentList checkout={checkout} />
          {refunds.length > 0 ? (
            <>
              <Text className="txt-compact-small-plus text-ui-fg-base">{TRANSACTIONS.refunds}</Text>
              <List aria-label={TRANSACTIONS.refunds} className="flex flex-col gap-1">
                {refunds.map((refund) => (
                  <ListItem key={refund.id} className="flex flex-wrap items-baseline justify-between gap-2">
                    <Text className="txt-compact-small text-ui-fg-base">{refund.reason}</Text>
                    <View className="flex items-center gap-2">
                      <Tag tone={refund.status === "completed" ? "green" : refund.status === "pending" ? "blue" : "red"}>{REFUND_STATUS[refund.status]}</Tag>
                      <Text className="txt-compact-small tabular-nums text-ui-fg-base">{formatMoney(refund.amount)}</Text>
                    </View>
                  </ListItem>
                ))}
              </List>
            </>
          ) : null}
        </View>
        <RefundForm page={page} controller={controller} checkout={checkout} canRefund={canRefund} />
      </View>
    </Panel>
  )
}

function RefundForm({ page, controller, checkout, canRefund }: { page: StoreApi<PosPageState>; controller: PosController; checkout: SquarePosCheckout; canRefund: boolean }) {
  const amount = useStore(page, (s) => s.refundAmount)
  const reason = useStore(page, (s) => s.refundReason)
  const registerId = useStore(page, (s) => s.refundRegister)
  const busy = useStore(page, (s) => s.refundBusy)
  const error = useStore(page, (s) => s.refundError)
  const done = useStore(page, (s) => s.refundDone)
  const online = useStore(page, (s) => s.online)
  const showReasonError = useStore(page, (s) => s.refundReasonTouched)

  const fullyRefunded = checkout.status === "refunded" || checkout.refunded.amount >= checkout.total.amount
  const heading = <Text className="txt-compact-small-plus text-ui-fg-base">{TRANSACTIONS.refundHeading}</Text>
  if (!canRefund) return <View className="flex flex-col gap-2">{heading}<Paragraph className="txt-small text-ui-fg-subtle">{TRANSACTIONS.noPermission}</Paragraph></View>
  if (fullyRefunded || !REFUNDABLE.has(checkout.status)) {
    return (
      <View className="flex flex-col gap-2">
        {heading}
        {done ? <InlineMessage tone="success">{TRANSACTIONS.done(formatMoney(done))}</InlineMessage> : null}
        <Paragraph className="txt-small text-ui-fg-subtle">{fullyRefunded ? TRANSACTIONS.fullyRefunded : TRANSACTIONS.notPaid}</Paragraph>
      </View>
    )
  }

  const currency = checkout.total.currency
  const left = { amount: checkout.total.amount - checkout.refunded.amount, currency }
  const amountMinor = amount.trim() ? parseMinor(amount, currency) : undefined
  const amountError = amountMinor === null ? TENDER.amountInvalid : null
  const hasCash = checkout.payments.some((p) => p.tender_type === "cash")
  const reasonMissing = !reason.trim()
  const valid = amountMinor !== null && amountMinor !== 0 && !reasonMissing && (!hasCash || registerId.trim() !== "")

  const submit = (exchange: boolean) => {
    if (!valid) {
      page.setState({ refundReasonTouched: true })
      return
    }
    void controller.refund({ amountMinor: amountMinor ?? undefined, reason: reason.trim(), registerId: hasCash ? registerId.trim() : undefined, exchange })
  }

  return (
    <SmallForm label={TRANSACTIONS.refundHeading} onSubmit={() => submit(false)}>
      {heading}
      <Field
        id="pos-refund-amount"
        label={TRANSACTIONS.amountLabel}
        hint={TRANSACTIONS.amountHint(formatMoney(left))}
        inputMode="decimal"
        value={amount}
        onChange={(value) => controller.editRefund({ refundAmount: value })}
        error={amountError}
        disabled={busy}
      />
      <Field
        id="pos-refund-reason"
        label={TRANSACTIONS.reasonLabel}
        hint={TRANSACTIONS.reasonHint}
        value={reason}
        maxLength={192}
        required
        onChange={(value) => controller.editRefund({ refundReason: value })}
        error={showReasonError && reasonMissing ? TRANSACTIONS.reasonRequired : null}
        disabled={busy}
      />
      {hasCash ? (
        <Field
          id="pos-refund-register"
          label={TRANSACTIONS.registerLabel}
          hint={TRANSACTIONS.registerHint}
          value={registerId}
          onChange={(value) => controller.editRefund({ refundRegister: value })}
          disabled={busy}
        />
      ) : null}
      {error ? <InlineMessage tone="error">{errorMessage(error.code)}</InlineMessage> : null}
      {done ? <InlineMessage tone="success">{TRANSACTIONS.done(formatMoney(done))}</InlineMessage> : null}
      <View className="flex flex-wrap gap-2">
        <ActionButton
          type="submit"
          variant="danger"
          label={TRANSACTIONS.refund(amountMinor ? formatMoney({ amount: amountMinor, currency }) : null)}
          busyLabel={TRANSACTIONS.refunding}
          busy={busy}
          disabled={!online}
        />
        <ActionButton label={TRANSACTIONS.exchange} disabled={!online || busy} onPress={() => submit(true)} />
      </View>
      <Paragraph className="txt-compact-xsmall text-ui-fg-muted">{TRANSACTIONS.exchangeHint}</Paragraph>
    </SmallForm>
  )
}
