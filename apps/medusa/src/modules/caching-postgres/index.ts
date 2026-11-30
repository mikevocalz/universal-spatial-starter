import { createHash } from "node:crypto"

import { asValue } from "@medusajs/framework/awilix"
import type { LoaderOptions } from "@medusajs/framework/types"
import { ModuleProvider, Modules } from "@medusajs/framework/utils"

import { pgInfraLoader } from "../../infra/postgres/loader"
import { PostgresCachingProvider } from "./services/postgres-caching"

// caching-redis brings its own hash loader (dist/loaders/hash.js); so does
// this provider. The digest only has to agree between instances.
const hashLoader = async ({ container }: LoaderOptions) => {
  container.register({
    cachingPgHasher: asValue((data: string) => createHash("sha256").update(data).digest("base64url")),
  })
}

// Registered as @medusajs/caching-redis registers itself (dist/index.js):
// a ModuleProvider of Modules.CACHING with a loader for its connection.
export default ModuleProvider(Modules.CACHING, {
  services: [PostgresCachingProvider],
  loaders: [pgInfraLoader("cachingPgInfra"), hashLoader],
})
