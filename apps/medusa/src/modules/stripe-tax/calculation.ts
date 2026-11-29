import type Stripe from "stripe"
import type {
  ItemTaxCalculationLine,
  ItemTaxLineDTO,
  ShippingTaxCalculationLine,
  ShippingTaxLineDTO,
  TaxCalculationContext,
} from "@medusajs/framework/types"
import { MathBN } from "@medusajs/framework/utils"

// The mapping between Medusa's tax provider contract (@medusajs/types
// dist/tax/provider.d.ts, ITaxProvider.getTaxLines) and Stripe's Tax
// Calculations API (https://docs.stripe.com/api/tax/calculations/create).
// Kept free of I/O so the unit specs can check it without a Stripe account.

type Breakdown = { tax_rate_details?: { percentage_decimal: string } | null }

/** Medusa amounts are in the currency's main unit; Stripe wants the smallest unit. ATELIER sells in USD only (DECISIONS 6). */
export function toMinorUnits(amount: unknown, quantity: unknown = 1): number {
  return Math.round(MathBN.convert(amount as number).multipliedBy(MathBN.convert(quantity as number)).multipliedBy(100).toNumber())
}

export function calculationParams(
  itemLines: ItemTaxCalculationLine[],
  shippingLines: ShippingTaxCalculationLine[],
  context: TaxCalculationContext,
): Stripe.Tax.CalculationCreateParams {
  const currency = (itemLines[0]?.line_item.currency_code ?? shippingLines[0]?.shipping_line.currency_code ?? "usd").toLowerCase()
  const shipping = shippingLines.reduce((sum, l) => sum + toMinorUnits(l.shipping_line.unit_price ?? 0), 0)
  const { address } = context
  return {
    currency,
    line_items: itemLines.map((l) => ({
      amount: toMinorUnits(l.line_item.unit_price ?? 0, l.line_item.quantity ?? 1),
      quantity: Number(MathBN.convert((l.line_item.quantity ?? 1) as number).toNumber()),
      reference: l.line_item.id,
      tax_behavior: "exclusive",
    })),
    ...(shippingLines.length ? { shipping_cost: { amount: shipping, tax_behavior: "exclusive" as const } } : {}),
    customer_details: {
      address_source: "shipping",
      address: {
        country: address.country_code.toUpperCase(),
        state: address.province_code?.replace(/^us-/i, "").toUpperCase() || undefined,
        postal_code: address.postal_code || undefined,
        city: address.city || undefined,
        line1: address.address_1 || undefined,
        line2: address.address_2 || undefined,
      },
    },
    expand: ["line_items"],
  }
}

/** The combined rate of every jurisdiction Stripe applied, in percent (8.875 for New York City). */
export function combinedRate(breakdown: Breakdown[] | null | undefined): number {
  return (breakdown ?? []).reduce((sum, b) => sum + Number(b.tax_rate_details?.percentage_decimal ?? 0), 0)
}

export function taxLinesFromCalculation(
  calculation: Pick<Stripe.Tax.Calculation, "id" | "line_items" | "shipping_cost">,
  itemLines: ItemTaxCalculationLine[],
  shippingLines: ShippingTaxCalculationLine[],
  providerId: string,
): (ItemTaxLineDTO | ShippingTaxLineDTO)[] {
  const byReference = new Map((calculation.line_items?.data ?? []).map((li) => [li.reference, li]))
  const lines: (ItemTaxLineDTO | ShippingTaxLineDTO)[] = []
  for (const l of itemLines) {
    const stripeLine = byReference.get(l.line_item.id)
    if (!stripeLine) throw new Error(`Stripe Tax returned no line for ${l.line_item.id} (calculation ${calculation.id}).`)
    lines.push({
      line_item_id: l.line_item.id,
      rate: combinedRate(stripeLine.tax_breakdown),
      code: "STRIPE_TAX",
      name: "Sales tax",
      provider_id: providerId,
      data: { stripe_calculation_id: calculation.id },
    })
  }
  const shippingRate = combinedRate(calculation.shipping_cost?.tax_breakdown)
  for (const l of shippingLines) {
    lines.push({
      shipping_line_id: l.shipping_line.id,
      rate: shippingRate,
      code: "STRIPE_TAX",
      name: "Sales tax",
      provider_id: providerId,
      data: { stripe_calculation_id: calculation.id },
    })
  }
  return lines
}
