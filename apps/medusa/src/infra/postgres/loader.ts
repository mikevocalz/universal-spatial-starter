import { asValue } from "@medusajs/framework/awilix"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import type { LoaderOptions } from "@medusajs/framework/types"

import { resolveInfraConfig, type PgInfraModuleOptions } from "./config"
import { PgInfra, type InfraLogger } from "./runtime"

/**
 * A module loader that registers this process's PgInfra under `key` in the
 * module's container, the way the Redis modules register their ioredis
 * connection (@medusajs/event-bus-redis dist/loaders/index.js). Connecting
 * waits for first use, so `medusa db:migrate` and `medusa build`, which load
 * modules without starting them, open no connection.
 */
export function pgInfraLoader(key: string) {
  return async ({ container, logger, options }: LoaderOptions<PgInfraModuleOptions>): Promise<void> => {
    const configModule = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE, { allowUnregistered: true }) as
      | { projectConfig?: { databaseUrl?: string } }
      | undefined
    const config = resolveInfraConfig(configModule, options ?? {})
    const infra = PgInfra.acquire(config, (logger ?? console) as InfraLogger, key)
    container.register({ [key]: asValue(infra) })
  }
}
