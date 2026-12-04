# Journal foundation verification

This is a draft implementation slice, not a Journal launch. There are no public route entries, app navigation updates, paid services or production writes in this slice.

- Payload v4 beta.12 local installed skill: collection access, draft versions, and Local API explicit access controls informed the isolated author collection and scratch Postgres fixture.
- Author records intentionally model public person/organization attribution without any login/profile fields. Payload does still maintain its own private audit relationships. No raw author access for customers.
- Test policy and projections: `node --test packages/payload/src/blog/*.test.ts`.
- Test author storage: create a disposable local Postgres database called `journal_fixture`; set `JOURNAL_FIXTURE_DATABASE_URL` for `node packages/payload/src/blog/author-postgres.fixture.ts`. It creates synthetic accounts and verifies drafts cannot be read or edited by a customer; it is not a Better Auth/admin-browser test and must never target a shared database.
- Test readings: `node tooling/test-journal-reading.cjs` with the workspace's React/Web/Expo HTML packages, esbuild and Playwright available to the script. The harness serves the actual semantic reading components plus synthetic CMS projection via a loopback server and tests index → article → author with JavaScript off. It proves browse HTML and links, not real Next routing, authored design/visual evidence or CMS connectivity.
- Outstanding: app model registration/import map and migrations; persisted article/how-to schemas, reviews, scheduling/restore/audit; Lexical/custom blocks and storefront routes/SEO/cache/search/navigation; authorized AI and Klipy integration, discussion/moderation APIs and end-to-end admin/storefront tests.

## Opt-in Next reading lane

The actual Next app contains the three reading routes. On every normal build the environment gate is unset, the routes answer not found, and Payload does not register any Journal collection or attempt a connection for these pages. For disposable development only, use `ATELIER_JOURNAL_READ=1` with the existing local-only Payload push setup. Real production enablement requires migrations and approval, review, unpublish invalidation, and browser validation in the full app. No navigation links are exposed before that.

The public loaders take no customer cookies or drafts, query only published versions with an explicit publication-time cutoff, and project allowlisted article/author fields. The scratch Postgres harness seeds a synthetic published snapshot through fixture SQL only; the article's actual CMS write hook does not permit publishing. The article body is bounded plain structured sections, not the eventual Lexical integration. The short Next cache is acceptable for fixture testing, not a substitute for immediate unpublish invalidation.
