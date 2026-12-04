import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import { assertStaffLocation, notFound, restaurant } from "../../../../../../restaurant"
import type { Ticket } from "../../../../../../modules/restaurant/service"
import { staffTicketView } from "../../../../../../modules/restaurant/views"
import { transitionKitchenTicketWorkflow, type KitchenAction } from "../../../../../../workflows/restaurant/transition-kitchen-ticket"

type Body = { action?: unknown; expected_version?: unknown; request_id?: unknown; reason?: unknown; item_ids?: unknown }

// POST /admin/kitchen/tickets/:id/transitions { action, expected_version, request_id, reason?, item_ids? }
// 409 when expected_version is stale, with the ticket as it is now so the
// screen can redraw (Medusa's error handler would replace the message of a
// CONFLICT error with a generic one). A repeated request_id returns the
// ticket as it is (replayed: true) without acting twice.
export async function POST(req: AuthenticatedMedusaRequest<Body>, res: MedusaResponse) {
  const body = req.body ?? {}
  const service = restaurant(req.scope)
  const [ticket] = (await service.listKitchenTickets({ id: req.params.id! })) as unknown as Ticket[]
  if (!ticket) throw notFound("Ticket not found")
  await assertStaffLocation(req.scope, req.auth_context.actor_id, ticket.location_id)
  if (typeof body.action !== "string") throw new MedusaError(MedusaError.Types.INVALID_DATA, "action is required.")
  if (body.request_id !== undefined && typeof body.request_id !== "string") throw new MedusaError(MedusaError.Types.INVALID_DATA, "request_id must be text.")
  if (body.reason !== undefined && typeof body.reason !== "string") throw new MedusaError(MedusaError.Types.INVALID_DATA, "reason must be text.")
  if (body.item_ids !== undefined && (!Array.isArray(body.item_ids) || !body.item_ids.every((i) => typeof i === "string"))) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "item_ids must be a list of ids.")
  }
  const run = transitionKitchenTicketWorkflow(req.scope).run({
    input: {
      ticket_id: ticket.id,
      action: body.action as KitchenAction,
      expected_version: Number(body.expected_version),
      request_id: body.request_id as string | undefined,
      reason: body.reason as string | undefined,
      item_ids: body.item_ids as string[] | undefined,
      actor_id: req.auth_context.actor_id,
    },
  })
  const outcome = await run.then(
    (value) => ({ ok: true as const, result: value.result }),
    (error: unknown) => {
      // A workflow may rethrow its step's error as a copy, so match on the type, not the class.
      const failure = error as { type?: string; message?: string }
      if (failure?.type === MedusaError.Types.CONFLICT) return { ok: false as const, message: failure.message ?? "Conflict" }
      throw error
    },
  )
  if (!outcome.ok) {
    const [current] = (await service.listKitchenTickets({ id: ticket.id })) as unknown as Ticket[]
    res.status(409).json({ type: "conflict", message: outcome.message, ticket: staffTicketView(current!, await service.ticketItems([ticket.id])) })
    return
  }
  const { result } = outcome
  res.json({ ticket: staffTicketView(result.ticket, await service.ticketItems([result.ticket.id])), replayed: result.replayed })
}
