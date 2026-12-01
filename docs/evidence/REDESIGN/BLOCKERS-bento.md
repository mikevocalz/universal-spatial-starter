# Blockers: bento lane

1. **Bento block cannot bind a module to data.** `packages/payload/src/blocks/index.ts:BentoBlock` rows hold `title`, `body`, a required `image` and `action`. B4 (last room), B5 (rooms and pieces), B6 (current order, slots, saved, rooms, membership) and B7 (plan, premium room) need modules filled from the read paths in `docs/design/STORE-CONTRACT.md` §5. Fix: add a `source` select to the row (values: the read paths in `BENTO_DEFINITIONS`), make `image` optional when `source` is set, and have the renderer fill bound modules. Owner: the lane that builds B4 to B6.
2. **`/studio-plus` has no route.** Registry `status: 'planned'` (`packages/app/navigation/registry.ts`, id `studio-plus`). B7 is defined and waits on it. Owner: whoever ships the Studio+ landing.
3. **No `pages` docs for "spaces", "showroom", "studio-plus".** The editorial rows in B4, B5 and B7 have nowhere to live until the seed (`packages/payload/src/seed/content.ts`) adds them.
