import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { businessScopeReport, createSquareBusinessApi } from "../../../modules/square-sync/business-api"
import { PosError, staffAt } from "../../../modules/square-sync/pos"
import { squareSyncDb, squareTokenBroker } from "../../../square-sync"
import { actorId, handle, ids, parse } from "../square-pos/http"

const base = z.object({ location_id: ids.location })
const dates = { start: z.string().datetime({ offset: true }), end: z.string().datetime({ offset: true }) }
const cursor = z.string().min(1).max(4096).optional()
const query = z.discriminatedUnion("resource", [
  base.extend({ resource: z.literal("capabilities") }).strict(),
  base.extend({ resource: z.literal("booking-settings") }).strict(),
  base.extend({ resource: z.literal("bookable-staff"), cursor }).strict(),
  base.extend({ resource: z.literal("appointments"), ...dates, cursor }).strict(),
  base.extend({ resource: z.literal("bookable-services"), cursor }).strict(),
  base.extend({ resource: z.literal("team-members"), cursor }).strict(),
  base.extend({ resource: z.literal("published-shifts"), ...dates, cursor }).strict(),
  base.extend({ resource: z.literal("subscriptions"), cursor }).strict(),
  base.extend({ resource: z.literal("invoices"), cursor }).strict(),
  base.extend({ resource: z.literal("loyalty-program") }).strict(),
  base.extend({ resource: z.literal("vendors"), cursor }).strict(),
])
const search = base.extend({ ...dates, service_variation_id: ids.location, team_member_ids: z.array(ids.location).max(20).optional() }).strict()

async function context(req: MedusaRequest, locationId: string) {
  const staff = await staffAt(squareSyncDb(req.scope), actorId(req), locationId, "manage_staff")
  const broker = squareTokenBroker(req.scope)
  if (!broker) throw new PosError("square_unavailable", "Square credentials are not available.")
  const api = createSquareBusinessApi({ getAccessToken: (merchant, scopes) => broker.token(merchant, scopes) })
  return { staff, broker, api }
}

/** Manager-only live reads from the selected mapped Sandbox location. */
export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "private, no-store")
  return handle(res, async () => {
    const input = parse(query, req.query)
    const { staff, broker, api } = await context(req, input.location_id)
    if (input.resource === "capabilities") {
      return { environment: "sandbox", capabilities: businessScopeReport(await broker.grantedScopes(staff.merchantId)) }
    }
    if (input.resource === "booking-settings") return api.bookingSettings(staff.merchantId)
    if (input.resource === "bookable-staff") return api.bookableStaff(staff.merchantId, staff.squareLocationId, input.cursor)
    if (input.resource === "bookable-services") return api.bookableServices(staff.merchantId, staff.squareLocationId, input.cursor)
    if (input.resource === "team-members") return api.teamMembers(staff.merchantId, staff.squareLocationId, input.cursor)
    if (input.resource === "published-shifts") return api.publishedShifts(staff.merchantId, staff.squareLocationId, input.start, input.end, input.cursor)
    if (input.resource === "subscriptions") return api.subscriptions(staff.merchantId, staff.squareLocationId, input.cursor)
    if (input.resource === "invoices") return api.invoices(staff.merchantId, staff.squareLocationId, input.cursor)
    if (input.resource === "loyalty-program") return api.loyaltyProgram(staff.merchantId, staff.squareLocationId)
    if (input.resource === "vendors") return api.vendors(staff.merchantId, input.cursor)
    return api.appointments(staff.merchantId, staff.squareLocationId, input.start, input.end, input.cursor)
  })
}

/** Searches Square availability; does not reserve, create, move or cancel a booking. */
export const POST = async (req: MedusaRequest, res: MedusaResponse) => {
  res.setHeader("Cache-Control", "private, no-store")
  return handle(res, async () => {
    const input = parse(search, req.body)
    const { staff, api } = await context(req, input.location_id)
    return api.availability(staff.merchantId, {
      locationId: staff.squareLocationId, start: input.start, end: input.end,
      serviceVariationId: input.service_variation_id, teamMemberIds: input.team_member_ids,
    })
  })
}
