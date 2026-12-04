// Wiring for Events & Ticketing (routes/ticketing/page.tsx). The ticketing
// routes are called through the shared client in packages/commerce, with the
// dashboard's own session cookie, on the same origin the admin SDK uses
// (lib/sdk.ts). apps/medusa has no @acme/commerce dependency, so the shared
// client is imported by relative path, as components/pos/pos-api.ts does.
import {
  createTicketingClient,
  TicketingRequestError,
  type TicketingClient,
} from "../../../../../../packages/commerce/ticketing/client"
import { adminAuthHeaders, sdk } from "../../lib/sdk"
import { createPosClient, loadPosLocations } from "../pos/pos-api"
import type { WebPayments } from "../pos/web-payments"

export type { TicketingClient }
export { TicketingRequestError }

/** One client per page. Same base as lib/sdk.ts: VITE_BACKEND_URL, else the dashboard's own origin. */
export function createClient(): TicketingClient {
  return createTicketingClient({ baseUrl: import.meta.env.VITE_BACKEND_URL || "/", credentials: "include", headers: adminAuthHeaders })
}

/** A fresh idempotency key: 32 hex characters. */
export const newKey = (): string => crypto.randomUUID().replace(/-/g, "")

/** A load the page shows: not started, in flight, answered, or failed with the client's error. */
export type Remote<T> =
  | { status: "idle" }
  | { status: "loading"; previous: T | null }
  | { status: "ready"; data: T }
  | { status: "failed"; error: TicketingRequestError; previous: T | null }

export const dataOf = <T>(remote: Remote<T>): T | null =>
  remote.status === "ready" ? remote.data : remote.status === "idle" ? null : remote.previous

export const isLoading = <T>(remote: Remote<T>): boolean => remote.status === "loading" || remote.status === "idle"

export function asRequestError(error: unknown): TicketingRequestError {
  if (error instanceof TicketingRequestError) return error
  // The admin SDK's FetchError carries the HTTP status; a TypeError is a request that never left.
  const status = typeof error === "object" && error !== null && "status" in error && typeof error.status === "number" ? error.status : 0
  const message = error instanceof Error ? error.message : "The request failed."
  if (status === 0) return new TicketingRequestError(error instanceof TypeError || navigator.onLine === false ? "network" : "unknown", 0, message)
  if (status === 401) return new TicketingRequestError("unauthorized", status, message)
  if (status === 403) return new TicketingRequestError("forbidden", status, message)
  if (status === 404) return new TicketingRequestError("route_missing", status, message)
  return new TicketingRequestError("unknown", status, message)
}

/**
 * The store's default currency, for typing prices (the ticket type routes
 * take minor units of it). Read from Medusa's own admin stores route.
 */
export async function loadDefaultCurrency(): Promise<string> {
  const { stores } = await sdk.admin.store.list()
  const store = stores[0]
  const currency = store?.supported_currencies?.find((c) => c.is_default)?.currency_code ?? store?.supported_currencies?.[0]?.currency_code
  if (!currency) throw new TicketingRequestError("unknown", 0, "The store has no currency set.")
  return currency.toUpperCase()
}

/** Where the box office's card form comes from: Square's Web Payments settings for a mapped location. */
export type CardSetup =
  | { kind: "ready"; webPayments: WebPayments; squareLocationId: string }
  | { kind: "no_location" }
  | { kind: "not_enabled"; squareLocationId: string }

/**
 * The ticketing contract carries no Web Payments settings, so the box office
 * reads them where the register does: the first Square location this
 * business mapped (GET /admin/square-sync), then the POS capabilities route
 * for that location.
 */
export async function loadCardSetup(): Promise<CardSetup> {
  const locations = await loadPosLocations()
  const first = locations[0]
  if (!first) return { kind: "no_location" }
  const capabilities = await createPosClient().capabilities(first.square_location_id)
  if (!capabilities.web_payments) return { kind: "not_enabled", squareLocationId: first.square_location_id }
  return { kind: "ready", webPayments: capabilities.web_payments, squareLocationId: first.square_location_id }
}

/** Where the register picks up a box-office sale: the register page with the cart and location to resume. */
export function registerHandoffPath(squareLocationId: string, cartId: string): string {
  return "/app/point-of-sale?" + new URLSearchParams({ location: squareLocationId, cart: cartId }).toString()
}
