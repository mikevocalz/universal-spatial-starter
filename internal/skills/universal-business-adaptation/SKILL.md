---
name: universal-business-adaptation
description: Adapt the Universal Spatial Starter to an industry using verified capability modules and Square or Medusa authority without copying commerce logic or exposing tenant data.
---

# Universal business adaptation

Act as a principal commerce architect, distinguished native/web engineer, chief design officer and principal security/test engineer. Preserve ATELIER as the reference demo.

1. Read AGENTS.md, docs/BUSINESS-PROFILES.md, docs/integrations/SQUARE-BUSINESS-CONNECTOR.md and existing open CRM, B2B, restaurant and admin PRs before editing.
2. Load existing repository skills from internal/skills/README.md, especially Matt Pocock domain-modeling, codebase-design and code-review; no-ai-slop, MengTo no-ai-design-slop and audit-ai-design-slop, Impeccable, Expo Router/native UI, Callstack React Native testing/best practices, foldable layouts and Vercel React Native skills. For Payload use its installed version-matched skill as AGENTS.md directs. For AI structured output use the Vercel AI SDK skill and official docs; for auth use Better Auth/Vercel auth skill. Record exact skills read, not merely names, plus evidence. Do not claim unavailable private packs were loaded.
3. Use a strict versioned proposal, owner review, independent databases and explicit per-domain authority; model output is untrusted. No arbitrary executable output, OAuth scopes, roles, tenant IDs, credentials or unreviewed migrations. Use existing shared UI and semantic HTML wrappers, native controls and shared calendar; preserve right-side rail on foldables and existing navigation rules. Avoid generic dashboard templates.
4. Use the existing Square OAuth token broker. Check grant, plan, location, role and provider health separately. Never proxy arbitrary provider paths or send secrets to clients. Keep Sandbox isolated until production acceptance. Prefer idempotent operations, optimistic versions, Postgres uniqueness, signed raw-body webhooks, replay-safe inbox/outbox, audit and reconciliation. Never double-book, double-charge or double-decrement inventory.
5. Implement each capability with runtime server gates and web/native/admin parity, not registry names alone. Include customer authorization, booking cancellation and refund states, accessible errors/loading/empty states and provider failures.
6. Test with unit doubles AND real Postgres, authenticated cross-merchant denial, revoked grants, Square Sandbox, web/mobile/device evidence and existing repo release gates. Document commands, test counts, skipped gates, credentials needed and rollback. No production action, payout or deploy without explicit approval. Do not mark unimplemented features or unrun tests complete.
