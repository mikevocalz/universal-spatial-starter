// POST /store/carts/:id/delivery-quote: a courier quote for this bag, from the
// store that would send it to the cart's shipping address. Everything is read
// from Medusa (cart, items, stock location); the request carries nothing.
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"

import { deliveryQuoteSecret } from "../modules/delivery-providers/config"
import { isDeliveryProviderError } from "../modules/delivery-providers/errors"
import { courierFit } from "../modules/delivery-providers/manifest"
import type { DeliveryAddress } from "../modules/delivery-providers/quotes"
import { majorToMinor, minorToMajor, signQuote } from "../modules/delivery-providers/quote-token"
import { dispatches, uberClient, UBER_DIRECT_PROVIDER_ID } from "./runtime"

type Address = {
  first_name?: string | null
  last_name?: string | null
  company?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
  phone?: string | null
}

type Dimensions = { width?: number | null; length?: number | null; height?: number | null }

type CartRow = {
  id: string
  currency_code: string
  completed_at?: string | null
  item_subtotal?: number | null
  shipping_address?: Address | null
  items?: ({ title?: string | null; quantity: number; variant?: (Dimensions & { product?: Dimensions | null }) | null } | null)[] | null
}

type LocationRow = { id: string; name: string; address?: Address | null; fulfillment_providers?: ({ id?: string } | null)[] | null }

const PHONE = /^\+[1-9]\d{6,14}$/

/** Quotes one bag may ask Uber for in QUOTE_WINDOW_MS; the route is public, and each quote is a provider call and a row. */
export const QUOTES_PER_CART = 20
const QUOTE_WINDOW_MS = 15 * 60_000

/** Medusa keeps US states as "us-ny" when they come from the dashboard and "NY" from the seed. */
function state(province: string | null | undefined): string {
  return (province ?? "").replace(/^[a-z]{2}-/i, "").toUpperCase()
}

export function uberAddress(address: Address): DeliveryAddress | undefined {
  if (!address.address_1 || !address.city || !address.postal_code || !address.country_code) return undefined
  return {
    street_address: [address.address_1, address.address_2].filter((line): line is string => Boolean(line?.trim())),
    city: address.city,
    state: state(address.province),
    zip_code: address.postal_code,
    country: address.country_code.toUpperCase(),
  }
}

export function personName(address: Address | null | undefined, fallback: string): string {
  const name = [address?.first_name, address?.last_name].filter(Boolean).join(" ").trim()
  return (name || address?.company || fallback).slice(0, 100)
}

/** The first stock location linked to the Uber Direct provider that has a full address and phone. */
export async function courierPickupLocation(container: MedusaContainer): Promise<LocationRow & { address: Address }> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "stock_location", fields: ["id", "name", "address.*", "fulfillment_providers.id"] })
  const location = (data as LocationRow[]).find(
    (l) => (l.fulfillment_providers ?? []).some((p) => p?.id === UBER_DIRECT_PROVIDER_ID) && l.address && uberAddress(l.address) && PHONE.test(l.address.phone ?? ""),
  )
  if (!location) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Courier delivery is not set up for any store location yet. Choose another delivery method.")
  }
  return location as LocationRow & { address: Address }
}

export type CartQuote = {
  quote_token: string
  provider: "uber-direct"
  amount: number
  currency_code: string
  expires_at: string
  eta_minutes: number | null
}

export async function quoteCartDelivery(container: MedusaContainer, cartId: string, now = new Date()): Promise<CartQuote> {
  const uber = uberClient()
  if (!uber) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Courier delivery is not available right now. Choose another delivery method.")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "currency_code",
      "completed_at",
      "item_subtotal",
      "shipping_address.*",
      "items.title",
      "items.quantity",
      "items.variant.width",
      "items.variant.length",
      "items.variant.height",
      "items.variant.product.width",
      "items.variant.product.length",
      "items.variant.product.height",
    ],
    filters: { id: cartId },
  })
  const cart = data[0] as CartRow | undefined
  if (!cart) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This bag no longer exists.")
  if (cart.completed_at) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This bag has already been ordered.")
  const dropoff = cart.shipping_address ? uberAddress(cart.shipping_address) : undefined
  if (!dropoff) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add a full delivery address before getting a courier quote.")
  const dropoffPhone = cart.shipping_address?.phone ?? ""
  if (!PHONE.test(dropoffPhone)) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Add a phone number, with country code, so the courier can reach you.")
  }
  const fit = courierFit(
    (cart.items ?? []).filter((item): item is NonNullable<typeof item> => Boolean(item)).map((item) => ({
      title: item.title ?? "Item",
      quantity: item.quantity,
      width: item.variant?.width ?? item.variant?.product?.width,
      length: item.variant?.length ?? item.variant?.product?.length,
      height: item.variant?.height ?? item.variant?.product?.height,
    })),
  )
  if (!fit.ok) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, fit.message)

  const [, recent] = await dispatches(container).listAndCountDeliveryQuotes(
    { cart_id: cart.id, created_at: { $gt: new Date(now.getTime() - QUOTE_WINDOW_MS) } },
    { take: 1 },
  )
  if (recent >= QUOTES_PER_CART) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Too many courier quotes for this bag. Wait a few minutes, then try again.")
  }

  const location = await courierPickupLocation(container)
  let quote
  try {
    quote = await uber.client.quote({
      pickup: uberAddress(location.address)!,
      dropoff,
      pickupPhone: location.address.phone!,
      dropoffPhone,
      manifestTotalValueMinor: majorToMinor(Number(cart.item_subtotal ?? 0), cart.currency_code),
      externalStoreId: location.id,
    })
  } catch (error) {
    if (isDeliveryProviderError(error)) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A courier cannot deliver to this address right now. Choose another delivery method.")
    }
    throw error
  }
  // Never compare or charge across currencies (src/modules/delivery-providers/quotes.ts).
  if (quote.currency !== cart.currency_code.toUpperCase()) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Courier delivery is not offered in this bag's currency.")
  }
  if (Date.parse(quote.expiresAt) <= now.getTime()) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "The courier quote expired before it arrived. Try again.")
  }
  const row = (await dispatches(container).createDeliveryQuotes({
    cart_id: cart.id,
    provider: "uber-direct",
    quote_id: quote.id,
    fee_minor: quote.amountMinor,
    currency_code: quote.currency,
    expires_at: new Date(quote.expiresAt),
    eta_minutes: quote.etaMinutes ?? null,
    location_id: location.id,
  })) as unknown as { id: string }
  const token = signQuote(
    {
      id: row.id,
      provider: "uber-direct",
      quoteId: quote.id,
      cartId: cart.id,
      amountMinor: quote.amountMinor,
      currency: quote.currency,
      expiresAt: new Date(quote.expiresAt).toISOString(),
      locationId: location.id,
      ...(quote.etaMinutes !== undefined ? { etaMinutes: quote.etaMinutes } : {}),
    },
    deliveryQuoteSecret(),
  )
  return {
    quote_token: token,
    provider: "uber-direct",
    amount: minorToMajor(quote.amountMinor, quote.currency),
    currency_code: quote.currency.toLowerCase(),
    expires_at: new Date(quote.expiresAt).toISOString(),
    eta_minutes: quote.etaMinutes ?? null,
  }
}
