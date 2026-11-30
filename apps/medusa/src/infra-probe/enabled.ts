// The infrastructure probe: a test fixture for the multi-process tests in
// integration-tests/infra (ADR 0013). Off unless MEDUSA_INFRA_PROBE=true,
// and never on in production or against a remote database, whatever the
// variable says: the probe's routes take no authentication.
import { isStrictEnv } from "../env"

export function infraProbeEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  if (env.MEDUSA_INFRA_PROBE !== "true") return false
  return !isStrictEnv(env)
}

/** Where the probe writes what happened; integration-tests/infra/harness.ts creates it. */
export const PROBE_TABLE = "infra_probe.record"
export const PROBE_GATE = "infra_probe.gate"
