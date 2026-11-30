import { asClass, asValue } from "@medusajs/framework/awilix"
import type { InternalModuleDeclaration, LoaderOptions } from "@medusajs/framework/types"

import type { PgInfra } from "../../infra/postgres/runtime"
import { PgWorkflowPubSub } from "./pubsub"
import { PostgresDistributedTransactionStorage, type WorkflowEnginePostgresOptions } from "./storage"

/**
 * Registers what Medusa's WorkflowOrchestratorService and
 * WorkflowsModuleService (@medusajs/workflow-engine-redis dist/services)
 * resolve from the module container. The names are theirs, fixed by their
 * constructors: `redisDistributedTransactionStorage`, `redisPublisher`,
 * `redisSubscriber`, `redisDisconnectHandler`, `dataLoaderOnly`. The values
 * are Postgres ones; the Redis engine's own loaders
 * (dist/loaders/redis.js, dist/loaders/utils.js) are not used.
 */
export default async function workflowEnginePostgresLoader(
  { container, options, dataLoaderOnly }: LoaderOptions<WorkflowEnginePostgresOptions> & { dataLoaderOnly?: boolean },
  moduleDeclaration?: InternalModuleDeclaration
): Promise<void> {
  const infra = container.resolve<PgInfra>("workflowPgInfra")
  const pubsub = new PgWorkflowPubSub(infra)
  container.register({
    isWorkerMode: asValue(moduleDeclaration?.worker_mode !== "server"),
    partialLoading: asValue(true),
    workflowEnginePostgresOptions: asValue(options ?? {}),
    redisPublisher: asValue(pubsub),
    redisSubscriber: asValue(pubsub),
    redisDisconnectHandler: asValue(async () => {
      await pubsub.close()
    }),
    redisDistributedTransactionStorage: asClass(PostgresDistributedTransactionStorage).singleton(),
    dataLoaderOnly: asValue(!!dataLoaderOnly),
  })
}
