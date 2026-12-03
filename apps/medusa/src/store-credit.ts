// Gift cards and store credit on Medusa's credit lines. A cart credit line
// (createCartCreditLinesWorkflow) lowers what the shopper pays; Medusa copies
// it onto the order at completion. The ledger in src/modules/store-credit is
// debited in completeCartWorkflow's validate hook, under the account's lock,
// with a key per credit line, so two bags cannot spend one balance twice and
// a retried completion debits once. Refunds to store credit are order credit
// lines (createOrderCreditLinesWorkflow) credited in the same workflow
// (src/workflows/refund-to-store-credit.ts).
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import {
  createCartCreditLinesWorkflow,
  deleteCartCreditLinesWorkflow,
  refreshPaymentCollectionForCartWorkflow,
} from "@medusajs/medusa/core-flows"

import { STORE_CREDIT_MODULE } from "./modules/store-credit"
import { creditToApply } from "./modules/store-credit/balance"
import { generateGiftCardCode, hashGiftCardCode, lastFour } from "./modules/store-credit/codes"
import type StoreCreditModuleService from "./modules/store-credit/service"
import type { Account, Entry } from "./modules/store-credit/service"
import { refundToStoreCreditWorkflow } from "./workflows/refund-to-store-credit"

/** The `reference` Medusa keeps on a cart or order credit line paid from a ledger account (its `reference_id`). */
export const STORE_CREDIT_REFERENCE = "store-credit"
/** The `reference` of an order credit line that refunds to the customer's store credit. */
export const STORE_CREDIT_REFUND_REFERENCE = "store-credit-refund"

export function storeCredit(container: MedusaContainer): StoreCreditModuleService {
  return container.resolve<StoreCreditModuleService>(STORE_CREDIT_MODULE)
}

export function withAccountLock<T>(container: MedusaContainer, accountIds: string[], job: () => Promise<T>): Promise<T> {
  const keys = [...new Set(accountIds)].sort().map((id) => `store-credit:${id}`)
  return container.resolve(Modules.LOCKING).execute(keys, job, { timeout: 10 })
}

const positiveAmount = (amount: unknown): number => {
  const value = typeof amount === "string" ? Number(amount) : amount
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0 || value > 100_000) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter an amount above 0 and at most 100,000.")
  }
  // Amounts are in the currency's main unit with at most two decimals (USD).
  if (Math.round(value * 100) !== value * 100) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Use at most two decimals.")
  return value
}

const currencyOf = (value: unknown): string => {
  const code = typeof value === "string" ? value.trim().toLowerCase() : "usd"
  if (!/^[a-z]{3}$/.test(code)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "currency_code must be a three-letter code.")
  return code
}

export function idempotencyKey(value: unknown, fallback: () => string): string {
  if (value === undefined || value === null || value === "") return fallback()
  if (typeof value !== "string" || !/^[A-Za-z0-9_:.-]{8,120}$/.test(value)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "idempotency_key must be 8 to 120 letters, digits, dashes, dots, colons or underscores.")
  }
  return value
}

/** Issues a gift card. The code is returned here only; afterwards only its last four characters are known. */
export async function issueGiftCard(
  container: MedusaContainer,
  input: { amount?: unknown; currency_code?: unknown; note?: unknown },
): Promise<{ account: Account; balance: number; code: string }> {
  const amount = positiveAmount(input.amount)
  const service = storeCredit(container)
  const code = generateGiftCardCode()
  const account = (await service.createCreditAccounts({
    kind: "gift_card",
    code_hash: hashGiftCardCode(code)!,
    code_last4: lastFour(code),
    currency_code: currencyOf(input.currency_code),
    note: typeof input.note === "string" ? input.note.slice(0, 200) : null,
  })) as unknown as Account
  await service.postEntry({ account_id: account.id, amount, kind: "issue", reference: null, idempotency_key: `issue:${account.id}` })
  return { account, balance: amount, code }
}

/** The customer's store credit account in this currency, created on first use. */
export async function customerAccount(container: MedusaContainer, customerId: string, currencyCode = "usd"): Promise<Account> {
  const service = storeCredit(container)
  return container.resolve(Modules.LOCKING).execute(`store-credit-customer:${customerId}`, async () => {
    const [existing] = (await service.listCreditAccounts({ kind: "store_credit", customer_id: customerId, currency_code: currencyCode })) as unknown as Account[]
    if (existing) return existing
    return (await service.createCreditAccounts({ kind: "store_credit", customer_id: customerId, currency_code: currencyCode })) as unknown as Account
  }, { timeout: 10 })
}

