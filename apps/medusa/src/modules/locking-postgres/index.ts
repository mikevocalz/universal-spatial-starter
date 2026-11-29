import { ModuleProvider, Modules } from "@medusajs/framework/utils"

import { RecoveringPostgresLockProvider } from "./services/advisory-lock"

// Registered as @medusajs/locking-postgres registers itself (dist/index.js).
export default ModuleProvider(Modules.LOCKING, {
  services: [RecoveringPostgresLockProvider],
})
