# W2 navigation: review record

| Review | PR | Record | Status |
| --- | --- | --- | --- |
| Devin Review | #51 (W2a) | "3 flags", not posted to GitHub by the repo's Devin settings; only in Devin's web UI (`app.devin.ai/review/mikevocalz/universal-spatial-starter/pull/51`) | UNREAD: the flags need a Devin login, so their content is not known here and none was addressed |
| Devin Review | #50 (W2b) | "3 flags", not posted to GitHub, same reason (`.../pull/50`) | UNREAD, same |
| Codex review | #50 (W2b) | #50 body, "Changes after the crash": an overflowing rail scrolled over fold and camera bands | Fixed in `53b882e` (`RailLayout.scrollSpan`, 6 tests) |
| Devin Review | #52 (W2c) | 3 posted findings, all 🟡; 4 more not posted | The 3 posted findings are fixed (below); the 4 unposted ones are UNREAD |

## Devin findings on #52 and what changed

1. **Extra Back step after launch** (`apps/mobile/app/_layout.tsx:17-18`). The root stack launches as `[(tabs), index]` because `(tabs)` is its anchor; with labs off, `<Redirect href="/shop">` replaced `index` with a second tabs entry, and Android back revealed the first. `index.tsx` now calls `router.dismissTo('/shop')`, which pops to the existing anchor (expo-router 58.0.33, `build/global-state/router.d.ts:56-58`, `resolveNavigationDestination.js:141-142`). `+not-found.tsx` had the same shape for unknown deep links and gets the same fix. On-device check: NOT VERIFIED.
2. **Broken keyboard focus wrapping in drawer** (`WebShell.tsx:143-152`). The pin button was rendered at every width and hidden with CSS below `xl`, and `KineticDrawer`'s trap counted it as the first control. The trap now keeps only reachable controls (rendered boxes, not `visibility: hidden`), and the shell renders the pin button only when the window can pin. Keyboard walk at 768 and 1440 px: NOT VERIFIED.
3. **Lost focus after first drawer close** (`WebShell.tsx:294-298`). The lazily loaded drawer mounts already open; its focus-the-panel effect ran before the effect that saves `document.activeElement`, so closing returned focus to the panel. The effects are now in the other order, so the opener is saved first on every open, the first included. Keyboard check: NOT VERIFIED.

## Correctness notes (W2c)

- Tab and rail never show together. `shellSurfaces` returns `tabBar = !rail`, and `shell-model.test.ts` asserts it for every posture fixture with and without a host and drawer entries.
- Native tabs stay static. Changing NativeTabs' visible set remounts the navigator, so `registryProblems` rejects any tab entry with an auth, role or flag gate, and the tabs layout builds its triggers once at module scope.
- The web drawer is a lazy chunk; it is preloaded at browser idle only when the drawer has entries, so a production build with labs off never fetches it.
- `LiveNavIcon` was a non-distributive conditional over a union and resolved to `never`, which made the web icon map an empty record and its "fails typecheck when a new icon goes live" comment false. It is distributive now; a probe confirmed the 13 live icons are accepted and `Heart` (planned) is rejected.
- After merging W2a, two of its tests failed on this branch: the Shop icon's Material name `chair` had no Kotlin row or drawables, and a test assumed every rail entry was still `planned`. Both are fixed in `3d6022b`.
