#!/usr/bin/env bash
# Runs integration-tests/sandbox/notifications-twilio.spec.ts: one real order
# through the notification outbox and Twilio's Messages API with Twilio test
# credentials, which send no SMS and charge nothing. The credentials come from
# the macOS Keychain (service twilio-test, accounts account-sid and
# auth-token) into this process's environment only; nothing is printed or
# written to disk. Needs a Postgres server for the throwaway test database:
# set DB_HOST, DB_PORT, DB_USERNAME and DB_PASSWORD as for `pnpm test`.
set -euo pipefail
cd "$(dirname "$0")/.."

secret() { security find-generic-password -s twilio-test -a "$1" -w; }

: "${DB_HOST:?Set DB_HOST (and DB_PORT, DB_USERNAME, DB_PASSWORD) to a Postgres server}"
TWILIO_TEST_ACCOUNT_SID="$(secret account-sid)"
TWILIO_TEST_AUTH_TOKEN="$(secret auth-token)"
export TWILIO_TEST_ACCOUNT_SID TWILIO_TEST_AUTH_TOKEN
export TEST_TYPE=integration:sandbox MEDUSA_DISABLE_TELEMETRY=true

exec node --experimental-vm-modules "$(node -p 'require.resolve("jest/bin/jest")')" --runInBand --forceExit \
  integration-tests/sandbox/notifications-twilio.spec.ts
