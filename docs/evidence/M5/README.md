# M5 evidence: storefront on web and native

Prompt 3, M5. Decisions: [DECISIONS.md](DECISIONS.md). Reviews: [REVIEW.md](REVIEW.md). Sizes: [PERF.md](PERF.md). Devices: [DEVICES.md](DEVICES.md). Everything not run on the final head: [HANDOFF-TESTS.md](HANDOFF-TESTS.md) (owner override, 2026-11-29: tests and devices are handed off).

## Gates on the final head

Run on macOS at `9ca7f9d`, no Redis running, logs in `/Volumes/QNX/work/atelier-m5-logs/`.

| Gate | Command | Result |
| --- | --- | --- |
| Frozen install | `pnpm install --frozen-lockfile` | PASS |
| Typecheck and lint, every package | `TURBO_FORCE=true pnpm turbo typecheck lint` | PASS, 38/38 tasks |
| Routes | `pnpm verify:routes` | PASS, 31 live, 25 planned |
| Web build | `NEXT_DIST_DIR=.next-size node scripts/next.mjs build` in apps/web | PASS; `client-secret-hits=0` |
| Storybook build | `npx storybook build` in apps/storybook | PASS |
| Expo export, iOS and Android, bytecode and JS | `npx expo export --platform <p> [--no-bytecode]` in apps/mobile | PASS, all four; `verify:pico-graph` OK on both |
| Bundle budgets | `python3 -I docs/perf/scripts/check-budgets.py docs/perf/budgets.json <out>` | PASS after the re-measure in PERF.md |
| Native compile-only builds | | NOT VERIFIED (handed off, B1) |
| Test suites and CI | | NOT VERIFIED (handed off, T1 to T10) |

## Done-when

| # | Item | Status |
| --- | --- | --- |
| 1 | `packages/commerce` shared client over `@medusajs/js-sdk` 2.23.1, typed with Medusa's HttpTypes, state in Zustand stores | Built (`@acme/commerce/storefront/*`); "generated types" is DECISIONS 2 |
| 2 | Product queries with `*payload_product`; Payload content with Medusa fallback, both cases tested | Built; tests written, last passed before the final merges (T1, T6) |
| 3 | Bag id on the device, live count in the global action, merge on sign-in through `/store/identity/cart` | Built |
| 4 | Checkout: address, shipping and white-glove slot, promo, Payment Element and PaymentSheet, confirmation; no price sent | Built; real Stripe NOT VERIFIED (owner key) |
| 5 | Orders, tracking, returns and exchanges from Medusa; wishlist in Payload by Medusa id | Built |
| 6 | Medusa subscriber and Payload `afterChange` revalidate by product tag; the app refetches | Built; end to end NOT VERIFIED (S3) |
| 7 | Integration and render tests | Written; NOT VERIFIED on the final head |
| 8 | Web build, Expo exports, budgets re-measured with a reason | PASS; native builds and CI NOT VERIFIED |
