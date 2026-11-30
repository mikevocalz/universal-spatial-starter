import { pgInfraLoader } from "../../infra/postgres/loader"
import PostgresCacheService from "./service"

// Shaped like @medusajs/cache-inmemory's definition (dist/index.js): `{ service }`.
export default {
  service: PostgresCacheService,
  loaders: [pgInfraLoader("cachePgInfra")],
}
