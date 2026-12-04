# Skill ledger — Atelier AI concierge (PR #152)

The architecture contract is in [docs/ATELIER_AI_CONCIERGE.md](../../ATELIER_AI_CONCIERGE.md). This ledger distinguishes resources actually read from skills assigned to subsequent implementation lanes. No live media, runtime, design or CI pass is claimed.

| Skill/resource | Loaded from | Applied to / artifact |
|---|---|---|
| Fishjam | `internal/skills/software-mansion/fishjam/SKILL.md` | Existing SDK seam and scoped media token requirements in the contract |
| Fishjam platform | `internal/skills/software-mansion/fishjam/references/platform/SKILL.md` | Room/peer/track domain model, backend-only management tokens, authorized conference design |
| Fishjam JS server SDK | `internal/skills/software-mansion/fishjam/references/js-server-sdk/SKILL.md` | Existing Node backend, audio agent versus custom video publishing gate |
| Fishjam Python server SDK | `internal/skills/software-mansion/fishjam/references/python-server-sdk/SKILL.md` | Proposed long-lived async worker, notifier reconnect, private relay |
| synthesia-interactive-avatar (hosted-room reference) | local skill, `references/hosted-room.md` | Worker and agent in `apps/concierge-avatar`; auth, cap and token rules |
| ecc:security-review | ECC plugin skill | Customer-only endpoint, server-only secrets, error hiding |
| Official Fishjam Gemini and MoQ docs; Synthesia Pipecat reference; Gemini Live session/tools docs | Official URLs in the contract | Media topology and language/session requirements; explicit unverified relay gate |

The repository AGENTS.md, vendored skill inventory and canonical SKILLS.md were read. Domain-modeling and no-ai-slop skill files were also consulted; independent review and complete skill artifacts remain pending. The pure admission/teardown policy and its unit tests have been committed; no claim is made that they are wired into endpoints or that the tests have executed.

## Pending skill lanes

Load the exact paths and upstream sources listed in the implementation contract and canonical registry before respective edits. Payload installed skill, Fishjam React/RN subskills, Gemini official coding-agent skill, Margelo API design, Expo native UI/router/animation, Callstack native testing/performance/agent-device, foldable layout, Web Designer Pro, MengTo/no-AI-design-slop, Impeccable, design/a11y, Mobbin, Kinetrell, TDD/CI and independent code/security review require the executing checkout or appropriate plugin bundle. Mark unavailable skills with the canonical fallback notation; do not claim execution. No restricted skill pack was copied.

Additional cost lever to validate: Fishjam's platform skill describes a lower-cost audio-only room type. Use it for dedicated voice-only sessions if current pricing and room-transition behavior permit; test explicit upgrade to video without losing conversation context or leaking rooms. Keep ordinary conference rooms for video and human consultations. No savings claim without account-specific verification.
