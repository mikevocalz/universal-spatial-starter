import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { convertDraftOrderWorkflow } from "@medusajs/medusa/core-flows"

import type { Invoice, PaymentTerms, Quote } from "../modules/b2b/service"
import { ACCEPTING_ROLES, b2b, buyerOf, retrieveAccount } from "./accounts"
import { issueInvoice } from "./invoices"
import { linesDrift, linesSubtotal, snapshotLines } from "./terms"

// Quote to order at the agreed terms, exactly once.
// Staff price a Medusa draft order (core POST /admin/draft-orders, or the
// Payload inbox quote builder, which calls the same route); Medusa prices it
// for the customer's groups, so an approved buyer's draft carries the
// account's negotiated prices. Issuing records those lines and the account's
// terms. Accepting converts the draft with Medusa's convertDraftOrderWorkflow
// (@medusajs/core-flows dist/draft-order/workflows/convert-draft-order.js),
// under a lock per quote, only while the draft still matches what was
// issued; a repeated or concurrent accept answers the same order.

type DraftOrder = {
  id: string
  status: string
  is_draft_order: boolean
  customer_id: string | null
  currency_code: string
  metadata: Record<string, unknown> | null
  items: { id: string; variant_id: string | null; quantity: number; unit_price: number; title?: string | null }[]
}

const DRAFT_FIELDS = ["id", "status", "is_draft_order", "customer_id", "currency_code", "metadata", "items.id", "items.title", "items.variant_id", "items.quantity", "items.unit_price"]

async function draftOrder(container: MedusaContainer, id: string): Promise<DraftOrder | null> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: DRAFT_FIELDS, filters: { id } })
  return (data[0] as DraftOrder | undefined) ?? null
}

export async function retrieveQuote(container: MedusaContainer, id: string): Promise<Quote | null> {
  const [quote] = (await b2b(container).listB2BQuotes({ id })) as unknown as Quote[]
  return quote ?? null
}

/** Staff preview for this draft. Eligibility is advisory; issueQuote rechecks it on write. */
export async function quoteDraftWorkspace(container: MedusaContainer, id: string) {
  const draft = await draftOrder(container, id)
  if (!draft) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found.")
  const [quote] = (await b2b(container).listB2BQuotes({ draft_order_id: draft.id })) as unknown as Quote[]
  if (quote) {
    const pendingRecovery = !draft.is_draft_order && draft.metadata?.b2b_quote_id === quote.id
    return { quote, terms: null, can_withdraw: quote.status === "issued" && !pendingRecovery }
  }
  if (!draft.is_draft_order || draft.status !== "draft" || !draft.customer_id || !draft.items?.length) {
    return { quote: null, terms: null, can_withdraw: false }
  }
  const membership = await buyerOf(container, draft.customer_id)
  return { quote: null, terms: membership?.account.status === "approved" ? membership.account.payment_terms : null, can_withdraw: false }
}

/** Records the agreed terms of a draft order priced for a buyer of an approved account. */
export async function issueQuote(
  container: MedusaContainer,
  input: { draft_order_id: string; issued_by: string; expires_at: Date; payment_terms?: PaymentTerms },
): Promise<Quote> {
  const draft = await draftOrder(container, input.draft_order_id)
  if (!draft || !draft.is_draft_order || draft.status !== "draft") {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "No open draft order with that id.")
  }
  if (!draft.customer_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The draft order has no customer.")
  const membership = await buyerOf(container, draft.customer_id)
  if (!membership || membership.account.status !== "approved") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The draft order's customer is not a buyer of an approved business account.")
  }
  if (!draft.items?.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The draft order has no lines.")
  const [existing] = (await b2b(container).listB2BQuotes({ draft_order_id: draft.id })) as unknown as Quote[]
  if (existing) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "This draft order is already a quote.")
  const lines = snapshotLines(draft.items)
  return (await b2b(container).createB2BQuotes({
    draft_order_id: draft.id,
    account_id: membership.account.id,
    customer_id: draft.customer_id,
    currency_code: draft.currency_code,
    lines,
    agreed_subtotal: linesSubtotal(lines),
    payment_terms: input.payment_terms ?? membership.account.payment_terms,
    expires_at: input.expires_at,
    issued_by: input.issued_by,
  } as never)) as unknown as Quote
}

