# W8 performance

## Gates run locally (macOS, Node 24.22.3, pnpm 12.22.0)

| Command | Result |
| --- | --- |
| `pnpm verify:routes` | PASS: 28 live routes match on mobile and web, including `/inbox/[id]`, `/consultations`, `/consultations/[id]/call` |
| `pnpm turbo build typecheck lint` (CI's `ci` job step) | PASS: 43 of 43 tasks (after merging main through #75 and #77), exit 0; includes the Next production build of apps/web |
| `npx expo export --platform ios` (apps/mobile) | PASS, exit 0 |
| `npx expo export --platform android` (apps/mobile) | PASS, exit 0 |

## Bundle sizes

Local exports ran without CI's tree-shaking flags (`EXPO_UNSTABLE_METRO_OPTIMIZE_GRAPH`, `EXPO_UNSTABLE_TREE_SHAKING`), so their sizes are not comparable with `docs/perf/budgets.json` and are not used for it: iOS Hermes 9,761,526 B, Android Hermes 10,085,134 B.

What grows, and why:

- **Native:** `@fishjam-cloud/react-native-client` and its WebRTC module, and `expo-notifications`, enter both Hermes bundles for the first time.
- **Web:** `/inbox` moves from the empty state to the conversation list. The Fishjam React client loads only on `/consultations/[id]/call`. `/inbox/[id]`, `/consultations` and `/consultations/[id]/call` are new routes.

The budget entries for those routes and both native bundles are taken from the CI `bundle-size` job's own measurement on this PR (the method PR #46 and PR #59 used) and recorded in `budgets.json`'s `basis`.

## Runtime

- Each open thread holds one SSE response. The server polls Payload every 30 s while LISTEN/NOTIFY is up and every 5 s when it is not, re-reads the thread and reader on each read, and closes the stream after 4 minutes. NOT MEASURED: server memory and Postgres load per open stream.
- One Postgres connection per server process is held for LISTEN while at least one stream is open (`notify.ts`), released when the last one closes. The pool is `max: 8` (`payload.config.ts`). NOT MEASURED under load.
- Messages page 50 at a time; product and quote cards load in two queries per page, not one per message (`views.ts`).
- Frame rate, call quality and battery during a video call: NOT VERIFIED (no devices this workstream; DEVICES.md).
