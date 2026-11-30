# W9 skills

Loaded before the first edit, through the Skill tool or by path.

| Skill | Used for |
| --- | --- |
| `no-ai-slop` | Copy in `packages/app/copy/lighting.ts`, `exports.ts`, the W9 lines in `configurator.ts`, `spaces.ts` and `showroom.ts`; these evidence files; the PR body |
| `verification-before-completion` | Every PASS in REVIEW.md and PERF.md comes from a command run in this session, with its exit code |
| `threejs-skill-router` | Routed the configurator work to lighting only: no post-processing, no new shadow system, a no-effects baseline (the studio light) kept as the Free default |
| `threejs-lighting` | Hemisphere fill plus one directional key in `configurator-scene.ts`; the key's target follows the model's bounding-box centre; colours set in sRGB (`setRGB(..., SRGBColorSpace)`) |
| `viroreact-scene-composition` | The Viro product scene keeps its one ambient and one directional light (Quest 2 budget, no shadows); lighting reaches it through a store because the navigator reads `initialScene` once |
| `ux-heuristics-review` | H1: membership checks show "Checking your membership", downloads show progress and the result in a live region. H3: "Back to studio light" turns the simulation off. H5: a Free room's first piece gets a standard finish. H9: a refused save names the feature and links to Studio+ |
| `web-designer-pro` | No new direction: W9 reuses the ATELIER tokens and parts (`ActionButton`, `LiveStatus`, the chip borders of the configurator's material list) so the new sections match the shipped screens. The export sheets use the light scheme's tokens and Archivo |
| Payload skill (`packages/payload/node_modules/payload/skills/payload/SKILL.md`) | Collection custom endpoints (`/:id/export`, `/presentation/:slug`) mounted on the collection so they win over `/:id`; root endpoint `/exports/piece`; `migrate:create` and the trimmed migration |
