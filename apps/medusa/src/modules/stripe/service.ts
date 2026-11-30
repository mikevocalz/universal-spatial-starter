// Medusa's stock Stripe provider, with one change: a signed-in shopper pays
// as the Stripe customer Better Auth already made for them, instead of a
// second one (docs/adr/0015-commerce-and-stripe-boundary.md, "Duplicate
// Stripe customers").
//
// The stock createAccountHolder (@medusajs/payment-stripe
// dist/core/stripe-base.js) creates a Stripe customer for every Medusa
// customer's first payment session. The session exchange
// (src/identity/session.ts) copies the verified token's `stripe_customer_id`
// into the customer's metadata, and this provider returns that customer as
// the account holder. With none, or when Stripe says it is gone, it falls
// back to the stock behaviour.
import type {
  CreateAccountHolderInput,
  CreateAccountHolderOutput,
  DeleteAccountHolderInput,
  DeleteAccountHolderOutput,
} from "@medusajs/framework/types"
import StripeProviderService from "@medusajs/payment-stripe/dist/services/stripe-provider"

import { readStripeCustomerId, STRIPE_CUSTOMER_KEY } from "../../identity/session"

/**
 * Marks an account holder whose Stripe customer Better Auth owns. Stored in
 * the account holder's data, so deleteAccountHolder can tell it from one
 * this provider created.
 */
export const SHARED_CUSTOMER_FLAG = "atelier_shared_customer"

export class AtelierStripeProviderService extends StripeProviderService {
  static identifier = StripeProviderService.identifier

  async createAccountHolder(input: CreateAccountHolderInput): Promise<CreateAccountHolderOutput> {
    const { account_holder, customer } = input.context
    // Stock order: an existing account holder answers for itself.
    if (account_holder?.data?.id) return super.createAccountHolder(input)
    const metadata = (customer as { metadata?: Record<string, unknown> | null } | undefined)?.metadata
    const shared = readStripeCustomerId(metadata?.[STRIPE_CUSTOMER_KEY])
    if (!shared) return super.createAccountHolder(input)

    let found: Awaited<ReturnType<typeof this.stripe_.customers.retrieve>>
    try {
      found = await this.stripe_.customers.retrieve(shared)
    } catch (e) {
      if ((e as { code?: unknown } | null)?.code === "resource_missing") return super.createAccountHolder(input)
      throw this.buildError("An error occurred in createAccountHolder when reading the Better Auth Stripe customer", e as Error)
    }
    if ("deleted" in found && found.deleted) return super.createAccountHolder(input)
    return { id: found.id, data: { ...found, [SHARED_CUSTOMER_FLAG]: true } as unknown as Record<string, unknown> }
  }

  /**
   * Never deletes a Stripe customer Better Auth owns: Medusa calls this when a
   * customer's account holders go, and when a payment workflow compensates
   * (@medusajs/core-flows create-payment-account-holder.js). Better Auth's
   * own customer outlives both.
   */
  async deleteAccountHolder(input: DeleteAccountHolderInput): Promise<DeleteAccountHolderOutput> {
    if (input.context.account_holder?.data?.[SHARED_CUSTOMER_FLAG] === true) return {}
    return super.deleteAccountHolder(input)
  }
}
