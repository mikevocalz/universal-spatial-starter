import { defineRouteConfig } from "@medusajs/admin-sdk"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { H1 } from "@acme/ui/html/elements"
import { Button, Link, Paragraph, Section, Text, View } from "@acme/ui/html/host"
import { useInstanceStore, useStore } from "@acme/ui/use-instance-store"
import { useEffect } from "react"

import { errorText, sdk } from "../../lib/sdk"

type Invoice = {
  id: string
  number: string
  account_name: string | null
  order_id: string | null
  amount: number
  paid: number | null
  balance: number | null
  currency_code: string
  status: "paid" | "open" | "overdue" | "unavailable"
  due_at: string
  discrepancy_count: number
}
type InvoicePage = { invoices: Invoice[]; count: number; offset: number; limit: number }
type Load =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; page: InvoicePage }
type State = { offset: number; revision: number; load: Load }

const STATUS = { paid: "Paid", open: "Open", overdue: "Overdue", unavailable: "Needs review" } as const
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" })
const button = "min-h-11 rounded-md border px-3 text-sm font-medium text-ui-fg-base hover:bg-ui-bg-base-hover focus-visible:outline disabled:opacity-50"
const money = (amount: number | null, currency: string) =>
  amount === null ? "Unavailable" : new Intl.NumberFormat("en-US", { style: "currency", currency }).format(amount)

const columns: ColumnDef<Invoice>[] = [
  { header: "Invoice", accessorKey: "number", enableSorting: false },
  { header: "Account", accessorFn: (row) => row.account_name ?? "Unavailable account", id: "account", enableSorting: false },
  { header: "Status", accessorFn: (row) => STATUS[row.status], id: "status", enableSorting: false },
  { header: "Invoice amount", accessorFn: (row) => money(row.amount, row.currency_code), id: "amount", enableSorting: false },
  { header: "Paid", accessorFn: (row) => money(row.paid, row.currency_code), id: "paid", enableSorting: false },
  { header: "Balance", accessorFn: (row) => money(row.balance, row.currency_code), id: "balance", enableSorting: false },
  { header: "Due (UTC)", accessorFn: (row) => date.format(new Date(row.due_at)), id: "due", enableSorting: false },
  {
    header: "Reconciliation", id: "order", enableSorting: false,
    cell: ({ row }) => {
      const invoice = row.original
      return <View className="flex flex-col items-start gap-1">
        {invoice.discrepancy_count ? <Text>Review {invoice.discrepancy_count === 1 ? "discrepancy" : `${invoice.discrepancy_count} discrepancies`}</Text> : null}
        {invoice.order_id
          ? <Link href={`/app/orders/${encodeURIComponent(invoice.order_id)}`} aria-label={`Open order for ${invoice.number}`} className="text-ui-fg-interactive hover:underline">Open order</Link>
          : <Text>Order unavailable</Text>}
      </View>
    },
  },
]

function WholesaleInvoicesPage() {
  const state = useInstanceStore<State>(() => ({ offset: 0, revision: 0, load: { kind: "loading" } }))
  const { offset, revision, load } = useStore(state)

  useEffect(() => {
    let active = true
    const search = new URLSearchParams({ offset: String(offset) })
    void sdk.client.fetch<InvoicePage>(`/admin/b2b/invoice-register?${search}`).then(
      (page) => {
        const current = state.getState()
        if (active && current.revision === revision) state.setState({ load: { kind: "ready", page } })
      },
      (error: unknown) => {
        const current = state.getState()
        if (active && current.revision === revision) state.setState({ load: { kind: "error", message: errorText(error) } })
      },
    )
    return () => { active = false }
  }, [state, offset, revision])

  function request(nextOffset: number) {
    state.setState((current) => ({ offset: nextOffset, revision: current.revision + 1, load: { kind: "loading" } }))
  }

  const page = load.kind === "ready" ? load.page : null
  return (
    <Section aria-labelledby="wholesale-invoices-title" className="flex flex-col gap-4 rounded-lg bg-ui-bg-base p-6 shadow-elevation-card-rest">
      <H1 id="wholesale-invoices-title" className="text-ui-fg-base">Wholesale invoices</H1>
      <Paragraph className="text-sm text-ui-fg-subtle">Review what was invoiced, paid, and still due. To investigate a difference, open the Medusa order. This page does not collect payments.</Paragraph>
      <View className="flex">
        <Button type="button" className={button} onPress={() => request(offset)} disabled={load.kind === "loading"}>Refresh invoices</Button>
      </View>
      {load.kind === "error" ? (
        <Text role="alert" className="text-sm text-ui-fg-error">Could not load wholesale invoices. {load.message}</Text>
      ) : (
        <DataTable data={page?.invoices ?? []} columns={columns} getRowId={(invoice) => invoice.id} caption="Wholesale invoice register" mode={{ kind: "client" }} loading={load.kind === "loading"} emptyState={<Text>No wholesale invoices yet.</Text>} />
      )}
      {page && (page.offset > 0 || page.count > page.limit) ? (
        <View className="flex flex-wrap items-center gap-3">
          <Text aria-live="polite" className="text-sm text-ui-fg-subtle">
            {page.invoices.length ? `${page.offset + 1}–${page.offset + page.invoices.length} of ${page.count}` : "No invoices on this page"}
          </Text>
          <Button type="button" className={button} disabled={!page.offset} onPress={() => request(page.offset - page.limit)}>Previous page</Button>
          <Button type="button" className={button} disabled={page.offset + page.limit >= page.count || page.offset + page.limit > 9_975} onPress={() => request(page.offset + page.limit)}>Next page</Button>
        </View>
      ) : null}
    </Section>
  )
}

export const config = defineRouteConfig({ label: "Wholesale invoices" })
export default WholesaleInvoicesPage
