# Admin browser and visual regression checks

The `Admin upload resume` workflow runs the real signed-in Payload admin against
a disposable PostgreSQL 18 database. In addition to interrupted GLB transfer
recovery, it checks the shared Materials table and material editor at 390px and
1440px. These tests use the actual Better Auth login, Payload REST access rules,
form state and database persistence; Materials requests are not mocked.

The visual suite checks keyboard row selection and a Studio+ checkbox change
through save and reload. It compares the table and checkbox field with reviewed
PNG baselines in `tooling/admin-visual/snapshots/`. Only the table's timestamp
cells are normalized to fixed text and masked: proportional clock digits would
otherwise change auto-sized column widths beneath the mask. Animations are disabled, and locale, timezone,
colour scheme and viewport are fixed. CI fails on missing or changed baselines;
it never updates them automatically. The HTML report includes expected, actual
and difference images, with a trace for failed interactions.

## Run locally

Use a disposable local database, apply all Payload migrations, and seed the
test admin `upload-fixture@atelier.test` with `seed:admin`. The seed command reads
`ADMIN_SEED_PASSWORD`; use the same value for `TEST_ADMIN_PASSWORD` when testing.
For the Journal test, install the optional tables once on the fresh test database
and enable the collections before starting the server and Playwright.

```sh
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction \
  -f packages/payload/src/blog/migrations/001-journal.sql \
  -f packages/payload/src/blog/migrations/002-cover-photo.sql
export ATELIER_JOURNAL_READ=1
```

The Journal test signs in through the local Better Auth endpoint, opens a new
story, checks cancellation and focus restoration, then applies and reopens bold
text. Autosave can create draft stories in the disposable database.

Start `admin-vite` at `http://localhost:5174` with its Better Auth URL and admin
URL set to that origin. Keep provider credentials absent. The suite creates or
resets the single material keyed `visual-regression-oak`; never run it against
merchant or production data.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium
pnpm exec playwright test --config tooling/admin-visual/playwright.config.mjs
```

Use the repository's Node and pnpm pins. For an intentional UI change, generate
candidate screenshots with `--update-snapshots`, inspect every changed image at
both widths, then run the normal comparison again before committing. Match the
Linux Chromium environment used by CI. Do not widen pixel tolerances to hide a
layout regression. Failure reports can contain the test admin identity and test
data; use only the disposable account.

This is browser coverage for the table and checkbox. It does not establish
native behavior, specialized list/field migrations, Bunny delivery or complete
admin accessibility. Those remain separate acceptance work under #109.
