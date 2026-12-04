# Journal foundation verification

This is a draft implementation slice, not a Journal launch. There are no public route entries, app navigation updates, paid services or production writes in this slice.

- Payload v4 beta.12 local installed skill: collection access, draft versions, and Local API explicit access controls informed the isolated author collection and scratch Postgres fixture.
- Author records intentionally model public person/organization attribution without any login/profile fields. Payload does still maintain its own private audit relationships. No raw author access for customers.
- Test policy and projections: `node --test packages/payload/src/blog/*.test.ts`.
- Test author storage: create a disposable local Postgres database called `journal_fixture`; set `JOURNAL_FIXTURE_DATABASE_URL` for `node packages/payload/src/blog/author-postgres.fixture.ts`. It creates synthetic accounts and verifies drafts cannot be read or edited by a customer; it is not a Better Auth/admin-browser test and must never target a shared database.
- Test readings: `node tooling/test-journal-reading.cjs` with the workspace's React/Web/Expo HTML packages, esbuild and Playwright available to the script. The harness serves the actual semantic reading components plus synthetic CMS projection via a loopback server and tests index → article → author with JavaScript off. It proves browse HTML and links, not real Next routing, authored design/visual evidence or CMS connectivity.
- Outstanding: app model registration/import map and migrations; persisted article/how-to schemas, reviews, scheduling/restore/audit; Lexical/custom blocks and storefront routes/SEO/cache/search/navigation; authorized AI and Klipy integration, discussion/moderation APIs and end-to-end admin/storefront tests.
