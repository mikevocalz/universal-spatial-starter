import { Module } from "@medusajs/framework/utils"

import RestaurantModuleService from "./service"

// Restaurant ordering and the kitchen display (#130): menu modifiers on
// Medusa products, kitchen locations on Medusa stock locations, and one
// kitchen ticket per Medusa order.
export const RESTAURANT_MODULE = "restaurant"

export default Module(RESTAURANT_MODULE, {
  service: RestaurantModuleService,
})