/** Takes a quote back before it is accepted. The draft order stays in Medusa Admin. */
export async function withdrawQuote(container: MedusaContainer, id: string): Promise<Quote> {
  return container.resolve(Modules.LOCKING).execute(
    `b2b-quote:${id}`,
    async () => {
      const quote = await retrieveQuote(container, id)
      if (!quote) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Quote not found.")
      if (quote.status === "converted") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This quote is already an order.")
      const order = await draftOrder(container, quote.draft_order_id)
      if (order && !order.is_draft_order && order.metadata?.b2b_quote_id === quote.id) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This quote is already an order.")
      }
      if (quote.status === "withdrawn") return quote
      return (await b2b(container).updateB2BQuotes({ id, status: "withdrawn" })) as unknown as Quote
    },
    { timeout: 10 },
  )
}

export type Acceptance = { quote: Quote; order_id: string; replayed: boolean; invoice: Invoice }

/**
 * A buyer with authority (approver or admin of the quote's account) accepts
 * it, with a purchase-order number when the account requires one.
 */
export async function acceptQuote(
  container: MedusaContainer,
  input: { quote_id: string; customer_id: string; po_number?: string; recover_only?: boolean },
): Promise<Acceptance> {
  const notFound = () => new MedusaError(MedusaError.Types.NOT_FOUND, "Quote not found.")
  // Not yours and not found answer alike.
  const first = await retrieveQuote(container, input.quote_id)
  const membership = await buyerOf(container, input.customer_id)
  if (!first || !membership || membership.account.id !== first.account_id) throw notFound()
  if (!ACCEPTING_ROLES.includes(membership.buyer.role)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Only an approver or admin of this business account can accept a quote.")
  }

  return container.resolve(Modules.LOCKING).execute(
    `b2b-quote:${input.quote_id}`,
    async () => {
      const quote = (await retrieveQuote(container, input.quote_id))!
      if (quote.status === "converted") {
        return { quote, order_id: quote.order_id!, replayed: true, invoice: await issueInvoice(container, quote, quote.order_id!) }
      }
      if (quote.status === "withdrawn") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This quote was withdrawn.")
      const draft = await draftOrder(container, quote.draft_order_id)
      if (!draft) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This quote's order is gone. Ask for a new one.")
      if (!draft.is_draft_order) {
        // Finish bookkeeping for an existing conversion before applying the
        // expiry and account rules that only gate placing a new order.
        if (draft.metadata?.b2b_quote_id !== quote.id) {
          throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This quote's order changed in the store. Ask for a new one.")
        }
        const converted = await markConverted(container, quote, draft.metadata as { po_number?: string | null; accepted_by_customer_id?: string })
        return { quote: converted, order_id: draft.id, replayed: true, invoice: await issueInvoice(container, converted, draft.id) }
      }
      if (input.recover_only) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "No completed order was found for this quote.")
      if (new Date(quote.expires_at).getTime() <= Date.now()) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This quote has expired. Ask for a new one.")
      }
      const account = await retrieveAccount(container, quote.account_id)
      if (account.status !== "approved") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This business account is not approved to buy.")
      // The draft was priced for its customer as a buyer of this account.
      const holder = await buyerOf(container, quote.customer_id)
      if (holder?.account.id !== quote.account_id) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The buyer this quote was priced for no longer buys for this account.")
      }
      if (account.po_required && !input.po_number) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, "This account needs a purchase-order number to accept a quote.")
      }

      const terms = {
        b2b_quote_id: quote.id,
        b2b_account_id: quote.account_id,
        payment_terms: quote.payment_terms,
        po_number: input.po_number ?? null,
        accepted_by_customer_id: input.customer_id,
      }
      if (draft.customer_id !== quote.customer_id || draft.currency_code !== quote.currency_code) {
        throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This quote's order changed in the store. Ask for a new one.")
      }
      const drift = linesDrift(quote.lines, snapshotLines(draft.items ?? []))
      if (drift) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `This quote no longer matches its order (${drift}). Ask for a new one.`)

      // The terms go on the order before it is placed, so order.placed
      // subscribers and a recovering retry read them.
      await container.resolve(Modules.ORDER).updateOrders(draft.id, { metadata: { ...(draft.metadata ?? {}), ...terms } })
      await convertDraftOrderWorkflow(container).run({ input: { id: draft.id } })
      const converted = await markConverted(container, quote, terms)
      return { quote: converted, order_id: draft.id, replayed: false, invoice: await issueInvoice(container, converted, draft.id) }
    },
    { timeout: 30 },
  )
}

async function markConverted(
  container: MedusaContainer,
  quote: Quote,
  terms: { po_number?: string | null; accepted_by_customer_id?: string },
): Promise<Quote> {
  return (await b2b(container).updateB2BQuotes({
    id: quote.id,
    status: "converted",
    order_id: quote.draft_order_id,
    po_number: terms.po_number ?? null,
    accepted_by_customer_id: terms.accepted_by_customer_id ?? null,
    converted_at: new Date(),
  })) as unknown as Quote
}
