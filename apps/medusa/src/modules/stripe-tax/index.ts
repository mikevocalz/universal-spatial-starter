import { ModuleProvider, Modules } from "@medusajs/framework/utils"

import StripeTaxProvider from "./service"

// A tax module provider, registered the way Medusa's docs show
// (https://docs.medusajs.com/resources/references/tax/provider).
export default ModuleProvider(Modules.TAX, {
  services: [StripeTaxProvider],
})
