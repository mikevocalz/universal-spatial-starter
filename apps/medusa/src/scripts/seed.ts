// Store setup for ATELIER (M0, M4): one region (United States, USD), two sales
// channels (web, app) with a publishable key each, a warehouse with parcel,
// white-glove and return shipping options, a showroom with showroom and
// curbside pickup (a Medusa "pickup" fulfillment set), the US tax region on Stripe
// Tax (or Medusa's system provider locally), and the New York City
// white-glove delivery zone. Products are not seeded here; M1 seeds the
// catalog through the Payload sync.
//
// Every step looks up what it would create first, so running the script again
// changes nothing. Built from the workflows the official starter's seed uses
// (github.com/medusajs/medusa-starter-default, src/scripts/seed.ts).
import type { ExecArgs, MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createApiKeysWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToApiKeyWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateRegionsWorkflow,
  updateStoresWorkflow,
  updateTaxRegionsWorkflow,
} from "@medusajs/medusa/core-flows"

import type { Window, Zone } from "../modules/delivery-slot/service"
import { regionPaymentProviders } from "../payment-providers"
import { taxProviderId } from "../tax-providers"
import { CURBSIDE_CODE, PICKUP_CODE } from "../modules/pickup/rules"
import { deliverySlots, WHITE_GLOVE_CODE } from "../white-glove"

export const STORE = {
  currency: "usd",
  region: { name: "United States", countries: ["us"] },
  channels: {
    web: { name: "ATELIER Web", description: "The Next.js storefront", key: "ATELIER Web storefront" },
    app: { name: "ATELIER App", description: "The iOS and Android app", key: "ATELIER App" },
  },
  stockLocation: {
    name: "ATELIER Warehouse",
    address: { address_1: "", city: "New York", province: "NY", country_code: "US" },
  },
  fulfillmentSet: "ATELIER Warehouse delivery",
  // The second stock location: customers collect here. Its stock is its own
  // inventory level, which the merchant keeps in Medusa Admin like any other.
  showroom: {
    name: "ATELIER Showroom",
    address: { address_1: "", city: "New York", province: "NY", country_code: "US" },
    fulfillmentSet: "ATELIER Showroom pickup",
    serviceZone: "Showroom collection",
  },
  pickup: { name: "Showroom pickup", code: PICKUP_CODE, amount: 0, description: "Collect from the showroom desk once we say it is ready." },
  curbside: { name: "Curbside pickup", code: CURBSIDE_CODE, amount: 0, description: "We bring it to your car outside the showroom. Tell us the car when you choose this." },
  serviceZone: "United States",
  shippingProfile: "Default Shipping Profile",
  // Medusa v2 stores amounts in the currency's main unit: 0 here is $0.00.
  // Parcel stays free until it is priced per product class.
  parcel: { name: "Parcel", code: "parcel", amount: 0 },
  // $250 flat. Room-of-choice delivery and assembly by a two-person crew,
  // New York City only.
  whiteGlove: { name: "White-glove delivery", code: WHITE_GLOVE_CODE, amount: 250, description: "Delivered to the room of your choice and assembled, in a four-hour slot." },
  returnOption: { name: "Return by carrier", code: "return-parcel", amount: 0, description: "Prepaid return label." },
  // Launch zone: New York City ZIP prefixes, four deliveries per four-hour window.
  deliveryZone: {
    name: "New York City",
    postal_prefixes: ["100", "101", "102", "103", "104", "110", "111", "112", "113", "114", "115", "116"],
    weekdays: [1, 2, 3, 4, 5, 6],
    lead_days: 2,
    horizon_days: 30,
    hold_minutes: 30,
    time_zone: "America/New_York",
    windows: [
      { label: "8 am to 12 pm", start_hour: 8, end_hour: 12, capacity: 4 },
      { label: "12 pm to 4 pm", start_hour: 12, end_hour: 16, capacity: 4 },
      { label: "4 pm to 8 pm", start_hour: 16, end_hour: 20, capacity: 4 },
    ],
  },
} as const

export type SeedResult = {
  regionId: string
  salesChannels: { web: string; app: string }
  publishableKeys: { web: string; app: string }
  stockLocationId: string
  shippingOptionId: string
  whiteGloveOptionId: string
  returnOptionId: string
  deliveryZoneId: string
  showroomLocationId: string
  pickupOptionId: string
  curbsideOptionId: string
}

