# Source

- Upstream: https://github.com/anthropics/skills
- Commit: `6e83444ffacecd38b93d1be8381967de84a427f6` (HEAD on 2026-12-02, checked with `git ls-remote`)
- Vendored: 2026-12-02, copied from a fresh clone of upstream at that commit.
- Subpaths: `skills/algorithmic-art/` (`SKILL.md`, `LICENSE.txt`, `templates/generator_template.js`), landing at `internal/skills/anthropic/algorithmic-art/`
- Licence: Apache-2.0, upstream `skills/algorithmic-art/LICENSE.txt` copied.

Not copied: `templates/viewer.html`. The skill's STEP 0 reads it as the starting point for a p5.js artifact. The repo carries no hand-written HTML (owner order, 2026-12-02), and ATELIER ships no p5 runtime: the motif family is authored outside the bundle and exported to static SVG/PNG in `packages/assets`. The lane that runs this skill reads the viewer at `https://github.com/anthropics/skills/blob/6e83444/skills/algorithmic-art/templates/viewer.html`.
