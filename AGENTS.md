# AI Agent

For any Payload-related work, reference the skill at `node_modules/payload/skills/payload/SKILL.md`.

## Notes for this repo

- The two lines above are the block Payload's AI tooling page gives for an existing project, copied as written: https://payloadcms.com/docs/v4/getting-started/ai-tooling.md (fetched 2026-11-28).
- `payload` 4.0.0-beta.12 is a dependency of `packages/payload`, and pnpm places it at `packages/payload/node_modules/payload`, not the root, so the skill is at `packages/payload/node_modules/payload/skills/payload/SKILL.md` (checked 2026-11-29). pnpm 12 lists `payload` under "Agent skills awaiting approval" after install; reading the file needs no approval.
- Use the `node_modules` copy, not the Payload Claude Code plugin: the plugin tracks Payload's `main` branch, and the page warns that enabling both puts two `payload` skills at different versions in scope.
- The other skill packs the starter was built with are vendored under [`internal/skills/`](internal/skills/README.md), each with its upstream source and licence. `internal/` is left out of release archives (`.gitattributes`), so a copy made with `git archive` lacks them; load a pack from the upstream repository named in that README instead.
- The Claude Code subagent definitions used to build the starter are in `internal/.claude/agents/`. Claude Code looks for project subagents in `.claude/agents/`, so a session started at the repository root does not load them. Copy one to `.claude/agents/` to use it.

## Atelier interface design

Use the project's design skills for every customer and staff interface change. Include Web Designer Pro, Mobbin references, the applicable UX and interaction guidance, and a dedicated copy pass. Check dropdown indicators, hit targets, authentication branding and media framing in their rendered states. Build on the shared UI and semantic components. Use Home, Search and Shop as the visual references across web and native. Review the actual screens at phone and desktop widths, including loading, empty, success and error states relevant to the change.
