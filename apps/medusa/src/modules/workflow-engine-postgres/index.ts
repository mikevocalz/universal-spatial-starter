import { Module, Modules } from "@medusajs/framework/utils"

import { pgInfraLoader } from "../../infra/postgres/loader"
import workflowEnginePostgresLoader from "./loaders"
import { WorkflowsModuleService } from "./services"

// Defined as @medusajs/workflow-engine-redis defines itself (dist/index.js):
// Module(Modules.WORKFLOW_ENGINE, { service: WorkflowsModuleService, loaders }).
// The service, the orchestrator, the model and the migrations are Medusa's;
// the loaders and the storage are Postgres.
export default Module(Modules.WORKFLOW_ENGINE, {
  service: WorkflowsModuleService,
  loaders: [pgInfraLoader("workflowPgInfra"), workflowEnginePostgresLoader],
})

export type { WorkflowEnginePostgresOptions } from "./storage"
