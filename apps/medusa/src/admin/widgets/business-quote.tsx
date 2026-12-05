// Work directly from Medusa's draft order so staff never price a quote twice.
import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminDraftOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { useCallback, useEffect } from "react"
import { useAppForm } from "@acme/ui/admin/form"
import { Button, Heading, Paragraph, Section, Text, View } from "@acme/ui/html/host"
import { useInstanceStore, useStore } from "@acme/ui/use-instance-store"

import { errorText, sdk } from "../lib/sdk"

type Terms = "prepaid" | "net_15" | "net_30" | "net_60"
type Quote = {
  status: "issued" | "converted" | "withdrawn"
  id: string
  agreed_subtotal: number
  currency_code: string
  expires_at: string
  payment_terms: Terms
  po_number: string | null
}
type Workspace = { quote: Quote | null; terms: Terms | null; can_withdraw: boolean }
type State = {
  workspace: Workspace | null
  error: string | null
  notice: string | null
  pending: boolean
  confirm: boolean
}

const LABEL: Record<Terms, string> = { prepaid: "Prepaid", net_15: "Net 15 days", net_30: "Net 30 days", net_60: "Net 60 days" }
const OPTIONS = Object.entries(LABEL).map(([value, label]) => ({ value, label }))
const STATUS: Record<Quote["status"], string> = { issued: "Issued", converted: "Accepted", withdrawn: "Withdrawn" }
const actionClass = "h-9 rounded-md border px-3 text-sm font-medium text-ui-fg-base hover:bg-ui-bg-base-hover focus-visible:outline"
const issueClass = actionClass + " bg-ui-bg-highlight"
const validDays = ({ value }: { value: string }) => /^[1-9][0-9]?$/.test(value) && Number(value) <= 90
  ? undefined : "Enter a whole number from 1 to 90."

function IssueForm({ defaultTerms, pending, onIssue }: { defaultTerms: Terms; pending: boolean; onIssue: (terms: Terms, days: number) => Promise<void> }) {
  const form = useAppForm({
    defaultValues: { terms: defaultTerms, days: "30" },
    onSubmit: async ({ value }) => {
      if (validDays({ value: value.days })) return
      await onIssue(value.terms, Number(value.days))
    },
  })

  return (
    <View className="grid gap-4">
      <Paragraph className="text-sm text-ui-fg-subtle">Issue the current draft and its prices to this business account. This does not place an order.</Paragraph>
      <View className="grid gap-3 sm:grid-cols-2">
        <form.AppField name="terms">
          {(field) => <field.Select label="Payment terms" options={OPTIONS} />}
        </form.AppField>
        <form.AppField name="days" validators={{ onChange: validDays }}>
          {(field) => <field.TextField label="Days until expiry" inputMode="numeric" required maxLength={2} />}
        </form.AppField>
      </View>
      <View className="flex items-start">
        <form.AppForm>
          <form.SubmitButton title={pending ? "Issuing quote…" : "Issue business quote"} />
        </form.AppForm>
      </View>
    </View>
  )
}

function QuoteWorkspace({ draftId }: { draftId: string }) {
  const page = useInstanceStore<State>(() => ({ workspace: null, error: null, notice: null, pending: false, confirm: false }))
  const { workspace, error, notice, pending, confirm } = useStore(page)
  const load = useCallback(async () => {
    try {
      const result = await sdk.client.fetch<Workspace>(`/admin/b2b/quote-drafts/${encodeURIComponent(draftId)}`)
      page.setState({ workspace: result, error: null })
    } catch (err) {
      // Fail closed: a stale pre-dispatch view must never leave issue/withdraw offered.
      page.setState({ workspace: null, error: errorText(err) })
    }
  }, [draftId, page])
  useEffect(() => { void load() }, [load])

  async function write(path: string, body: Record<string, unknown>, success: string) {
    if (page.getState().pending) return
    page.setState({ pending: true, error: null, notice: null })
    try {
      await sdk.client.fetch(path, { method: "POST", body })
      page.setState({ workspace: null, notice: success, confirm: false })
      await load()
    } catch (err) {
      page.setState({ workspace: null, confirm: false, error: errorText(err) })
    } finally {
      page.setState({ pending: false })
    }
  }

  const quote = workspace?.quote
  return (
    <Section aria-label="Business quote" className="flex flex-col gap-3 rounded-lg bg-ui-bg-base px-6 py-4 shadow-elevation-card-rest">
      <Heading level={2} className="txt-compact-medium-plus text-ui-fg-base">Business quote</Heading>
      {notice ? <Text role="status" className="text-sm text-ui-fg-base">{notice}</Text> : null}
      {error ? (
        <View className="flex flex-col items-start gap-2">
          <Text role="alert" className="text-sm text-ui-fg-error">{error}</Text>
          <Button type="button" className={actionClass} onPress={() => void load()}>Refresh quote</Button>
        </View>
      ) : quote ? (
        <View className="flex flex-col items-start gap-2">
          <Text className="font-medium text-ui-fg-base">{STATUS[quote.status]} · {new Intl.NumberFormat("en-US", { style: "currency", currency: quote.currency_code }).format(quote.agreed_subtotal)} quoted subtotal</Text>
          <Text className="text-sm text-ui-fg-subtle">{LABEL[quote.payment_terms]} · Expires {new Date(quote.expires_at).toLocaleDateString("en-US")}</Text>
          {quote.po_number ? <Text className="text-sm text-ui-fg-subtle">PO {quote.po_number}</Text> : null}
          {workspace?.can_withdraw && !confirm ? (
            <Button type="button" className={actionClass} disabled={pending} onPress={() => page.setState({ confirm: true })}>Withdraw quote</Button>
          ) : workspace?.can_withdraw && confirm ? (
            <View className="flex flex-col gap-2">
              <Paragraph className="text-sm text-ui-fg-subtle">The customer won’t be able to accept this quote. The draft order stays in Medusa.</Paragraph>
              <View className="flex flex-wrap gap-2">
                <Button type="button" className={issueClass} disabled={pending} onPress={() => void write(`/admin/b2b/quotes/${encodeURIComponent(quote.id)}/withdraw`, {}, "Quote withdrawn.")}>Confirm withdrawal</Button>
                <Button type="button" className={actionClass} disabled={pending} onPress={() => page.setState({ confirm: false })}>Keep quote</Button>
              </View>
            </View>
          ) : null}
        </View>
      ) : workspace?.terms ? (
        <IssueForm
          defaultTerms={workspace.terms}
          pending={pending}
          onIssue={(payment_terms, valid_days) => write("/admin/b2b/quotes", { draft_order_id: draftId, payment_terms, valid_days }, "Quote issued. Buyers can review it in Account → Business purchases.")}
        />
      ) : workspace ? (
        <Paragraph className="text-sm text-ui-fg-subtle">Use an open draft with products and a customer in an approved business account to issue a quote.</Paragraph>
      ) : <Text role="status" className="text-sm text-ui-fg-subtle">Loading quote…</Text>}
    </Section>
  )
}

function BusinessQuoteWidget({ data }: DetailWidgetProps<AdminDraftOrder>) {
  return <QuoteWorkspace key={data.id} draftId={data.id} />
}

export const config = defineWidgetConfig({ zone: "draft_order.details.after" })
export default BusinessQuoteWidget
