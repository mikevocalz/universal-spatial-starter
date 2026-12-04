import { defineLink } from "@medusajs/framework/utils"
import ProductModule from "@medusajs/medusa/product"

import TicketingModule from "../modules/ticketing"

// A ticket type is a product variant, so its price lives in the Pricing
// Module. Recipe step 3b (TicketProductVariant <> ProductVariant).
export default defineLink({ linkable: TicketingModule.linkable.ticketingTicketType, deleteCascade: true }, ProductModule.linkable.productVariant)