const MANUAL_FULFILLMENT = "manual_manual"

export async function seedStore(container: MedusaContainer): Promise<SeedResult> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const link = container.resolve(ContainerRegistrationKeys.LINK)
  const storeService = container.resolve(Modules.STORE)
  const salesChannelService = container.resolve(Modules.SALES_CHANNEL)
  const regionService = container.resolve(Modules.REGION)
  const taxService = container.resolve(Modules.TAX)
  const stockLocationService = container.resolve(Modules.STOCK_LOCATION)
  const fulfillmentService = container.resolve(Modules.FULFILLMENT)
  const apiKeyService = container.resolve(Modules.API_KEY)

  const [store] = await storeService.listStores()
  if (!store) throw new Error("Medusa has no store record; run `medusa db:migrate` first.")

  // Sales channels
  const channelIds = {} as Record<keyof typeof STORE.channels, string>
  for (const [slot, spec] of Object.entries(STORE.channels) as [keyof typeof STORE.channels, (typeof STORE.channels)[keyof typeof STORE.channels]][]) {
    const [existing] = await salesChannelService.listSalesChannels({ name: spec.name })
    if (existing) {
      channelIds[slot] = existing.id
      continue
    }
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: spec.name, description: spec.description }] },
    })
    channelIds[slot] = result[0]!.id
    logger.info(`seed: created sales channel ${spec.name}`)
  }

  // Region, with the payment providers this process has registered
  const providers = regionPaymentProviders()
  let [region] = await regionService.listRegions({ name: STORE.region.name })
  if (!region) {
    const { result } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: STORE.region.name,
            currency_code: STORE.currency,
            countries: [...STORE.region.countries],
            payment_providers: providers,
            automatic_taxes: true,
          },
        ],
      },
    })
    region = result[0]!
    logger.info(`seed: created region ${STORE.region.name} with ${providers.join(", ")}`)
  } else {
    // The region-to-provider link lives outside the Region module, so read it through Query.
    const {
      data: [linked],
    } = await query.graph({ entity: "region", fields: ["payment_providers.id"], filters: { id: region.id } })
    const current = (linked?.payment_providers ?? []).map((p: { id?: string } | null) => p?.id).sort()
    if (current.join() !== [...providers].sort().join()) {
      await updateRegionsWorkflow(container).run({
        input: { selector: { id: region.id }, update: { payment_providers: providers } },
      })
      logger.info(`seed: region payment providers set to ${providers.join(", ")}`)
    }
  }

  await updateStoresWorkflow(container).run({
    input: {
      selector: { id: store.id },
      update: {
        name: "ATELIER",
        supported_currencies: [{ currency_code: STORE.currency, is_default: true }],
        default_sales_channel_id: channelIds.web,
        default_region_id: region.id,
      },
    },
  })

  // Tax region: Stripe Tax when configured, Medusa's system
  // provider in local development and tests (src/tax-providers.ts).
  const taxProvider = taxProviderId()
  const taxRegion = (await taxService.listTaxRegions({ country_code: "us" })).find((r) => !r.parent_id)
  if (!taxRegion) {
    await createTaxRegionsWorkflow(container).run({
      input: [{ country_code: "us", provider_id: taxProvider }],
    })
    logger.info(`seed: created US tax region on ${taxProvider}`)
  } else if (taxRegion.provider_id !== taxProvider) {
    await updateTaxRegionsWorkflow(container).run({ input: [{ id: taxRegion.id, provider_id: taxProvider }] })
    logger.info(`seed: US tax region moved to ${taxProvider}`)
  }

  // Stock location, linked to the manual fulfillment provider
  let [location] = await stockLocationService.listStockLocations({ name: STORE.stockLocation.name })
  if (!location) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: { locations: [{ name: STORE.stockLocation.name, address: { ...STORE.stockLocation.address } }] },
    })
    location = result[0]!
    logger.info(`seed: created stock location ${STORE.stockLocation.name}`)
  }
  await updateStoresWorkflow(container).run({
    input: { selector: { id: store.id }, update: { default_location_id: location.id } },
  })

  const {
    data: [locationLinks],
  } = await query.graph({
    entity: "stock_location",
    fields: ["id", "fulfillment_providers.id", "fulfillment_sets.id", "sales_channels.id"],
    filters: { id: location.id },
  })
  const linkedProviders = new Set((locationLinks?.fulfillment_providers ?? []).map((p: { id?: string } | null) => p?.id))
  if (!linkedProviders.has(MANUAL_FULFILLMENT)) {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: MANUAL_FULFILLMENT },
    })
  }

  // Shipping profile, fulfillment set and service zone
  let [profile] = await fulfillmentService.listShippingProfiles({ type: "default" })
  if (!profile) {
    const { result } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: STORE.shippingProfile, type: "default" }] },
    })
    profile = result[0]!
  }

  let [fulfillmentSet] = await fulfillmentService.listFulfillmentSets(
    { name: STORE.fulfillmentSet },
    { relations: ["service_zones"] },
  )
  if (!fulfillmentSet) {
    fulfillmentSet = await fulfillmentService.createFulfillmentSets({
      name: STORE.fulfillmentSet,
      type: "shipping",
      service_zones: [{ name: STORE.serviceZone, geo_zones: [{ type: "country", country_code: "us" }] }],
    })
    logger.info(`seed: created fulfillment set ${STORE.fulfillmentSet}`)
  }
  const linkedSets = new Set((locationLinks?.fulfillment_sets ?? []).map((s: { id?: string } | null) => s?.id))
  if (!linkedSets.has(fulfillmentSet.id)) {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: location.id },
      [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
    })
  }
  const serviceZone = fulfillmentSet.service_zones.find((z) => z.name === STORE.serviceZone)
  if (!serviceZone) throw new Error(`Fulfillment set ${STORE.fulfillmentSet} has no ${STORE.serviceZone} zone.`)

  // Shipping options. Prices are in the currency's main unit.
  const ensureOption = async (spec: { name: string; code: string; amount: number; description: string }, isReturn: boolean, zoneId = serviceZone.id) => {
    const [existing] = await fulfillmentService.listShippingOptions({ name: spec.name, service_zone: { id: zoneId } })
    if (existing) return existing
    const { result } = await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: spec.name,
          price_type: "flat",
          provider_id: MANUAL_FULFILLMENT,
          service_zone_id: zoneId,
          shipping_profile_id: profile.id,
          type: { label: spec.name, description: spec.description, code: spec.code },
          prices: [
            { currency_code: STORE.currency, amount: spec.amount },
            { region_id: region.id, amount: spec.amount },
          ],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: isReturn ? "true" : "false", operator: "eq" },
          ],
        },
      ],
    })
    logger.info(`seed: created the ${spec.name} shipping option`)
    return result[0]!
  }
  const parcel = await ensureOption({ ...STORE.parcel, description: "Boxed delivery by carrier." }, false)
  // White-glove sits in the same US zone as parcel. Which addresses may use it
  // is the delivery-slot module's zone (src/workflows/hooks/checkout-guards.ts).
  const whiteGlove = await ensureOption(STORE.whiteGlove, false)
  const returnOption = await ensureOption(STORE.returnOption, true)

  // The showroom: a second stock location with a pickup fulfillment set
  // (https://docs.medusajs.com/resources/commerce-modules/fulfillment/fulfillment-set,
  // type "pickup"). Its options are offered for any US address; which
  // location holds the stock for a pickup order is src/modules/pickup.
  let [showroom] = await stockLocationService.listStockLocations({ name: STORE.showroom.name })
  if (!showroom) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: { locations: [{ name: STORE.showroom.name, address: { ...STORE.showroom.address } }] },
    })
    showroom = result[0]!
    logger.info(`seed: created stock location ${STORE.showroom.name}`)
  }
  const {
    data: [showroomLinks],
  } = await query.graph({
    entity: "stock_location",
    fields: ["id", "fulfillment_providers.id", "fulfillment_sets.id", "sales_channels.id"],
    filters: { id: showroom.id },
  })
  if (!(showroomLinks?.fulfillment_providers ?? []).some((p: { id?: string } | null) => p?.id === MANUAL_FULFILLMENT)) {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: showroom.id },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: MANUAL_FULFILLMENT },
    })
  }
  let [pickupSet] = await fulfillmentService.listFulfillmentSets({ name: STORE.showroom.fulfillmentSet }, { relations: ["service_zones"] })
  if (!pickupSet) {
    pickupSet = await fulfillmentService.createFulfillmentSets({
      name: STORE.showroom.fulfillmentSet,
      type: "pickup",
      service_zones: [{ name: STORE.showroom.serviceZone, geo_zones: [{ type: "country", country_code: "us" }] }],
    })
    logger.info(`seed: created fulfillment set ${STORE.showroom.fulfillmentSet}`)
  }
  if (!(showroomLinks?.fulfillment_sets ?? []).some((s: { id?: string } | null) => s?.id === pickupSet!.id)) {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: showroom.id },
      [Modules.FULFILLMENT]: { fulfillment_set_id: pickupSet.id },
    })
  }
  const pickupZone = pickupSet.service_zones.find((z) => z.name === STORE.showroom.serviceZone)
  if (!pickupZone) throw new Error(`Fulfillment set ${STORE.showroom.fulfillmentSet} has no ${STORE.showroom.serviceZone} zone.`)
  const pickupOption = await ensureOption(STORE.pickup, false, pickupZone.id)
  const curbsideOption = await ensureOption(STORE.curbside, false, pickupZone.id)

  // White-glove delivery zone and its windows (src/modules/delivery-slot)
  const slots = deliverySlots(container)
  const { windows, ...zoneSpec } = STORE.deliveryZone
  let [zone] = (await slots.listDeliveryZones({ name: zoneSpec.name })) as unknown as Zone[]
  if (!zone) {
    zone = (await slots.createDeliveryZones({
      ...zoneSpec,
      postal_prefixes: [...zoneSpec.postal_prefixes],
      weekdays: [...zoneSpec.weekdays],
    } as never)) as unknown as Zone
    logger.info(`seed: created the ${zoneSpec.name} delivery zone`)
  }
  const existingWindows = (await slots.listDeliveryWindows({ zone_id: zone.id })) as unknown as Window[]
  const missingWindows = windows.filter((w) => !existingWindows.some((e) => e.start_hour === w.start_hour))
  if (missingWindows.length) {
    await slots.createDeliveryWindows(missingWindows.map((w) => ({ ...w, zone_id: zone!.id })))
  }

  // Both channels sell from the warehouse and the showroom
  for (const [locationId, links] of [[location.id, locationLinks], [showroom.id, showroomLinks]] as const) {
    const linkedChannels = new Set((links?.sales_channels ?? []).map((c: { id?: string } | null) => c?.id))
    const missingChannels = Object.values(channelIds).filter((id) => !linkedChannels.has(id))
    if (missingChannels.length) {
      await linkSalesChannelsToStockLocationWorkflow(container).run({
        input: { id: locationId, add: missingChannels },
      })
    }
  }

  // One publishable key per channel, each scoped to its own channel only
  const keys = {} as Record<keyof typeof STORE.channels, string>
  for (const [slot, spec] of Object.entries(STORE.channels) as [keyof typeof STORE.channels, (typeof STORE.channels)[keyof typeof STORE.channels]][]) {
    let key = (await apiKeyService.listApiKeys({ title: spec.key, type: "publishable" })).find((k) => !k.revoked_at)
    if (!key) {
      const { result } = await createApiKeysWorkflow(container).run({
        input: { api_keys: [{ title: spec.key, type: "publishable", created_by: "" }] },
      })
      key = result[0]!
      logger.info(`seed: created publishable key ${spec.key}`)
    }
    const {
      data: [keyLinks],
    } = await query.graph({ entity: "api_key", fields: ["id", "sales_channels.id"], filters: { id: key.id } })
    const scoped = (keyLinks?.sales_channels ?? []).map((c: { id?: string } | null) => c?.id)
    if (!scoped.includes(channelIds[slot])) {
      await linkSalesChannelsToApiKeyWorkflow(container).run({ input: { id: key.id, add: [channelIds[slot]] } })
    }
    keys[slot] = key.token
  }

  return {
    regionId: region.id,
    salesChannels: channelIds,
    publishableKeys: keys,
    stockLocationId: location.id,
    shippingOptionId: parcel.id,
    whiteGloveOptionId: whiteGlove.id,
    returnOptionId: returnOption.id,
    deliveryZoneId: zone.id,
    showroomLocationId: showroom.id,
    pickupOptionId: pickupOption.id,
    curbsideOptionId: curbsideOption.id,
  }
}

export default async function seed({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const result = await seedStore(container)
  // Publishable keys are public by design (they ride in storefront requests).
  logger.info(`seed: done ${JSON.stringify(result)}`)
}
