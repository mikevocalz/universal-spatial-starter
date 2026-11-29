import Stripe from "stripe"
import type {
  ITaxProvider,
  ItemTaxCalculationLine,
  ItemTaxLineDTO,
  ShippingTaxCalculationLine,
  ShippingTaxLineDTO,
  TaxCalculationContext,
} from "@medusajs/framework/types"

import { calculationParams, taxLinesFromCalculation } from "./calculation"

export type StripeTaxOptions = { apiKey: string }

/**
 * Medusa tax provider backed by Stripe Tax (ADR 0008, docs/evidence/P3-0/DECISIONS.md 6).
 * Medusa has no built-in Stripe Tax provider (AUDIT section 7), so this
 * implements ITaxProvider (@medusajs/types dist/tax/provider.d.ts). The Tax
 * Module's loader registers it as tp_<identifier>_<id>
 * (@medusajs/tax dist/loaders/providers.js), so with id "stripe" in
 * medusa-config.ts its id is tp_stripe-tax_stripe.
 *
 * A Stripe error fails the tax step, and with it the cart update. A cart is
 * never priced with a guessed rate (law 3).
 */
export default class StripeTaxProvider implements ITaxProvider {
  static identifier = "stripe-tax"

  protected readonly stripe: Stripe

  constructor(_cradle: Record<string, unknown>, options: StripeTaxOptions) {
    if (!options?.apiKey) throw new Error("The Stripe Tax provider needs apiKey.")
    // Bounded, so a slow Stripe fails the cart update instead of holding it open.
    this.stripe = new Stripe(options.apiKey, { timeout: 10_000, maxNetworkRetries: 2 })
  }

  getIdentifier(): string {
    return StripeTaxProvider.identifier
  }

  async getTaxLines(
    itemLines: ItemTaxCalculationLine[],
    shippingLines: ShippingTaxCalculationLine[],
    context: TaxCalculationContext,
  ): Promise<(ItemTaxLineDTO | ShippingTaxLineDTO)[]> {
    if (!itemLines.length && !shippingLines.length) return []
    const calculation = await this.stripe.tax.calculations.create(calculationParams(itemLines, shippingLines, context))
    return taxLinesFromCalculation(calculation, itemLines, shippingLines, this.getIdentifier())
  }
}
