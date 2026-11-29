// Store setup for ATELIER (M0): one region (United States, USD), two sales
// channels (web, app) with a publishable key each, one stock location with a
// parcel shipping option, and the US tax region. Products are not seeded here;
// M1 seeds the catalog through the Payload sync.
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
} from "@medusajs/medusa/core-flows"

import { regionPaymentProviders } from "../payment-providers"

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
  serviceZone: "United States",
  shippingProfile: "Default Shipping Profile",
  // Medusa v2 stores amounts in the currency's main unit: 0 here is $0.00.
  // The parcel price is set per product class in M4; M0 needs one option a
  // cart can select so an order can complete.
  parcel: { name: "Parcel", code: "parcel", amount: 0 },
} as const

export type SeedResult = {
  regionId: string
  salesChannels: { web: string; app: string }
  publishableKeys: { web: string; app: string }
  stockLocationId: string
  shippingOptionId: string
}

const MANUAL_FULFILLMENT = "manual_manual"
const SYSTEM_TAX = "tp_system"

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

  // Tax region (Medusa's system tax provider; rates are set in M4)
  const taxRegion = (await taxService.listTaxRegions({ country_code: "us" })).find((r) => !r.parent_id)
  if (!taxRegion) {
    await createTaxRegionsWorkflow(container).run({
      input: [{ country_code: "us", provider_id: SYSTEM_TAX }],
    })
    logger.info("seed: created US tax region")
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

  let [parcel] = await fulfillmentService.listShippingOptions({ name: STORE.parcel.name, service_zone: { id: serviceZone.id } })
  if (!parcel) {
    const { result } = await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: STORE.parcel.name,
          price_type: "flat",
          provider_id: MANUAL_FULFILLMENT,
          service_zone_id: serviceZone.id,
          shipping_profile_id: profile.id,
          type: { label: STORE.parcel.name, description: "Boxed delivery by carrier.", code: STORE.parcel.code },
          prices: [
            { currency_code: STORE.currency, amount: STORE.parcel.amount },
            { region_id: region.id, amount: STORE.parcel.amount },
          ],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "false", operator: "eq" },
          ],
        },
      ],
    })
    parcel = result[0]!
    logger.info("seed: created the Parcel shipping option")
  }

  // Both channels sell from the one warehouse
  const linkedChannels = new Set((locationLinks?.sales_channels ?? []).map((c: { id?: string } | null) => c?.id))
  const missingChannels = Object.values(channelIds).filter((id) => !linkedChannels.has(id))
  if (missingChannels.length) {
    await linkSalesChannelsToStockLocationWorkflow(container).run({
      input: { id: location.id, add: missingChannels },
    })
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
  }
}

export default async function seed({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const result = await seedStore(container)
  // Publishable keys are public by design (they ride in storefront requests).
  logger.info(`seed: done ${JSON.stringify(result)}`)
}
