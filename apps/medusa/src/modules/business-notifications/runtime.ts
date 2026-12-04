// Wires the outbox worker to this Medusa process: its Postgres connection,
// the providers this environment has configured, and the recipient directory.
import { hostname } from "node:os"

import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { PAYLOAD_MODULE } from "../payload"
import type { DispatchDeps } from "./dispatcher"
import type { OutboxConnection } from "./outbox"
import { providersFromEnv, type ProviderSet } from "./providers"
import { medusaRecipientDirectory, payloadPushTokens, type PushTokenDirectory } from "./recipients"

export function outboxConnection(container: MedusaContainer): OutboxConnection {
  return container.resolve<OutboxConnection>(ContainerRegistrationKeys.PG_CONNECTION)
}

export function workerId(): string {
  return `${hostname()}:${process.pid}`
}

export function dispatchDepsFor(
  container: MedusaContainer,
  overrides: { providers?: ProviderSet; push?: PushTokenDirectory; workerId?: string } = {},
): DispatchDeps {
  const db = outboxConnection(container)
  const payload = container.resolve(PAYLOAD_MODULE, { allowUnregistered: true }) as Parameters<typeof payloadPushTokens>[0]
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  return {
    db,
    providers: overrides.providers ?? providersFromEnv(),
    directory: medusaRecipientDirectory(container, db, overrides.push ?? payloadPushTokens(payload)),
    workerId: overrides.workerId ?? workerId(),
    timeZone: process.env.BUSINESS_NOTIFICATION_TIME_ZONE?.trim() || "America/New_York",
    logger,
  }
}
