/** The merchant's own drivers: no external credentials, on when DELIVERY_OWN_DRIVER_ENABLED=true. */
export function ownDriverEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.DELIVERY_OWN_DRIVER_ENABLED?.trim() === "true"
}

export type ProviderAvailability = { provider: "manual" | "own-driver"; enabled: boolean; missing: string[] }

/** What the delivery setup screen shows: never a value, only which setting names are missing. */
export function providerAvailability(env: NodeJS.ProcessEnv = process.env): ProviderAvailability[] {
  const own = ownDriverEnabled(env)
  return [
    { provider: "manual", enabled: true, missing: [] },
    { provider: "own-driver", enabled: own, missing: own ? [] : ["DELIVERY_OWN_DRIVER_ENABLED"] },
  ]
}

/**
 * The Fulfillment Module's providers. Medusa's manual provider always
 * (provider id manual_manual: parcel and white-glove keep working as before);
 * own drivers only when DELIVERY_OWN_DRIVER_ENABLED=true. Paths resolve
 * under src/ as for the other local providers in medusa-config.ts.
 */
export function deliveryFulfillmentProviders(env: NodeJS.ProcessEnv = process.env) {
  return [
    { resolve: "@medusajs/medusa/fulfillment-manual", id: "manual" },
    ...(ownDriverEnabled(env) ? [{ resolve: "./src/modules/own-driver-fulfillment", id: "own-driver" }] : []),
  ]
}
