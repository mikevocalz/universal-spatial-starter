// Types from the shared contract (packages/commerce/ticketing/contract.ts),
// imported by path: the import is type-only and erased at build time, so
// Medusa takes no runtime dependency on the package.
import type { TicketingHold } from "../../../../packages/commerce/ticketing/contract.js" with { "resolution-mode": "import" }
import type { Hold } from "../modules/ticketing/capacity"

export type {
  TicketingAdminAvailabilityResponse,
  TicketingAttendeeListResponse,
  TicketingEventListResponse,
  TicketingEventResponse,
  TicketingPromoterListResponse,
  TicketingPromoterResponse,
  TicketingSaleListResponse,
  TicketingSeatMapResponse,
  TicketingSessionResponse,
  TicketingTicketTypeResponse,
  TicketingVenueListResponse,
  TicketingVenueResponse,
  TicketingAdmissionResponse,
  TicketingCheckoutResponse,
  TicketingHoldResponse,
  TicketingRefundResponse,
  TicketingReportResponse,
  TicketingStoreAvailabilityResponse,
} from "../../../../packages/commerce/ticketing/contract.js" with { "resolution-mode": "import" }

/** A hold as the API returns it: snake_case, amounts in minor units. */
export function holdJson(hold: Hold): TicketingHold {
  return {
    id: hold.id,
    session_id: hold.sessionId,
    channel: hold.channel,
    status: hold.status,
    expires_at: hold.expiresAt.toISOString(),
    cart_id: hold.cartId,
    order_id: hold.orderId,
    promoter_id: hold.promoterId,
    staff_user_id: hold.staffUserId,
    created_at: hold.createdAt.toISOString(),
    currency_code: hold.currencyCode,
    amount_minor: hold.amountMinor,
    add_ons: hold.addOns.map((a) => ({ variant_id: a.variantId, quantity: a.quantity, unit_amount_minor: a.unitAmountMinor })),
    tickets: hold.tickets.map((t) => ({
      id: t.id,
      ticket_type_id: t.ticketTypeId,
      seat_id: t.seatId,
      people: t.people,
      unit_amount_minor: t.unitAmountMinor,
      status: t.status,
    })),
  }
}
