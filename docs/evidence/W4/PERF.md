# W4a gates

Run with `TURBO_FORCE=true` on macOS, Node 24.22.3, pnpm 12.22.0, in a fresh clone at `/Volumes/QNX/work/atelier-w4a`, at `58cb2f8` (better-auth 1.7.29, after merging `main` at `42f8e29`). Script: `/Volumes/QNX/work/atelier-w4a-gates.sh`, the W3c gate script with its TabBar checks removed and two checks added (the Payload integration suite against the local Postgres, and a search of the built client chunks for server-only names). Each exit code was read from its log.

| Gate | Exit |
| --- | --- |
| `pnpm install --frozen-lockfile` | 0 |
| `pnpm typecheck` (10/10) | 0 |
| `pnpm lint` (10/10) | 0 |
| `pnpm test` (10/10; Payload's integration suite skips here, no database variable) | 0 |
| `pnpm verify:routes` | 0 |
| Payload integration suite on Postgres 18 | 1, see below |
| web build (`next build`) | 0 |
| client chunks naming `DATABASE_URL`, `PAYLOAD_SECRET`, `BETTER_AUTH_SECRET`, `BUNNY_STORAGE_PASSWORD` or a `postgres://` URL | 0 files |
| storybook build | 0 |
| `expo export --platform ios`, Hermes and JS | 0, 0 |
| `expo export --platform android`, Hermes and JS | 0, 0 |
| `verify:pico-graph` ios, android | OK, OK |
| bundle budgets | 1, see below |

**Integration suite, exit 1.** `58cb2f8` had dropped the better-call patch on the strength of a red-green run that had edited the wrong one of two installed `better-call` copies (`PATCHES.md`). The suite's "answers update-user with 500" failed (`200 !== 500`), which is the regression test doing its job. The patch is restored in the next commit; the full `@acme/payload` suite then passed against Postgres: 130 tests, 0 failed, 0 skipped (`/Volumes/QNX/work/atelier-w4a-logs/payload-all.log`).

**Budgets, exit 1.** `web /` first-load JS gzip measured 239,040 bytes against a budget of 239,004, over by 36 bytes (0.02%), on macOS. `main`'s own CI run (`46279839441`, Linux) measured `/` at 238,591. This PR adds no client code: the only web changes are a server route handler and `serverExternalPackages`, and no client chunk names Payload. The 36 bytes are most likely the new route's entry in Next's client route manifest. CI's `bundle-size` job on this PR gives the Linux figure; if it is over too, the budget is re-measured in this PR rather than the route moved. NOT VERIFIED until that job reports.

Not run: native Gradle or Xcode builds, any simulator or device (`DEVICES.md`), Lighthouse.
