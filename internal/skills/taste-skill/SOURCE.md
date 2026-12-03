# Source

- Upstream: https://github.com/Leonxlnx/taste-skill
- Commit: `952435f63acece7d2fcb4b4d3c1786c1c43603e0` (HEAD on 2026-12-02, checked with `git ls-remote`)
- Vendored: 2026-12-02, copied from a fresh clone of upstream at that commit.
- Subpaths: `skills/taste-skill/` (`SKILL.md` "tasteskill 2.5.1", install name `design-taste-frontend`; `references/`, `library/`, `scripts/`), `LICENSE`
- Licence: MIT, upstream `LICENSE` copied.

Not copied:

- `skills/taste-skill/assets/` (37 MB, 1,594 files): the static HTML/CSS starter kit, hero layouts, UI fragments and stock photos the skill pastes into plain HTML builds. ATELIER builds every screen from `@acme/ui` and `packages/ui/html`, so the kit cannot be used here, and the repo carries no hand-written HTML (owner order, 2026-12-02). Browse it at `https://github.com/Leonxlnx/taste-skill/tree/952435f/skills/taste-skill/assets`.
- `scripts/fx-lab.template.html` and `scripts/fx-gallery.template.html`, for the same reason.

The `scripts/*.mjs` files that read from `assets/` (`start.mjs`, `gate.mjs` and others) therefore do not run from this copy. The ATELIER pass uses the skill's written method (`SKILL.md`, `references/`) and its dial settings; see `internal/docs/design/ui-pass/TASTE.md` once W1 writes it.

The `hooks.Stop` entry in the `SKILL.md` frontmatter only fires when the skill is installed under `.claude/skills/` or a plugin root. Loaded by path from `skills/taste-skill/SKILL.md`, it does nothing.
