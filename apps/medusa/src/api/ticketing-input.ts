// Request body parsing for the ticketing routes. Each reader throws a 400
// that names the field, so a register or storefront can show it as is.
import { MedusaError } from "@medusajs/framework/utils"

import type { TicketRequest } from "../modules/ticketing/capacity"

const invalid = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message)

export function body(req: { body?: unknown }): Record<string, unknown> {
  const value = req.body
  return typeof value === "object" && value !== null && !Array.isArray(value) ? { ...value } : {}
}

export function requiredId(source: Record<string, unknown>, field: string): string {
  const value = source[field]
  if (typeof value !== "string" || !/^[A-Za-z0-9_:-]{1,128}$/.test(value)) throw invalid(`${field} is required.`)
  return value
}

export function optionalString(source: Record<string, unknown>, field: string, max = 320): string | null {
  const value = source[field]
  if (value === undefined || value === null || value === "") return null
  if (typeof value !== "string" || value.length > max) throw invalid(`${field} must be text of at most ${max} characters.`)
  return value
}

export function requiredString(source: Record<string, unknown>, field: string, max = 512): string {
  const value = optionalString(source, field, max)
  if (!value) throw invalid(`${field} is required.`)
  return value
}

function quantity(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 1) throw invalid(`${field} must be a whole number of at least 1.`)
  return value
}

export function ticketRequests(source: Record<string, unknown>): TicketRequest[] {
  const tickets = source.tickets
  if (!Array.isArray(tickets) || !tickets.length) throw invalid("tickets must list at least one ticket type.")
  return tickets.map((entry, i) => {
    const item: Record<string, unknown> = typeof entry === "object" && entry !== null ? { ...entry } : {}
    const seats = item.seat_ids
    if (seats !== undefined && (!Array.isArray(seats) || seats.some((s) => typeof s !== "string"))) throw invalid(`tickets[${i}].seat_ids must be a list of seat ids.`)
    return {
      ticketTypeId: requiredId(item, "ticket_type_id"),
      quantity: quantity(item.quantity, `tickets[${i}].quantity`),
      seatIds: Array.isArray(seats) ? seats.filter((s): s is string => typeof s === "string") : undefined,
    }
  })
}

export function addOnRequests(source: Record<string, unknown>): { variantId: string; quantity: number }[] {
  const lines = source.add_ons
  if (lines === undefined || lines === null) return []
  if (!Array.isArray(lines)) throw invalid("add_ons must be a list.")
  return lines.map((entry, i) => {
    const item: Record<string, unknown> = typeof entry === "object" && entry !== null ? { ...entry } : {}
    return { variantId: requiredId(item, "variant_id"), quantity: quantity(item.quantity, `add_ons[${i}].quantity`) }
  })
}

export function idList(source: Record<string, unknown>, field: string): string[] {
  const value = source[field]
  if (!Array.isArray(value) || !value.length || value.length > 50 || value.some((v) => typeof v !== "string")) {
    throw invalid(`${field} must list between 1 and 50 ids.`)
  }
  return value.filter((v): v is string => typeof v === "string")
}
