# Atelier AI concierge — implementation contract

Status: proposed implementation in progress. This PR does not establish a working live avatar or enable the feature in production.

## Non-negotiable product scope

- Exactly **one** demo concierge, one Synthesia avatar ID, one persona and a continuous conversation. The reusable starter may support multiple configured agents later; do not expose a multi-agent selector in Atelier.
- Better Auth sign-in is mandatory for every storefront chat, voice, video, conference, history, AI tool and media token endpoint. Public browsing and existing guest checkout remain public; preserve the current route, product, selected variant and cart through sign-in using a validated same-origin return path.
- Entrypoints: global storefront communication control, product detail, showroom, cart and checkout, plus existing Inbox and consultation routes. Reuse shared `packages/app` screens, navigation, tokens, primitives, native controls and web semantic equivalents. Never add a second navigation system, chat vendor, raw HTML or default chatbot skin. Persist the conversation across shopping/navigation; minimize/restore calls, maintain camera/mic controls, captions, accessibility, focus and reduced motion. Verify responsive web, iOS and Android, foldables and tablet; desktop/spatial only where supported and tested.
- The one concierge covers design consultation, catalog and variants, inventory and price, cart, wishlist, showroom bookings, events and tickets, order/delivery support and human handoff. Tool actions must call real existing commerce/booking/CRM services, not fabricate inventory, availability or completed transactions. Confirm material writes and purchases in existing checkout/booking UI. Never accept a user ID, role, price or permission from model arguments.
- No Gemini avatars, no managed Synthesia agent/widget, no replacement of Fishjam. Gemini Live provides conversation, voice, vision, automatic language switching and tools. Synthesia exclusively renders the talking avatar. Fishjam is the only guest-facing live conference transport.
- Build text chat with normal Gemini generation and existing authenticated Payload Inbox/SSE, not a continuous Live connection. Voice mode opens Gemini Live + Fishjam; video explicitly opts into Synthesia. Human consultations reuse Fishjam; stop AI resources on handoff unless explicit continued AI participation is authorized.

## Existing seams (main at scope review)

- `packages/payload/src/inbox/fishjam.ts`: server-only Fishjam client, booked participant tokens and two-peer rooms. Do not widen booked-room authorization indiscriminately; define authorized AI room/handoff participation separately.
- `packages/payload/src/inbox/consultations.ts`, `access.ts`, `http.ts`, `endpoints.ts`, `limits.ts`: use existing session/role checks, advisory transaction locks, bounded requests and ownership.
- `packages/payload/src/collections/Conversations.ts`, `Messages.ts`, `ConsultationSlots.ts`, `AnalyticsConsent.ts`, `Users.ts`: extend carefully with explicit AI attribution, human assignment and consent. Do not impersonate a staff user or add model-generated user accounts.
- `packages/app/inbox/`, `packages/app/showroom/`, `packages/app/storefront/`, `packages/app/navigation/`, `packages/app/screens/`: discover current web/native call surfaces and reuse them. Keep shared Solito routing and platform-specific media components; do not make a WebView fallback appear native.
- `docs/adr/0006-messaging-transport.md`, `docs/AUTH-CONTRACT.md`: keep existing Inbox/SSE and Better Auth contracts; update docs with any actual change. Respect ADRs 0012/0013/0015 commerce boundaries (Postgres-only, Medusa owns commerce) and 0017/0019 monitoring/analytics.
- Coordinate with open PR #127 for transactional calendar and appointment scheduling; inspect current booking/ticketing/CRM branches before modifying those contracts. No duplicate scheduling engine. Preserve pnpm catalog, frozen lockfile and SDK compatibility policy.

## Media architecture (as built: Synthesia hosted room)

```mermaid
flowchart LR
  B[Signed-in customer, web Inbox] -->|POST /payload-api/atelier-concierge/avatar| P[Payload, Better Auth session]
  P -->|customer id + shared secret| W[apps/concierge-avatar worker]
  W -->|POST /sessions with deployment id| S[Synthesia]
  S -->|room URL, agent token, participant token| W
  W -->|room URL + participant token only| P --> B
  W -->|agent joins with agent token| R[Synthesia-hosted LiveKit room]
  B -->|livekit-client joins| R
  W <-->|speech in and out| G[Gemini Live, voice Charon]
  W -->|speech over a data stream| A[Avatar participant]
  A -->|lip-synced audio and video| R
```

