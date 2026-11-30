// workflow_execution's schema is Medusa's own; this re-exports the Redis
// engine's migration of the same name so both engines share one table history.
export * from "@medusajs/workflow-engine-redis/dist/migrations/Migration20231228143900"
