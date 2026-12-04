// `pnpm --filter medusa test:square-sandbox`: runs integration-tests/http/square-sandbox.spec.ts
// against the real Square Sandbox. The Sandbox seller's access token and
// location id come from the macOS Keychain (service `square-sandbox`,
// accounts `access-token` and `location-id`) and are passed to the test
// process only, never printed. The suite also needs a Postgres server for
// the throwaway Medusa database: DB_HOST, DB_PORT, DB_USERNAME, DB_PASSWORD.
import { execFileSync, spawnSync } from "node:child_process"
import { createRequire } from "node:module"

const require = createRequire(import.meta.url)

function keychain(account) {
  try {
    return execFileSync("security", ["find-generic-password", "-s", "square-sandbox", "-a", account, "-w"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim()
  } catch {
    return ""
  }
}

const location = process.env.SQUARE_SANDBOX_LOCATION_ID || keychain("location-id")
// Through Payload's token route (a seller connected by OAuth) when its URL,
// organization and merchant are given; the service secret then comes from
// the Keychain account `service-secret`. Otherwise the seller's own token.
const viaOAuth = Boolean(process.env.SQUARE_ACCESS_TOKEN_URL && process.env.SQUARE_SANDBOX_ORGANIZATION_ID && process.env.SQUARE_SANDBOX_MERCHANT_ID)
const serviceSecret = viaOAuth ? process.env.SQUARE_SERVICE_SECRET || keychain("service-secret") : ""
const token = viaOAuth ? "" : process.env.SQUARE_SANDBOX_ACCESS_TOKEN || keychain("access-token")
if (viaOAuth && !serviceSecret) {
  console.error("The token route needs SQUARE_SERVICE_SECRET: add `service-secret` to the Keychain service square-sandbox.")
  process.exit(1)
}
if ((!viaOAuth && !token) || !location) {
  console.error("Square Sandbox credentials are missing: add `access-token` and `location-id` to the Keychain service square-sandbox.")
  process.exit(1)
}
if (!process.env.DB_HOST) {
  console.error("The Sandbox suite boots Medusa on a throwaway Postgres database: set DB_HOST (and DB_PORT, DB_USERNAME, DB_PASSWORD).")
  process.exit(1)
}

const result = spawnSync(
  process.execPath,
  ["--experimental-vm-modules", require.resolve("jest/bin/jest"), "--runInBand", "--forceExit", "integration-tests/http/square-sandbox.spec.ts"],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      ...(viaOAuth ? { SQUARE_SERVICE_SECRET: serviceSecret } : { SQUARE_SANDBOX_ACCESS_TOKEN: token }),
      SQUARE_SANDBOX_LOCATION_ID: location,
      TEST_TYPE: "integration:http",
      MEDUSA_DISABLE_TELEMETRY: "true",
    },
  }
)
process.exit(result.status ?? 1)
