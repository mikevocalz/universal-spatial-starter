# AI Agent

For any Payload-related work, reference the skill at `node_modules/payload/skills/payload/SKILL.md`.

## Notes for this repo

- The two lines above are the block Payload's AI tooling page gives for an existing project, copied as written: https://payloadcms.com/docs/v4/getting-started/ai-tooling.md (fetched 2026-11-28).
- W4 installed `payload` 4.0.0-beta.12 as a dependency of `packages/payload`, and pnpm places it at `packages/payload/node_modules/payload`, not the root, so the skill is at `packages/payload/node_modules/payload/skills/payload/SKILL.md` (checked 2026-11-29). pnpm 12 lists `payload` under "Agent skills awaiting approval" after install; reading the file needs no approval.
- Use the `node_modules` copy, not the Payload Claude Code plugin: the plugin tracks Payload's `main` branch, and the page warns that enabling both puts two `payload` skills at different versions in scope.
- The other skill packs load by path from [`skills/`](skills/README.md). Which lane loads which skill is in [`docs/spec/prompts/SKILLS.md`](docs/spec/prompts/SKILLS.md).
