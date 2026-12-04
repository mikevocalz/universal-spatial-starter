import { MedusaService } from "@medusajs/framework/utils"

import { EventAddOn } from "./models/add-on"
import { TicketCredential } from "./models/credential"
import { TicketDelivery } from "./models/delivery"
import { EventSession } from "./models/event-session"
import { TicketHold } from "./models/hold"
import { TicketPayment } from "./models/payment"
import { TicketPromoter } from "./models/promoter"
import { TicketRefund } from "./models/refund"
import { TicketReservation } from "./models/reservation"
import { Seat } from "./models/seat"
import { SeatingSection } from "./models/seating-section"
import { TicketEvent } from "./models/ticket-event"
import { TicketType } from "./models/ticket-type"
import { Venue } from "./models/venue"

// CRUD for the catalogue side (venues, seating maps, events, sessions, ticket
// types, add-ons) comes from MedusaService, as the recipe's
// TicketBookingModuleService does (step 2c). Holds, sales, refunds and
// admissions change capacity, so they go through capacity.ts and
// credentials.ts in one SQL transaction each, never through these methods.
// The keys match the model names (ticketing_venue -> TicketingVenue, ...):
// Query and module links call list<Key>s by the model name.
class TicketingModuleService extends MedusaService({
  TicketingVenue: Venue,
  TicketingSection: SeatingSection,
  TicketingSeat: Seat,
  TicketingEvent: TicketEvent,
  TicketingSession: EventSession,
  TicketingTicketType: TicketType,
  TicketingAddOn: EventAddOn,
  TicketingHold: TicketHold,
  TicketingReservation: TicketReservation,
  TicketingCredential: TicketCredential,
  TicketingPayment: TicketPayment,
  TicketingRefund: TicketRefund,
  TicketingDelivery: TicketDelivery,
  TicketingPromoter: TicketPromoter,
}) {}

export default TicketingModuleService
