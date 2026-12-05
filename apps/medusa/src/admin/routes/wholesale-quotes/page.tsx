import { defineRouteConfig } from "@medusajs/admin-sdk"
import { DataTable, type ColumnDef } from "@acme/ui/admin/table"
import { H1 } from "@acme/ui/html/elements"
import { Button, Label, Link, Paragraph, Section, Select, Text, View } from "@acme/ui/html/host"
import { useInstanceStore, useStore } from "@acme/ui/use-instance-store"
import { useEffect } from "react"

import { errorText, sdk } from "../../lib/sdk"

type StatusFilter = "all" | "issued" | "converted" | "withdrawn"
type Quote = {
  id: string
  draft_order_id: string
  order_id: string | null
  account_name: string | null
  status: Exclude<StatusFilter, "all"> | "expired"
  payment_terms: "prepaid" | "net_15" | "net_30" | "net_60"
  agreed_subtotal: number
  currency_code: string
  expires_at: string
}
type QuotePage = { quotes: Quote[]; count: number; offset: number; limit: number }
type Load =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; page: QuotePage }
type State = { status: StatusFilter; offset: number; revision: number; load: Load }

const STATUS = { issued: "Issued", converted: "Accepted", withdrawn: "Withdrawn", expired: "Expired" } as const
const TERMS = { prepaid: "Prepaid", net_15: "Net 15 days", net_30: "Net 30 days", net_60: "Net 60 days" } as const
const date = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })
const button = "min-h-11 rounded-md border px-3 text-sm font-medium text-ui-fg-base hover:bg-ui-bg-base-hover focus-visible:outline disabled:opacity-50"

const columns: ColumnDef<Quote>[] = [
  { header: "Account", accessorFn: (row) => row.account_name ?? "Unavailable account", id: "account", enableSorting: false },
  { header: "Status", accessorFn: (row) => STATUS[row.status], id: "status", enableSorting: false },
  { header: "Quoted subtotal", accessorFn: (row) => new Intl.NumberFormat("en-US", { style: "currency", currency: row.currency_code }).format(row.agreed_subtotal), id: "subtotal", enableSorting: false },
  { header: "Terms", accessorFn: (row) => TERMS[row.payment_terms], id: "terms", enableSorting: false },
  { header: "Expiry (UTC)", accessorFn: (row) => date.format(new Date(row.expires_at)), id: "expiry", enableSorting: false },
  {
    header: "Open record", id: "record", enableSorting: false,
    cell: ({ row }) => {
      const quote = row.original
      const order = quote.status === "converted" ? quote.order_id : null
      const name = order ? "Open order" : "Open draft"
      const href = order ? `/app/orders/${encodeURIComponent(order)}` : `/app/draft-orders/${encodeURIComponent(quote.draft_order_id)}`
      return <Link href={href} aria-label={`${name} for ${quote.account_name ?? quote.id}`} className="text-ui-fg-interactive hover:underline">{name}</Link>
    },
  },
]

function WholesaleQuotesPage() {
  const state = useInstanceStore<State>(() => ({ status: "all", offset: 0, revision: 0, load: { kind: "loading" } }))
  const { status, offset, revision, load } = useStore(state)

  useEffect(() => {
    let active = true
    const search = new URLSearchParams({ status, offset: String(offset) })
    void sdk.client.fetch<QuotePage>(`/admin/b2b/quote-register?${search}`).then(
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
  }, [state, status, offset, revision])

  function request(nextStatus: StatusFilter, nextOffset: number) {
    state.setState((current) => ({ status: nextStatus, offset: nextOffset, revision: current.revision + 1, load: { kind: "loading" } }))
  }

  const page = load.kind === "ready" ? load.page : null
  return (
    <Section aria-labelledby="wholesale-quotes-title" className="flex flex-col gap-4 rounded-lg bg-ui-bg-base p-6 shadow-elevation-card-rest">
      <H1 id="wholesale-quotes-title" className="text-ui-fg-base">Wholesale quotes</H1>
      <Paragraph className="text-sm text-ui-fg-subtle">Review issued quotes and acceptance status. To issue or withdraw a quote, open its draft order.</Paragraph>
      <View className="flex flex-wrap items-end gap-3">
        <View className="flex flex-col gap-1">
          <Label htmlFor="wholesale-quote-status" className="text-sm font-medium">Quote status</Label>
          <Select id="wholesale-quote-status" value={status} onValueChange={(value) => {
            if (value === "all" || value === "issued" || value === "converted" || value === "withdrawn") request(value, 0)
          }} options={[
            { value: "all", label: "All statuses" },
            { value: "issued", label: "Issued and expired" },
            { value: "converted", label: "Accepted" },
            { value: "withdrawn", label: "Withdrawn" },
          ]} className="min-h-11 rounded-md border px-3 text-sm" />
        </View>
        <Button type="button" className={button} onPress={() => request(status, offset)} disabled={load.kind === "loading"}>Refresh quotes</Button>
      </View>
      {load.kind === "error" ? (
        <Text role="alert" className="text-sm text-ui-fg-error">Could not load wholesale quotes. {load.message}</Text>
      ) : (
        <DataTable data={page?.quotes ?? []} columns={columns} getRowId={(quote) => quote.id} caption="Wholesale quote register" mode={{ kind: "client" }} loading={load.kind === "loading"} emptyState={<Text>No quotes match this status.</Text>} />
      )}
      {page && (page.offset > 0 || page.count > page.limit) ? (
        <View className="flex flex-wrap items-center gap-3">
          <Text aria-live="polite" className="text-sm text-ui-fg-subtle">
            {page.quotes.length ? `${page.offset + 1}–${page.offset + page.quotes.length} of ${page.count}` : "No quotes on this page"}
          </Text>
          <Button type="button" className={button} disabled={!page.offset} onPress={() => request(status, page.offset - page.limit)}>Previous page</Button>
          <Button type="button" className={button} disabled={page.offset + page.limit >= page.count || page.offset + page.limit > 9_975} onPress={() => request(status, page.offset + page.limit)}>Next page</Button>
        </View>
      ) : null}
    </Section>
  )
}

export const config = defineRouteConfig({ label: "Wholesale quotes" })
export default WholesaleQuotesPage
