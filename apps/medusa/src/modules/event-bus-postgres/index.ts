import { asValue } from "@medusajs/framework/awilix"
import type { LoaderOptions } from "@medusajs/framework/types"

import { pgInfraLoader } from "../../infra/postgres/loader"
import PostgresEventBusService from "./service"
import type { EventBusPostgresOptions } from "./types"

// The module definition has the shape of @medusajs/event-bus-redis's
// (dist/index.js): `{ service, loaders }`, registered under Modules.EVENT_BUS
// by `resolve` in medusa-config.ts.
const optionsLoader = async ({ container, options }: LoaderOptions<EventBusPostgresOptions>) => {
  container.register({ eventBusPostgresOptions: asValue(options ?? {}) })
}

export default {
  service: PostgresEventBusService,
  loaders: [pgInfraLoader("eventBusPgInfra"), optionsLoader],
}

export type { EventBusPostgresOptions } from "./types"
