import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"

import TicketingModule from "../modules/ticketing"

// An event is a Medusa product, so its title, images and collection live in
// the Product Module. Recipe step 3a (TicketProduct <> Product).
export default defineLink({ linkable: TicketingModule.linkable.ticketingEvent, deleteCascade: true }, ProductModule.linkable.product)
