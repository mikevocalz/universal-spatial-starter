# W1b motion: skills used

Loaded before the first edit of the motion lane (ATELIER W1, part b). Each row says what the skill changed in the work.

| Skill | Source | What it decided |
| --- | --- | --- |
| `ecc:motion-foundations` | everything-claude-code plugin 2.2.3, `skills/motion-foundations` | Every duration, ease, distance and scale is a token (`kineticMotion` in `packages/theme/tokens.ts`); transforms and opacity only; reduced motion overrides everything. Its `motion/react` code does not apply here: Kinetrell is the API. |
| `ecc:motion-patterns` | everything-claude-code plugin 2.2.3, `skills/motion-patterns` | Stagger held inside 50 to 100 ms (`stagger.bento` is 70, asserted in `grammar.test.ts`); exit defined with every entrance (drawer and disclosure reverse their own timeline); scroll reveals play once (`in-view.web.ts`); modal drawer gets focus trap, Escape and `aria-modal`. |
| `expo:expo-animation` | Expo plugin 1.13.9, `skills/expo-animation` | Gate per recipe (none of them fires 100+ times a day; tabs are excluded and keep the platform); no ease-in on UI; native screen transitions stay with the native stack, so the shared element is a FLIP inside the destination and its route presents with `fade`; reduced motion ships with each recipe. |
| `reanimated-skia-performance` | `~/.claude/skills/reanimated-skia-performance` | No per-frame React state: native recipes bind to Kinetrell's playhead shared value; `useMaterialSwap` reads the playhead from the renderer's own frame loop instead of scheduling JS every frame. |
| Software Mansion `react-native-best-practices` (`references/animations`, `references/multithreading`) | `skills/software-mansion/react-native-best-practices`, loaded by path | Reanimated 4 and Worklets 0.13 rules (`scheduleOnRN`, not `runOnJS`; no shared-value reads in render). The recipes call none of these directly; Kinetrell's native runtime does (`kinetrell/src/native/runtime.ts`). |
| `gesture-handler-3-migration` | `skills/gesture-handler-3-migration`, loaded by path | No recipe takes a gesture, so nothing migrates. `kinetrell/native/gesture` still builds with `Gesture.Pan()`, the builder API that RNGH 3 keeps; the first gesture recipe should check its callbacks against the v3 renames (`onEnd` to `onDeactivate`). |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Applied to `docs/motion/GRAMMAR.md`, these evidence files, code comments, story copy, commit messages and PR bodies. |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Every gate in the PR body was run on the PR head and is reported PASS, FAIL or NOT VERIFIED with its command. |
