# Skills ledger: M2 (one identity)

| Skill or server | Ran | Produced |
| --- | --- | --- |
| `better-auth-best-practices` | Yes | Read the installed Better Auth 1.7.29 setup (`packages/payload/src/auth/options.ts`) before touching it. The only change is the `name` claim in the jwt plugin's `definePayload`. |
| `better-auth-security-best-practices` | Yes | The verifier accepts EdDSA only, pins issuer and audience, and caps the lifetime. Sessions are not lengthened anywhere: the Medusa token ends with the Better Auth token. |
| `payload` | Yes | `medusaCustomerId` is closed to REST writes at field level; the link endpoint writes with `overrideAccess` only after the owner is proven, passing `req`. The migration comes from `payload migrate:create`. |
| `product-decisions` | Yes | The nine decisions in [DECISIONS.md](DECISIONS.md), including the bag-ownership DEFER with the M5 condition. |
| `backend-patterns` | Yes | One exchange path, fail-closed guards in `apps/medusa/src/api/identity-guards.ts`, one lock for customer creation. |
| `no-ai-slop` | Yes | A pass over DECISIONS.md, EVIDENCE.md, the commit messages and the PR body. |
| `verification-before-completion` | Yes | Every PASS in [EVIDENCE.md](EVIDENCE.md) comes from a command run on this branch, with its log path. |
| `ecc:security-reviewer` (subagent) | Yes | A review of the diff before the PR left draft. Findings and fixes are in EVIDENCE.md. |
| Medusa docs MCP | Not connected | Not connected in this session. Medusa APIs are cited from the installed 2.23.1 source by path, and from the docs pages P3-0 AUDIT.md already cites. |
| Design and UX skills | Not run | M2 adds no screen. |
