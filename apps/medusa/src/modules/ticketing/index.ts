import { Module } from "@medusajs/framework/utils"

import TicketingModuleService from "./service"

// Venues, seating, events, sessions, ticket types, holds, credentials,
// payments and deliveries. Built on Medusa's ticket booking recipe
// (https://docs.medusajs.com/resources/recipes/ticket-booking), step 2d.
export const TICKETING_MODULE = "ticketing"

export default Module(TICKETING_MODULE, { service: TicketingModuleService })
