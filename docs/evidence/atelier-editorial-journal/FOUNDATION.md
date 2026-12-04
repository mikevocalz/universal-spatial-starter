# Journal verification

The Journal ships off. With `ATELIER_JOURNAL_READ` unset, Payload registers no Journal collections and `/blog`, `/blog/[slug]`, `/blog/author/[slug]` and `/blog/rss.xml` answer 404. Turning it on for a database with real data needs a versioned migration first; the checks below use schema push on a throwaway database.

## What runs where

- **Collections**: `blog-authors`, `blog-posts` and `blog-comments` in `packages/payload/src/blog/`.
- **Approve, then publish** (`editorial.ts`): `POST /blog-posts/:id/approve` stores a SHA-256 of the reader-visible fields of the latest revision (slug, title, deck, excerpt, language, author ids, sections). The `beforeChange` hook refuses to publish unless the content being published hashes to that value, so an edit after approval needs a new approval. Only admins approve or publish. Clients cannot set `publishedAt`, `contentModifiedAt` or `approvedFingerprint`: the hook overwrites them. `publishedAt` is set on the first publish and kept; `contentModifiedAt` is stamped on each later publish.
- **Writing help** (`ai-assist.ts`): `POST /blog-posts/:id/assist` with `{ "task": "excerpt" }` or `{ "task": "translate", "language": "es" }` returns a suggestion and saves nothing. Admin only. One request per click, at most 24,000 input characters and 2,048 output tokens, 30 s timeout. Key from `GOOGLE_API_KEY` or `GEMINI_API_KEY`, sent in the `x-goog-api-key` header. Model from `JOURNAL_AI_MODEL`, default `gemini-flash-lite-latest` (a new API key gets a 404 for `gemini-2.5-flash`). Without a key the endpoint answers 503 and makes no call.
- **Discussion** (`comments.ts`): `GET /blog-comments/thread/:slug` is public; `POST` needs a signed-in user and takes `{ text, parentId?, requestId }`. Depth comes from the stored parent (`comment-policy.ts`) and stops at two reply levels. Raw REST/GraphQL reads and creates are admin-only. Readers see a first name only. Hiding a comment hides its replies; `discussionLocked` on a story closes new comments. GIFs are refused until a Klipy key exists.
- **Storefront**: the article page server-renders the thread and a `BlogPosting` JSON-LD block (`seo.ts`, `<` escaped as `<`). Absolute URLs in JSON-LD and the RSS feed come from `ATELIER_SITE_ORIGIN`; without it JSON-LD omits URLs and RSS answers 404.

## Checks (2026-12-04)

| Check | Command | Kind | Result |
| --- | --- | --- | --- |
| Blog unit tests | `cd packages/payload && node --test src/blog/*.test.ts` | mocked provider, no DB | 19/19 pass |
| Editorial, reading and discussion on Postgres 18 | `JOURNAL_FIXTURE_DATABASE_URL=postgres://postgres@127.0.0.1:<port>/journal_fixture node packages/payload/src/blog/author-postgres.fixture.ts` | real Postgres, schema push | 4/4 sections pass |
| Gemini excerpt and Spanish translation | `runJournalAssist` against the live API with the project key | real provider | both returned valid, complete suggestions |
| Reading pages with JavaScript off | `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=… node tooling/test-journal-reading.cjs` | server-rendered components, synthetic data | pass |
| Route registry | `node --test packages/app/navigation/registry.test.ts`, `pnpm verify:routes` | static | 16/16 pass; registry matches |

The Postgres fixture covers: customers cannot read or edit author drafts; publishing fails before approval and again after an edit; client-supplied publication dates and approval hashes are discarded; a draft edit leaves the published story visible; republishing keeps the first publication date; anonymous posts get 401; spoofed `author` fields are rejected; a retried `requestId` returns the first comment; the third reply level is refused; the public thread carries no email, surname, role or request id; hidden comments take their replies with them; a locked story answers 423.

It does not cover the Payload admin UI, Better Auth sessions in a browser, or the Next app talking to Payload; those need the full stack and the migration.
