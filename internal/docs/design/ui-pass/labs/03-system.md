# Labs: system notes

- The neon face comes only through the kit's opt-in (`Button cut tone="royal"`, `SearchBar variant="neon"`, `BottomSheet scheme="night"`). No labs file imports `@acme/ui/neon` directly.
- `node tooling/verify-radius.mjs --strict` reports nothing from `packages/app/screens/{parts,ShowcaseScreen}.tsx` or `packages/camera/lab-ui.tsx` after this pass (four baseline entries cleared). No labs exemption was needed.
- `ShowcaseHero` now gets `media={null}`: the scroll recipe still runs, with nothing in its media layer.
