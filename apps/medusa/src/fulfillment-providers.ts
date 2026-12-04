import { deliveryQuoteSecret, ownDriverEnabled, uberDirectConfig } from "./modules/delivery-providers/config"

/**
 * The Fulfillment Module's providers. Medusa's manual provider always
 * (provider id manual_manual: parcel and white-glove keep working as before);
 * Uber Direct only with a complete test-mode configuration; own drivers only
 * when DELIVERY_OWN_DRIVER_ENABLED=true. Paths resolve under src/ as for the
 * other local providers in medusa-config.ts.
 */
export function deliveryFulfillmentProviders(env: NodeJS.ProcessEnv = process.env) {
  const uber = uberDirectConfig(env)
  return [
    { resolve: "@medusajs/medusa/fulfillment-manual", id: "manual" },
    ...(uber ? [{ resolve: "./src/modules/uber-direct-fulfillment", id: "uber-direct", options: { uber, quoteSecret: deliveryQuoteSecret(env) } }] : []),
    ...(ownDriverEnabled(env) ? [{ resolve: "./src/modules/own-driver-fulfillment", id: "own-driver" }] : []),
  ]
}