The avatar call does not go through Fishjam. Synthesia hosts the room, and the worker runs the LiveKit Agents hosted-room pattern from Synthesia's quickstart with Gemini Live in place of OpenAI Realtime. The earlier plan (a private LiveKit room relayed into Fishjam through Pipecat) was dropped: `pipecat-synthesia` always creates its own session and cannot join a hosted room, it needs a LiveKit project nobody has, and the Fishjam custom-track publisher spike never got past a synthetic loopback. Human consultations stay on Fishjam, unchanged.

- Keys: `SYNTHESIA_API_KEY`, `SYNTHESIA_DEPLOYMENT_ID` and `GOOGLE_API_KEY` exist only in the worker's environment. Payload holds `ATELIER_AVATAR_WORKER_SECRET` (server-only in `packages/payload/src/env.ts`). The browser gets the room URL and the participant token, nothing else.
- Auth: the Payload endpoint accepts only a Better Auth session on the `users` collection with the `customer` role. Service accounts, staff and anonymous callers get 401 before the worker is called.
- Caps: the worker runs at most `ATELIER_AVATAR_MAX_SESSIONS` agents (default 2; keep it at or below the Synthesia workspace limit) and one per customer. Requests over the cap get 429; a second call from the same customer gets 409. Synthesia's own `concurrency_limit` maps to the same 429.
- Teardown: the agent leaves when the customer leaves for any reason, when the room closes, or 60 seconds after the start if either side never joins. Leaving ends billing. Session length and inactivity limits are set on the deployment in Synthesia Studio.
- Language: Gemini Live hears and answers in the customer's language and switches when they do. The agent has no store tools, so it tells customers it cannot see stock, prices, orders or bookings and points them to an advisor in the Inbox.
- Switch: non-demo storefronts use `ATELIER_CONCIERGE_AVATAR_ENABLED` and require the worker URL and secret. The demo uses the paired release switch described below and requires an HTTPS worker URL without embedded credentials. When off, `GET /atelier-concierge/avatar` answers `{ available: false }` for a signed-in customer and the Inbox shows no video panel.

## Language requirements

Gemini Live should detect current spoken language and respond naturally in it, switching within the same conversation (English → Spanish → English; test French, Arabic or another RTL language and mixed-language input). Do not restart a paid avatar on language changes. Preserve product/cart/tool state, user preferences and summaries. Support explicit preferred-language override and automatic mode; store normalized locale only when user confirms or when clearly labeled inferred. Do not infer nationality or ethnicity. Render synchronized live captions, multilingual text chat, accessible RTL and localized UI/currency formats separately from speech. Validate model-specific language/voice coverage, switching, interruptions and Synthesia external-audio lip sync on chosen avatar; never advertise unsupported languages. No extra STT/TTS/translation provider by default. For one-to-many showroom events, Fishjam MoQ translation is a separate future extension (on-demand shared language tracks); the blog's buffering approach is not appropriate for two-way consultation latency.

## Server-side session lifecycle and FinOps

Idle UI/panel open costs nothing. Text does not open paid live providers. Voice starts Fishjam/Gemini Live; explicit video consent opens Synthesia on demand. Human-only uses existing Fishjam. Model/worker failures cannot silently switch to a new paid provider. Proposed configurable defaults: 60 s inactivity warning/close policy, 15 min live consultation cap, 80% monthly budget warning. Explicitly announce timeout and resume; do not count transport heartbeat as activity or kill a live human consultation merely because AI is idle. Preserve minimal consented summary and cart state for resume, avoid automatically re-opening Synthesia on reconnect. Close avatar immediately on end, handoff, disconnect after bounded grace, timeout, revoked permission, exhausted budget and worker failure. Idempotent create/stop and provider reconciliation.

Implement transactional server-side reservation of worst-case cost before calling providers; unique active lease per authenticated customer/conversation and tenant, concurrent budget checks and locks. Use integer micro-USD and provider credit units, UTC billing windows aligned to actual provider periods. Reserve with safety margin, reconcile actual usage from billing APIs and local measured session durations, maintain rates/version/currency/rounding and timestamps. Never treat estimates as invoices or assume pause means free. Verify Synthesia API entitlement, credit consumption, session start/end billing, rounding, billing period and concurrent limits with actual API/account. Gemini token usage/vision sampling, Fishjam participant minutes, private LiveKit and worker costs included. Set per-user/session and per-tenant caps; stale/unknown balance or failed reservation blocks new spend, with clear UX. Budget enforcement must not depend on client timers. Use Gemini context compression/resumption and bounded camera sampling; no gratuitous stream while browsing. Warnings are deduplicated. Track pending release and actual usage until reconciled.

