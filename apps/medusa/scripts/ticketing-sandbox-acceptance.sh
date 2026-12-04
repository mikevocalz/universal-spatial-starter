#!/usr/bin/env bash
# Runs the box-office Sandbox acceptance suite
# (integration-tests/sandbox/ticketing-square.spec.ts) with the Square
# Sandbox seller credentials from the macOS Keychain, service square-sandbox.
# The values go into this process's environment only; nothing is printed or
# written to disk. The app itself never reads a Square token from the
# environment: the suite registers a Square client with this token, writes
# the Square binding rows, and sells through squareBoxOfficePayments. Needs a Postgres server for the throwaway test database:
# set DB_HOST, DB_PORT, DB_USERNAME and DB_PASSWORD as for `pnpm test`.
set -euo pipefail
cd "$(dirname "$0")/.."

secret() { security find-generic-password -s square-sandbox -a "$1" -w; }

: "${DB_HOST:?Set DB_HOST (and DB_PORT, DB_USERNAME, DB_PASSWORD) to a Postgres server}"
SQUARE_SANDBOX_ACCESS_TOKEN="$(secret access-token)"
SQUARE_SANDBOX_LOCATION_ID="$(secret location-id)"
export SQUARE_SANDBOX_ACCESS_TOKEN SQUARE_SANDBOX_LOCATION_ID
export TICKETING_SANDBOX_BUSINESS_ID="${TICKETING_SANDBOX_BUSINESS_ID:-atelier-sandbox}"
export TEST_TYPE=integration:sandbox MEDUSA_DISABLE_TELEMETRY=true

exec node --experimental-vm-modules "$(node -p 'require.resolve("jest/bin/jest")')" --runInBand --forceExit \
  integration-tests/sandbox/ticketing-square.spec.ts
