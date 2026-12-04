import { defineLink } from "@medusajs/framework/utils"
import OrderModule from "@medusajs/medusa/order"

import TicketingModule from "../modules/ticketing"

// A paid sale and the Medusa order it produced. Recipe step 3c
// (TicketPurchase <> Order); here the purchase is the hold, and its tickets
// hang off it.
export default defineLink(TicketingModule.linkable.ticketingHold, OrderModule.linkable.order)