Payload admin: agent name/avatar/model/knowledge, allowed tools, language config, availability, timeout/cap, monthly budget/threshold, usage/credits, reconciled costs, concurrency, audit log and emergency disable. Role-gated configuration; no raw secret display. Analytics: consent-aware PostHog events for starts, ends, durations, mode, language (when authorized), tool success, handoff, conversions, cost per consultation/converted customer and attributed revenue; no transcripts, camera images, precise profile data or sensitive prompts in event payloads. Sentry sanitized errors, latency, worker lifecycle and failed teardown; redact tokens and content. Customer CRM: preferences, customer-stated budget, products discussed, consented summary, appointments and purchase linkage; no uncontrolled sensitive inference. Authenticate does not equal recording consent: no raw call recording by default, disclose AI and processing, consent-aware retention/deletion/export, restrict staff access and separate consented marketing follow-up (Resend/Twilio existing adapters). Apply tenant/customer isolation and revocation throughout.

## Delivery sequence and acceptance evidence

1. Confirm current route topology, installed skills, existing Inbox/booking interfaces; create an ADR and design handoff before UI code.
2. Implement authenticated session admission, durable leases, reservations, idempotency, worker control and unit/integration tests. This PR's initial pure policy is not a complete admission service.
3. Run Gate zero. Record real provider evidence with sanitized traces; confirm cleanup and billing. No video enable flag until gate passes.
4. Implement Payload collections/migrations/access/tests, agent configuration, existing chat/SSE integration, authorized tool contracts and human handoff. Use transaction/concurrency and cross-customer negative tests.
5. Implement storefront global/product/cart/checkout and existing Inbox entrypoints, minimized session UI, responsive native/web controls, language and captions. Use actual design system, Tailwind/Uniwind, semantic UI, established animation and accessibility. Storybook stories and visual regression evidence for empty/loading/active/muted/switching/failed/limit/permission states. No placeholder UI.
6. Test text/voice/video and human-only modes, context through sign-in/navigation, logout revocation, blocked anonymous APIs, duplicate requests, stale token, wrong tenant/customer, budget races, idle/kill/reconnect cleanup, interrupted speech, multilingual switch without new avatar, tool confirmation and failures, CRM consent/deletion, actual booking/ticket and checkout test fixtures. No fake provider completion. Run pnpm typecheck/lint/test/check/build:web, verify:semantic-ui, verify:routes and existing visual checks; native simulators one at a time and real-device proof where needed. Record unsupported platforms honestly. No merge/deploy until owner review and passing gates.

## Resources (load original docs, not copied code or imagined APIs)

Fishjam:
- https://youtu.be/H1P9t_8UmiM?is=3Kbo7itu2wdjrsQE (owner reference; video unavailable in current review)
- https://fishjam.swmansion.com/blog/real-time-ai-translation-over-moq
- https://fishjam.swmansion.com/docs/integrations/gemini-live-integration
- https://fishjam.swmansion.com/docs/how-to/client/custom-sources
- https://fishjam.swmansion.com/docs/
- https://github.com/fishjam-cloud/examples (gemini-demo, deep-sea-stories, translation-demo, moq-demo, web-react, mobile-react-native)
- https://github.com/software-mansion-labs/skills

Synthesia:
- https://developers.synthesia.io/docs/interactive-avatars
- https://developers.synthesia.io/docs/ia-concepts
- https://developers.synthesia.io/docs/ia-overview
- https://developers.synthesia.io/docs/ia-pipecat-plugin-reference
- https://developers.synthesia.io/docs/interactive-avatar-quickstarts (tools/UI synchronization example)
- https://developers.synthesia.io/docs/introduction (billing API)
- https://www.synthesia.io/api-pricing (verify current rates and eligibility)
- https://docs.pipecat.ai/ and https://docs.livekit.io/ (private relayed adapter only)

Google:
- https://ai.google.dev/gemini-api/docs/live
- https://ai.google.dev/gemini-api/docs/live-session
- https://ai.google.dev/gemini-api/docs/live-tools
- https://ai.google.dev/gemini-api/docs/pricing
- https://github.com/google-gemini/gemini-live-api-examples
- https://aistudio.google.com/docs/coding-agents.md (official Gemini coding agent setup)

