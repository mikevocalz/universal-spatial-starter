// `pnpm test` for apps/medusa. The unit specs always run. The HTTP
// integration suite boots Medusa on a throwaway Postgres database that
// @medusajs/test-utils creates from DB_HOST, DB_PORT, DB_USERNAME and
// DB_PASSWORD (dist/database.js), so it runs only when DB_HOST is set: CI's
// `medusa` job sets it, and so does a local run against a real Postgres.
import { spawnSync } from "node:child_process"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)
const jest = require.resolve("jest/bin/jest")
const integration = Boolean(process.env.DB_HOST)
// `pnpm test:infra`: the multi-process Postgres infrastructure suite (integration-tests/infra).
const infra = process.argv.includes("--infra")
if (infra && !integration) {
  console.error("apps/medusa: the infrastructure suite needs a Postgres server; set DB_HOST (and DB_PORT, DB_USERNAME, DB_PASSWORD).")
  process.exit(1)
}

if (!integration) {
  console.log("apps/medusa: DB_HOST is not set, so only the unit specs run. Set DB_HOST (and DB_PORT, DB_USERNAME, DB_PASSWORD) to run the checkout suite.")
}

const result = spawnSync(process.execPath, ["--experimental-vm-modules", jest, "--runInBand", "--forceExit", "--silent"], {
  stdio: "inherit",
  env: { ...process.env, TEST_TYPE: infra ? "integration:infra" : integration ? "integration:http" : "unit", MEDUSA_DISABLE_TELEMETRY: "true" },
})
process.exit(result.status ?? 1)
