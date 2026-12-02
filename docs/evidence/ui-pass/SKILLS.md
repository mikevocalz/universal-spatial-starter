# UI pass skills ledger

`skill · loaded from · applied to · artifact`, one row per skill per lane (spec, SKILLS block). Append; a lane never rewrites another lane's rows. A skill that could not be loaded is written "SKILL NOT AVAILABLE — followed documented practice from <link>".

| Lane | Skill | Loaded from | Applied to | Artifact |
|---|---|---|---|---|
| ui-w0 | no-ai-slop | Skill tool, `~/.claude/skills/no-ai-slop` (same text as `skills/no-ai-slop/SKILL.md`, upstream `000650b`) | Every file W0 wrote: `SOURCE.md` ×3, `.claude/agents/*.md`, SUBAGENTS §7, SKILLS §M.F, BASELINE, FINDINGS, CHECKLIST header, DECISIONS rows, `ui-w0.md`, commit messages, PR body | Same files |
| ui-w0 | atelier-designer-pro | Skill tool, `~/.claude/skills/atelier-designer-pro` (private pack, not copied) | Hard rules carried into the lane definitions (kit, tokens, no HTML kits in React Native, browser renders are not device evidence); sweep method (Playwright, 390 to 1440, light and dark) | `.claude/agents/ui-*.md`, `tooling/ui-sweep.mjs` |
| ui-w0 | product-decisions | Skill tool, `~/.claude/skills/product-decisions` | Nine W0 choices | `DECISIONS.md` rows dated 2026-12-02, lane ui-w0 |
| ui-w0 | ecc:checkpoint | Skill tool, everything-claude-code plugin | Named checkpoints at the baseline gate run and after the W0 commits (gate re-run compared with the baseline) | `BASELINE.md` "Results on the W0 branch" |
| ui-w0 | verification-before-completion | Skill tool, `~/.claude/skills/verification-before-completion` | Every status in BASELINE, FINDINGS and the report comes from a command run in this session, with its exit code | `BASELINE.md`, `FINDINGS.md` |
| ui-w0 | frontend-design | Skill tool, `frontend-design` plugin 1.1.1 (read only, as the brief says) | Nothing built; read for the critique bar the later lanes inherit | none |
| ui-w0 | systematic-debugging | Skill tool, `~/.claude/skills/systematic-debugging` | Root cause of the two red Storybook stories before any change: reproduced three times, traced to `ea41ae1c` and `8f702ae6` | `BASELINE.md` red-gate table; commit `fix(storybook): …` |
| ui-w0 | Meng To `no-ai-design-slop`, `audit-ai-design-slop`, `design-first-ui-prompting` and nine web-design skills | Vendored by this lane at `skills/mengto/` | Vendored only; W0 makes no UI edit | `skills/mengto/SOURCE.md` |
| ui-w0 | Taste Skill | Vendored by this lane at `skills/taste-skill/` | Vendored only; `TASTE.md` is the W1 tokens lane's output | `skills/taste-skill/SOURCE.md` |
| ui-w0 | Anthropic `algorithmic-art` | Vendored by this lane at `skills/anthropic/algorithmic-art/` | Vendored only; the motif family is W6 | `skills/anthropic/SOURCE.md` |
| ui-w0 | Anthropic `webapp-testing` | SKILL NOT AVAILABLE — followed documented practice from https://github.com/anthropics/skills/tree/main/skills/webapp-testing (Playwright against a running server, screenshots, wait for network idle) | BEFORE sweep | `tooling/ui-sweep.mjs`, `tooling/ui-sweep-storybook.mjs` |
