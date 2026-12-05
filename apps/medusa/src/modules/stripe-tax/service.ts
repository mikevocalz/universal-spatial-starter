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
 * Medusa tax provider backed by Stripe Tax (ADR 0008, ADR 0015).
 * Medusa has no built-in Stripe Tax provider, so this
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
    // The expanded Stripe list can be partial. Continue with the resource API,
    // keeping the initial page and the original shipping tax calculation.
    const first = calculation.line_items
    if (!first?.has_more) return taxLinesFromCalculation(calculation, itemLines, shippingLines, this.getIdentifier())
    if (!calculation.id) throw new Error("Stripe Tax returned an invalid or repeated line page.")

    const lines: Stripe.Tax.CalculationLineItem[] = []
    const seen = new Set<string>()
    const expected = new Set(itemLines.map((line) => line.line_item.id))
    let page = first
    while (true) {
      for (const line of page.data) {
        if (!line.id || seen.has(line.id) || typeof line.reference !== "string" || !expected.delete(line.reference)) {
          throw new Error("Stripe Tax returned an invalid or repeated line page.")
        }
        seen.add(line.id)
        lines.push(line)
      }
      if (!page.has_more) break
      // Progress is limited to one unseen cart line per item. An inconsistent
      // empty/trailing page must never loop or produce a partial tax quote.
      const cursor = page.data.at(-1)?.id
      if (!cursor || expected.size === 0) {
        throw new Error("Stripe Tax returned an invalid or repeated line page.")
      }
      page = await this.stripe.tax.calculations.listLineItems(calculation.id, { starting_after: cursor, limit: 100 })
    }
    return taxLinesFromCalculation(
      { ...calculation, line_items: { ...first, has_more: false, data: lines } },
      itemLines, shippingLines, this.getIdentifier(),
    )
  }
}
