# AI Agent

For any Payload-related work, reference the skill at `node_modules/payload/skills/payload/SKILL.md`.

## Notes for this repo

- The two lines above are the block Payload's AI tooling page gives for an existing project, copied as written: https://payloadcms.com/docs/v4/getting-started/ai-tooling.md (fetched 2026-11-28).
- `payload` is not installed yet, so that path does not exist. W4 adds `payload` (ADR [0010](docs/adr/0010-payload-and-auth-versions.md)). `.npmrc` sets `node-linker=hoisted`, so the package should land at the root `node_modules/payload`. W4 confirms `node_modules/payload/skills/payload/SKILL.md` exists after install, and corrects the path here if pnpm places `payload` elsewhere.
- Use the `node_modules` copy, not the Payload Claude Code plugin: the plugin tracks Payload's `main` branch, and the page warns that enabling both puts two `payload` skills at different versions in scope.
- The other skill packs load by path from [`skills/`](skills/README.md). Which lane loads which skill is in [`docs/spec/prompts/SKILLS.md`](docs/spec/prompts/SKILLS.md).