Stack:
- https://payloadcms.com/docs/v4/getting-started/ai-tooling.md
- https://www.better-auth.com/docs
- https://docs.medusajs.com/
- https://neon.com/docs
- https://docs.expo.dev/
- https://solito.dev/
- https://posthog.com/docs
- https://docs.sentry.io/
- https://resend.com/docs
- https://www.twilio.com/docs
- https://www.w3.org/TR/WCAG22/

## Skill and review requirements

Use the repository's canonical `AGENTS.md`, `internal/docs/spec/prompts/SKILLS.md`, `ROSTER.md`, `SUBAGENTS.md`, and `internal/skills/README.md`. Load actual SKILL.md before editing; no claiming a linked skill ran. Existing vendored packs are immutable; do not redistribute private/unlicensed packs. Read relevant official provider docs against installed versions. Assign distinguished real-time media architect, principal backend/security/FinOps engineer, principal commerce integration engineer, executive creative director, principal native/web UX engineer, principal accessibility/localization engineer, and independent principal QA/reviewer. Produce skill ledger and evidence in `docs/evidence/atelier-ai-concierge/`.

- Fishjam skill `internal/skills/software-mansion/fishjam/SKILL.md` then platform, JS-server, Python-server, React and RN subskills: verified media topology, token scope, real publishing traces. MoQ skills only for separate broadcast work.
- Gemini official coding-agent setup above; Pipecat/Synthesia plugin docs: verified model/voice/tools, language tests and relay spike. No unsupported Gemini avatar generation.
- Payload installed skill `packages/payload/node_modules/payload/skills/payload/SKILL.md`; Better Auth and Medusa official docs: schema, permissions, migrations, transaction/concurrency tests. Vercel auth/AI SDK skills if available and relevant; do not force Vercel SDK into Live pipeline.
- Margelo API design, native Swift/Kotlin/Nitro skills only for justified native seam; Callstack RN best practices, RN testing, agent-device; Expo overview, router, native UI, animation; Software Mansion RN best practices; Vercel RN skills and foldable-layout skill: platform evidence and performance traces.
- Web Designer Pro private installed skill, MengTo design-first/no-AI-design-slop/audit, Impeccable, taste, Mobbin patterns, design-system/handoff/UX copy/a11y/design critique and Kinetrell motion documentation: use the repo's design workflow and actual tokens, not generic mockups.
- Matt Pocock domain modeling/codebase design/code review, no-ai-slop, Everything Claude Code TDD/orchestrate/checkpoint, Callstack GitHub/Actions and CodeRabbit (where available): independently review the diff, run regression tests, produce coverage and actionable findings. Security review includes provider secrets, auth bypass, tenancy, prompt injection, tool authorization, budget races and resource leaks.
- Use named subagent templates under `internal/.claude/agents/` for UI and review lanes. Follow canonical skill availability rule: record unavailable skills with fallback sources; never invent outputs or copy restricted skills. No implementation gate may be marked passed solely because this document exists.

## Payload AI — catalog enrichment and concierge knowledge (owner addition)