/** Goodwill or a correction on a customer's store credit, by staff. A negative amount may not take the balance below zero. */
export async function adjustCustomerCredit(
  container: MedusaContainer,
  customerId: string,
  input: { amount?: unknown; note?: unknown; idempotency_key?: unknown; currency_code?: unknown },
): Promise<{ account: Account; balance: number; entry: Entry }> {
  const raw = typeof input.amount === "string" ? Number(input.amount) : input.amount
  const amount = typeof raw === "number" && raw < 0 ? -positiveAmount(-raw) : positiveAmount(raw)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "customer", fields: ["id"], filters: { id: customerId } })
  if (!data.length) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Customer not found")
  const account = await customerAccount(container, customerId, currencyOf(input.currency_code))
  const key = idempotencyKey(input.idempotency_key, () => `adjust:${account.id}:${Date.now()}:${Math.random().toString(36).slice(2)}`)
  const service = storeCredit(container)
  return withAccountLock(container, [account.id], async () => {
    if (amount < 0 && (await service.balanceOf(account.id)) + amount < 0) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "That would take the store credit below zero.")
    }
    const { entry } = await service.postEntry({
      account_id: account.id,
      amount,
      kind: "adjust",
      reference: null,
      idempotency_key: key,
      note: typeof input.note === "string" ? input.note.slice(0, 200) : null,
    })
    return { account, balance: await service.balanceOf(account.id), entry }
  })
}

type CartRow = {
  id: string
  total: number
  currency_code: string
  customer_id?: string | null
  completed_at?: string | null
  credit_lines?: ({ id: string; amount: number; reference?: string | null; reference_id?: string | null } | null)[] | null
}

async function cartFor(container: MedusaContainer, cartId: string): Promise<CartRow> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["id", "total", "currency_code", "customer_id", "completed_at", "credit_lines.id", "credit_lines.amount", "credit_lines.reference", "credit_lines.reference_id"],
    filters: { id: cartId },
  })
  const cart = data[0] as CartRow | undefined
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Cart not found")
  if (cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This bag has already been checked out.")
  return cart
}

const ledgerLines = (cart: CartRow) =>
  (cart.credit_lines ?? []).filter((l): l is NonNullable<typeof l> => Boolean(l && l.reference === STORE_CREDIT_REFERENCE && l.reference_id))

/**
 * Puts a gift card (by code) or the signed-in customer's store credit on the
 * bag, for as much of the total as the balance covers. Applying the same
 * account again replaces its line with one for the current balance.
 */
export async function applyCreditToCart(
  container: MedusaContainer,
  cartId: string,
  input: { code?: unknown; actorId?: string | null },
): Promise<void> {
  const service = storeCredit(container)
  let account: Account | undefined
  if (input.code !== undefined) {
    const hash = hashGiftCardCode(input.code)
    ;[account] = hash ? ((await service.listCreditAccounts({ kind: "gift_card", code_hash: hash })) as unknown as Account[]) : []
    // One answer for a code that does not exist and one that is malformed, so codes cannot be probed by error text.
    if (!account || account.disabled_at) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That gift card code is not valid.")
  }
  await container.resolve(Modules.LOCKING).execute(`store-credit-cart:${cartId}`, async () => {
    const cart = await cartFor(container, cartId)
    if (!account) {
      if (!input.actorId || cart.customer_id !== input.actorId) {
        throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in to use your store credit.")
      }
      ;[account] = (await service.listCreditAccounts({ kind: "store_credit", customer_id: input.actorId, currency_code: cart.currency_code })) as unknown as Account[]
      if (!account || account.disabled_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "You have no store credit to use.")
    }
    if (account.currency_code !== cart.currency_code) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This balance is in another currency.")
    const previous = ledgerLines(cart).filter((l) => l.reference_id === account!.id)
    const outstanding = Number(cart.total) + previous.reduce((sum, l) => sum + Number(l.amount), 0)
    const amount = creditToApply(await service.balanceOf(account.id), outstanding)
    if (amount <= 0) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, outstanding <= 0 ? "Nothing is left to pay on this bag." : "This balance is empty.")
    }
    if (previous.length) await deleteCartCreditLinesWorkflow(container).run({ input: { id: previous.map((l) => l.id) } })
    await createCartCreditLinesWorkflow(container).run({
      input: [{
        cart_id: cartId,
        amount,
        reference: STORE_CREDIT_REFERENCE,
        reference_id: account.id,
        metadata: { kind: account.kind, last4: account.code_last4 },
      }],
    })
    await refreshPaymentCollectionForCartWorkflow(container).run({ input: { cart_id: cartId } })
  })
}

export async function removeCreditFromCart(container: MedusaContainer, cartId: string, accountId: string): Promise<void> {
  await container.resolve(Modules.LOCKING).execute(`store-credit-cart:${cartId}`, async () => {
    const lines = ledgerLines(await cartFor(container, cartId)).filter((l) => l.reference_id === accountId)
    if (!lines.length) return
    await deleteCartCreditLinesWorkflow(container).run({ input: { id: lines.map((l) => l.id) } })
    await refreshPaymentCollectionForCartWorkflow(container).run({ input: { cart_id: cartId } })
  })
}

/**
 * Debits every ledger line on a cart that is being completed. Returns the
 * entries this call created, for the hook's compensation; a line already
 * debited (a retried completion) is not debited again.
 */
