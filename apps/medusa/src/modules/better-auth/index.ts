// Registered under the Auth module's providers in medusa-config.ts
// (https://docs.medusajs.com/resources/references/auth/provider, "Use the
// Auth Provider"). Same export as @medusajs/auth-emailpass dist/index.js.
import { ModuleProvider, Modules } from "@medusajs/framework/utils"

import { BetterAuthProviderService } from "./service"

export default ModuleProvider(Modules.AUTH, {
  services: [BetterAuthProviderService],
})
