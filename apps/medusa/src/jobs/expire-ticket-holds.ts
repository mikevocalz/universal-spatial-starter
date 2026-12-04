import type { MedusaContainer } from "@medusajs/framework/types"

import { completeConfirmedHolds } from "../box-office"
import { expireLapsedHolds } from "../modules/ticketing/capacity"
import { ticketingDb } from "../ticketing"

// Marks lapsed ticket holds expired and releases their tickets. Capacity
// already ignores a hold once it lapses (capacity.ts), so a late run never
// blocks a sale; this keeps the tables and the seat index current. It also
// finishes any paid box-office sale whose order was not created because a
// worker stopped mid-sale. Scheduled job shape:
// https://docs.medusajs.com/learn/fundamentals/scheduled-jobs
export async function sweepTicketHolds(container: MedusaContainer, now = new Date()): Promise<{ expired: number; completed: number }> {
  const expired = await expireLapsedHolds(ticketingDb(container), now)
  const completed = await completeConfirmedHolds(container)
  return { expired, completed }
}

export default async function job(container: MedusaContainer) {
  await sweepTicketHolds(container)
}

export const config = {
  name: "expire-ticket-holds",
  schedule: "* * * * *",
}
