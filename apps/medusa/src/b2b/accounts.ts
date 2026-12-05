import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"

import { B2B_MODULE } from "../modules/b2b"
import type B2BModuleService from "../modules/b2b/service"
import type { Account, Buyer, BuyerRole, PaymentTerms } from "../modules/b2b/service"

// Business accounts on Medusa customer groups (Medusa B2B recipe:
// https://docs.medusajs.com/resources/recipes/b2b). One invariant carries the
// pricing: a customer is in an account's group, and in the store-wide
// approval group (MEDUSA_WHOLESALE_APPROVAL_GROUP_ID, GET /store/identity/business),
// only while they are a buyer of that account and the account is approved.
// Every change below runs under the account's lock, and
// src/api/b2b-guards.ts refuses the Medusa Admin routes that would move a
// customer in or out of those groups by hand.

export const PAYMENT_TERMS: readonly PaymentTerms[] = ["prepaid", "net_15", "net_30", "net_60"]
export const BUYER_ROLES: readonly BuyerRole[] = ["buyer", "approver", "admin"]
/** Roles that may commit the account to a quote's terms. */
export const ACCEPTING_ROLES: readonly BuyerRole[] = ["approver", "admin"]

export const b2b = (container: MedusaContainer) => container.resolve<B2BModuleService>(B2B_MODULE)

export function approvalGroupId(): string | undefined {
  return process.env.MEDUSA_WHOLESALE_APPROVAL_GROUP_ID?.trim() || undefined
}

function withAccountLock<T>(container: MedusaContainer, accountId: string, job: () => Promise<T>): Promise<T> {
  return container.resolve(Modules.LOCKING).execute(`b2b-account:${accountId}`, job, { timeout: 5 })
}

export async function retrieveAccount(container: MedusaContainer, id: string): Promise<Account> {
  const [account] = (await b2b(container).listBusinessAccounts({ id })) as unknown as Account[]
  if (!account) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Business account not found.")
  return account
}

export async function listBuyers(container: MedusaContainer, accountId: string): Promise<Buyer[]> {
  return (await b2b(container).listBusinessBuyers({ account_id: accountId })) as unknown as Buyer[]
}

/** The account and role a customer buys for, or null. */
export async function buyerOf(container: MedusaContainer, customerId: string): Promise<{ buyer: Buyer; account: Account } | null> {
  const [buyer] = (await b2b(container).listBusinessBuyers({ customer_id: customerId })) as unknown as Buyer[]
  if (!buyer) return null
  return { buyer, account: await retrieveAccount(container, buyer.account_id) }
}

/** The groups that carry business pricing: every account's group and the approval group. */
export async function businessGroupIds(container: MedusaContainer): Promise<Set<string>> {
  const accounts = (await b2b(container).listBusinessAccounts({}, { select: ["customer_group_id"] })) as unknown as Account[]
  const ids = new Set(accounts.map((a) => a.customer_group_id))
  const approval = approvalGroupId()
  if (approval) ids.add(approval)
  return ids
}

/** The business groups a customer is entitled to right now: none unless their account is approved. */
export async function entitledBusinessGroups(container: MedusaContainer, customerId: string): Promise<Set<string>> {
  const membership = await buyerOf(container, customerId)
  if (!membership || membership.account.status !== "approved") return new Set()
  const ids = new Set([membership.account.customer_group_id])
  const approval = approvalGroupId()
  if (approval) ids.add(approval)
  return ids
}

async function setMembership(container: MedusaContainer, account: Account, customerIds: string[], member: boolean): Promise<void> {
  if (!customerIds.length) return
  const customers = container.resolve(Modules.CUSTOMER)
  const groups = [account.customer_group_id, approvalGroupId()].filter((id): id is string => Boolean(id))
  for (const groupId of groups) {
    const current = await customers.listCustomers({ id: customerIds, groups: { id: [groupId] } }, { select: ["id"] })
    const inGroup = new Set(current.map((c) => c.id))
    const pairs = customerIds
      .filter((id) => (member ? !inGroup.has(id) : inGroup.has(id)))
      .map((customer_id) => ({ customer_id, customer_group_id: groupId }))
    if (!pairs.length) continue
    if (member) await customers.addCustomerToGroup(pairs)
    else await customers.removeCustomerFromGroup(pairs)
  }
}

export async function createAccount(
  container: MedusaContainer,
  input: { name: string; payment_terms?: PaymentTerms; po_required?: boolean },
): Promise<Account> {
  const customers = container.resolve(Modules.CUSTOMER)
  const group = await customers.createCustomerGroups({ name: `${input.name} (business account)` })
  try {
    return (await b2b(container).createBusinessAccounts({
      name: input.name,
      customer_group_id: group.id,
      payment_terms: input.payment_terms ?? "prepaid",
      po_required: input.po_required ?? false,
    })) as unknown as Account
  } catch (error) {
    await customers.deleteCustomerGroups(group.id).catch(() => undefined)
    throw error
  }
}

export async function updateTerms(
  container: MedusaContainer,
  accountId: string,
  input: { payment_terms?: PaymentTerms; po_required?: boolean },
): Promise<Account> {
  return withAccountLock(container, accountId, async () => {
    await retrieveAccount(container, accountId)
    return (await b2b(container).updateBusinessAccounts({ id: accountId, ...input })) as unknown as Account
  })
}

export async function addBuyer(container: MedusaContainer, accountId: string, customerId: string, role: BuyerRole): Promise<Buyer> {
  return withAccountLock(container, accountId, async () => {
    const account = await retrieveAccount(container, accountId)
    const [customer] = await container.resolve(Modules.CUSTOMER).listCustomers({ id: [customerId], has_account: true }, { select: ["id"] })
    if (!customer) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Only a customer with a store account can buy for a business.")
    const existing = await buyerOf(container, customerId)
    if (existing && existing.account.id !== accountId) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This customer already buys for another business account.")
    }
    const buyer = existing
      ? ((await b2b(container).updateBusinessBuyers({ id: existing.buyer.id, role })) as unknown as Buyer)
      : ((await b2b(container).createBusinessBuyers({ account_id: accountId, customer_id: customerId, role })) as unknown as Buyer)
    if (account.status === "approved") await setMembership(container, account, [customerId], true)
    return buyer
  })
}

export async function removeBuyer(container: MedusaContainer, accountId: string, customerId: string): Promise<void> {
  await withAccountLock(container, accountId, async () => {
    const account = await retrieveAccount(container, accountId)
    const [buyer] = (await b2b(container).listBusinessBuyers({ account_id: accountId, customer_id: customerId })) as unknown as Buyer[]
    if (!buyer) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This customer does not buy for this account.")
    await setMembership(container, account, [customerId], false)
    await b2b(container).deleteBusinessBuyers(buyer.id)
  })
}

/** Approves an account, giving every buyer its group (and so its price lists), or suspends it, taking them away. */
export async function setAccountStatus(
  container: MedusaContainer,
  accountId: string,
  status: "approved" | "suspended",
  actorId: string,
): Promise<Account> {
  return withAccountLock(container, accountId, async () => {
    const account = await retrieveAccount(container, accountId)
    const buyers = await listBuyers(container, accountId)
    // Membership first: a failure leaves the account in its previous status,
    // and a retry completes it, because setMembership only adds what is missing.
    await setMembership(container, account, buyers.map((b) => b.customer_id), status === "approved")
    return (await b2b(container).updateBusinessAccounts({
      id: accountId,
      status,
      ...(status === "approved" ? { approved_by: actorId, approved_at: new Date() } : {}),
    })) as unknown as Account
  })
}