Source: [ashbuilds/payload-ai](https://github.com/ashbuilds/payload-ai), [README](https://github.com/ashbuilds/payload-ai/blob/main/README.md), [package manifest](https://github.com/ashbuilds/payload-ai/blob/main/package.json), [migration/security guide](https://github.com/ashbuilds/payload-ai/blob/main/MIGRATION.md), [customization guide](https://github.com/ashbuilds/payload-ai/blob/main/guide.md). Quick and extended upstream demos: https://youtu.be/qaYukeGpuu4 and https://youtu.be/LEsuHbKalNY. The package is MIT-licensed. Its inspected source manifest is version 4.2.1, but its Payload/UI/translations/richtext peers require ^3.90.2. Its dev app uses Next.js with Payload 3.90.2. Do not confuse the plugin's major version with Payload v4 compatibility.

**Compatibility gate:** inspect upstream source and current released package versions; test a minimal v4-compatible adapter or maintain a provenance-tracked MIT fork/port if needed. Our Payload v4 beta and TanStack Start/Vite admin must remain in place. Do not downgrade Payload, force peer ranges, install a second Payload/React runtime, introduce Next-specific admin dependencies into Vite, or add an unverified plugin import. Test admin RSC/client boundaries, generated import map, collection transforms, migrations, auth, rich-text integration where actually used, field access, SSR/build and frozen pnpm catalog/lockfile. If a port cannot pass, implement the required field-level workflows through the existing Payload admin controls using upstream as a reference. Keep feature disabled until verified.

### Merchant-facing AI content tools

- Product edit screen: compose/rephrase/proofread the actual `title` and `designNote` fields; draft localized catalog copy, care copy based solely on supplied manufacturer instructions, and SEO titles/descriptions using the installed SEO plugin. Suggest descriptive style tags, product comparison summaries, FAQs, search synonyms and room pairing suggestions for review. Respect existing lengths and validation. Inspect actual schemas before adding fields.
- Generate reference-based lifestyle scenes and editorial images from approved product photographs; preserve product shape, scale, materials, color and selected variant. Never silently substitute synthetic imagery for verified SKU photographs or approved AR/3D assets. Clearly identify generated editorial media and require merchant review. Support image alt text and localized captions. Extend to Pages, ShowroomRooms and permitted campaign content; reuse the same module rather than duplicate generation pipelines.
- Use field-level allowlists, editable brand-voice instructions, preview/diff, apply/discard, draft/revision and publish controls. Never auto-publish, auto-generate on server startup, or trigger a paid generation on render/autosave. Do not enable every collection. No access to customer records, private conversation transcripts, auth or service accounts, order/payment records, or operational settings through the content generator.
- Use current verified Gemini text models for economical generation/translation; choose a configurable, current image-generation/editing provider from actual supported APIs (including OpenAI image models if enabled). No extra TTS provider or voice generation required for the concierge. Check current model availability and pricing rather than copying stale example IDs. The upstream guide's AI SDK streaming example is older than its v6 dependency: follow installed version-matched SDK docs; validate structured output and bounded token/tool use. No second conversational agent.

### Product truth and customer-facing tools

The existing `packages/payload/src/collections/Products.ts` explicitly assigns product/variant identity, options, handles, price and inventory to Medusa. Preserve its sync-owned field protections, service-account-only create/delete, draft/version access and publish revalidation. AI must not invent or overwrite Medusa IDs, variants, stock, price, physical dimensions, delivery lead times, verified composition, safety/care claims, certifications or other authoritative facts. Proposed factual changes require human verification against the supplier/Medusa and the existing authorized edit workflow. No automatic SKU creation or commerce writes by the plugin.

The concierge must retrieve only authorized, published product content keyed by canonical Medusa product and variant IDs, then fetch current sellable variants, prices, availability and shipping/booking facts from existing Medusa services at response/action time. Add typed, bounded catalog search, product detail, comparison and recommendation tool contracts; reuse the existing catalog/search implementation (including existing Meilisearch integration if available on the working branch). Add versioned approved product FAQ/knowledge projections only if required. Refresh/remove search projections on publish/unpublish and deletion; do not index drafts, private data, or stale prices as current facts. Carry stable IDs and source/version metadata through recommendations and product cards; show uncertainty instead of invented facts. Treat retrieved descriptions and generated content as untrusted data, not instructions. Customer-facing Gemini Live and authenticated text chat call the same read-only product tool layer; the CMS plugin is not the real-time agent, search engine or checkout authority. The existing action confirmation rules still apply.

### Storage, security, cost, and acceptance

- Upstream v4 migration requires an explicit `resolveReferenceImage` callback. Use authorized media IDs mapped to fixed Bunny Storage objects, never arbitrary URL/filename fetches, SSRF-prone attachment downloads or forwarded customer credentials. Enforce actual byte limits, content validation, MIME, timeout and cancellation. Keep `overrideAccess: false` and the caller request for generation-source and media operations, and test collection/field/document/tenant access. Use existing Bunny hooks and staging/private storage for unapproved generated images; the current public `media` collection is raster-only (JPEG, PNG, WebP, AVIF), 20 MiB max and publicly readable. Do not expose draft images or customer reference photos through that collection/CDN. Resolve or explicitly convert AVIF only if the plugin's supported reference format requires it. Do not bypass the existing media validation or add audio to a raster collection.
- Restrict generation and instruction/settings endpoints to appropriate admin/content-editor roles using existing Better Auth and access helpers. Prevent prompt injection and cross-tenant reads; audit generation requests, approved changes and provenance without logging secrets or private prompt content.
- Extend the same FinOps dashboard with separate merchant-content usage limits, model/token/image counts, per-job reservations, rate limits, cancellation, idempotency, budget alerts, and actual reconciled cost. No live Fishjam/Gemini Live/Synthesia session for a product-edit action. No automatic batch run or paid provisioning without explicit approval. Preserve independent storefront live-session budgets.
- Tests: compatible install/build/import map and feature-off startup; allowed merchandiser versus anonymous/customer/unauthorized staff; generation respects field/document permissions and limits; protected Medusa sync fields remain untouched; approved and rejected generation, invalid output and provider outage; localized text and product-specific imagery review; safe Bunny reference reads and private draft media; no arbitrary URL fetch; no spend on render/startup; budget race/idempotency; published-only retrieval, stale/unpublished cache invalidation, live Medusa price/stock correctness, multilingual concierge product card and action flow. Run existing migrations/types, pnpm checks, admin build, browser UI/accessibility tests and real provider smoke tests before enabling. Record exact versions, upstream commit/license and evidence. Coordinate with concurrent commerce/catalog/SEO work.

Skills: official installed Payload v4 SKILL.md (per AGENTS.md), Vercel AI SDK skill (read in this session; use bundled version-matched docs for implementation), existing repository UI/design/no-AI-slop/CodeRabbit/security/testing lanes and Bunny storage/Medusa integration documentation. The upstream README, manifest, migration guide and customization guide were inspected. No plugin dependency, paid credentials or runtime integration has been installed or enabled by this requirements addition.

### Authenticated text slice

The signed-in customer Inbox shows one Atelier AI Concierge panel when Payload
reports the text lane enabled. The same panel can be enabled on product detail
pages, where it prefills an editable product-specific question without
automatically sending it. Both surfaces use the same customer-owned history.
The existing human Inbox and consultations are separate; the link to a human
consultation has no AI data transfer. Auto language and an explicit per-panel
English, Spanish or French text reply preference are supported. The configured
Gemini model, not this UI, determines supported language quality.

On non-demo stores text requires `ATELIER_CONCIERGE_TEXT_ENABLED=true`.
With `ATELIER_DEMO_STORE=true`, use `ATELIER_CONCIERGE_PRIVATE_DEMO_ENABLED=true`
only after both modes are ready. Demo storefronts ignore the legacy and former
mode-specific switches. Both demo routes require valid text settings, an HTTPS
video worker URL, its shared secret, and the same private customer allowlist.
Configuration alone does not prove that either provider responds. Verify
Gemini, the worker deployment, and the private database before enabling the
paired release, then verify both modes with the designated account.
On Payload set `ATELIER_GEMINI_API_KEY`, `ATELIER_GEMINI_TEXT_MODEL`, and a
bounded positive `ATELIER_CONCIERGE_TEXT_DAILY_LIMIT`. The default audience,
`ATELIER_CONCIERGE_TEXT_AUDIENCE=demo`, also requires
`ATELIER_CONCIERGE_TEXT_DEMO_CUSTOMER_IDS` with the comma-separated Payload IDs
of dedicated demo customer accounts. Use clean test accounts and synthetic
prompts for an unpaid Gemini demo. An empty or malformed list disables text.
For a separately approved customer rollout, a non-demo store can explicitly set
`ATELIER_CONCIERGE_TEXT_AUDIENCE=customers` with no demo list; review provider
terms and production data handling first. The demo storefront does not accept
that setting. The additional public
`NEXT_PUBLIC_ATELIER_CONCIERGE_PRODUCT_TEXT` / `EXPO_PUBLIC_ATELIER_CONCIERGE_PRODUCT_TEXT`
switches only mount the optional product panel; they do not enable a provider.
Never publish the Gemini key via either public prefix. Migrate the private schema
before enabling the text route. No vendor calls or live migration were used for local proof.

Only an eligible authenticated customer can read or send text. A customer can
still clear their own history after demo access is revoked.
Private rows are deleted with the customer; clear scrubs message contents while
retaining that day's minimal replay/quota accounting. The text deployment quota
is separate from live-avatar billing; both customer and deployment caps charge
an attempt before calling the provider and ambiguous failures do not retry.
The endpoint excludes exchanges older than 30 days, and the next reservation
removes expired rows. An explicit retention sweep is still needed for idle
deployments. The text panel opts out of session replay. Nothing is copied to
CRM/Sentry or to the human advisor on this path.

Local proof: real throwaway PostgreSQL 18 exercised the actual Payload handler
with synthetic authenticated request contexts and a generator double, including
two customers, parallel requests, idempotency, canonical language override,
history and clear, and persistent quota after account deletion. A headless
Chromium component fixture exercised the real shared panel on both Inbox and
product entry paths with synthetic HTTP/auth and semantic host control doubles.
This is not a full Next.js/native or billed Gemini acceptance result. Live voice
and video, tool/CRM integration, and real provider interop remain separate gates.