export async function redeemCartCredit(
  container: MedusaContainer,
  cart: { id: string; total?: unknown; completed_at?: unknown; credit_lines?: ({ id: string; amount: unknown; reference?: string | null; reference_id?: string | null } | null)[] | null },
): Promise<string[]> {
  const lines = (cart.credit_lines ?? []).filter((l): l is NonNullable<typeof l> => Boolean(l && l.reference === STORE_CREDIT_REFERENCE && l.reference_id))
  if (!lines.length) return []
  // A credit line keeps the amount it had when it was added. If the bag got
  // cheaper since, Medusa's total goes below zero and the card would pay for
  // more than the order: refuse until the credit is added again.
  if (!cart.completed_at && Number(cart.total ?? 0) < 0) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Your bag changed after the gift card or store credit was added. Remove it and add it again.")
  }
  const service = storeCredit(container)
  const accountIds = lines.map((l) => l.reference_id!)
  return withAccountLock(container, accountIds, async () => {
    const accounts = (await service.listCreditAccounts({ id: accountIds })) as unknown as Account[]
    const created: string[] = []
    try {
      for (const line of lines) {
        const key = `redeem:${line.id}`
        const [already] = (await service.listCreditEntries({ idempotency_key: key })) as unknown as Entry[]
        if (already) continue
        const account = accounts.find((a) => a.id === line.reference_id)
        const amount = Number(line.amount)
        if (!account || account.disabled_at || (await service.balanceOf(account.id)) < amount) {
          throw new MedusaError(
            MedusaError.Types.NOT_ALLOWED,
            `The ${account?.kind === "store_credit" ? "store credit" : "gift card"} on this bag no longer covers ${amount}. Remove it and add it again.`,
          )
        }
        const { entry } = await service.postEntry({ account_id: account.id, amount: -amount, kind: "redeem", reference: cart.id, idempotency_key: key })
        created.push(entry.id)
      }
    } catch (error) {
      if (created.length) await service.deleteCreditEntries(created)
      throw error
    }
    return created
  })
}

/** Gives back what a cancelled order took from gift cards and store credit, once per credit line. */
export async function releaseOrderCredit(container: MedusaContainer, orderId: string): Promise<number> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "credit_lines.id", "credit_lines.amount", "credit_lines.reference", "credit_lines.reference_id"],
    filters: { id: orderId },
  })
  const lines = ((data[0] as CartRow | undefined)?.credit_lines ?? []).filter(
    (l): l is NonNullable<typeof l> => Boolean(l && l.reference === STORE_CREDIT_REFERENCE && l.reference_id && Number(l.amount) > 0),
  )
  const service = storeCredit(container)
  let released = 0
  for (const line of lines) {
    const { created } = await service.postEntry({
      account_id: line.reference_id!,
      amount: Number(line.amount),
      kind: "release",
      reference: orderId,
      idempotency_key: `release:${line.id}`,
    })
    if (created) released++
  }
  return released
}

/** Refunds part of an order to the customer's store credit (src/workflows/refund-to-store-credit.ts). */
export async function refundOrderToStoreCredit(container: MedusaContainer, orderId: string, input: { amount?: unknown }) {
  const amount = positiveAmount(input.amount)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "customer_id", "currency_code", "customer.has_account"], filters: { id: orderId } })
  const order = data[0] as { id: string; customer_id?: string | null; currency_code: string; customer?: { has_account?: boolean } | null } | undefined
  if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  // Medusa files a guest checkout under a customer record without an account
  // (has_account false): nobody can sign in to spend credit kept there.
  if (!order.customer_id || !order.customer?.has_account) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A guest order can only be refunded to its payment.")
  const account = await customerAccount(container, order.customer_id, order.currency_code)
  return container.resolve(Modules.LOCKING).execute(`store-credit-refund:${orderId}`, async () => {
    const { result } = await refundToStoreCreditWorkflow(container).run({ input: { order_id: orderId, account_id: account.id, amount } })
    return { account, balance: await storeCredit(container).balanceOf(account.id), credit_lines: result }
  }, { timeout: 10 })
}

/** Balances, with the last entries, for staff and for the customer's own account screen. */
export async function describeAccounts(container: MedusaContainer, accounts: Account[], entryLimit = 20) {
  const service = storeCredit(container)
  const balances = await service.balances(accounts.map((a) => a.id))
  const entries = accounts.length
    ? ((await service.listCreditEntries({ account_id: accounts.map((a) => a.id) }, { order: { created_at: "DESC" }, take: entryLimit * accounts.length })) as unknown as Entry[])
    : []
  return accounts.map(({ code_hash: _hash, ...account }) => ({
    ...account,
    balance: balances.get(account.id) ?? 0,
    entries: entries
      .filter((e) => e.account_id === account.id)
      .slice(0, entryLimit)
      .map((e) => ({ id: e.id, amount: Number(e.amount), kind: e.kind, reference: e.reference, note: e.note, created_at: e.created_at })),
  }))
}
