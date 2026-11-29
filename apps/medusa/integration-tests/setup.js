// From the Medusa starter: each test file gets a clean MikroORM metadata store.
const { MetadataStorage } = require("@medusajs/framework/mikro-orm/core")

MetadataStorage.clear()
