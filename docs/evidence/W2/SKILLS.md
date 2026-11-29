# W2 skills ledger (navigation)

Format: `docs/spec/prompts/SKILLS.md` §L. "Loaded" means the skill was invoked through the Skill tool in the session that did the work. W2 shipped as three PRs plus the shared contract: #49 (props contract), #51 (W2a, Android host), #50 (W2b, Apple host) and #52 (W2c, the shell). The W2a and W2b rows are taken from those PRs' bodies and commits; the W2c rows are from this session.

| Skill | Lane | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- | --- |
| `expo:expo-router` | W2c | Claude plugin `expo` 1.13.9 | NativeTabs layout, per-tab stacks, `Stack.Toolbar` header actions, `unstable_settings` anchor, `router.dismissTo` for the labs-off launch and unknown links | `apps/mobile/app/(tabs)/`, `apps/mobile/app/_layout.tsx`, `index.tsx`, `+not-found.tsx`, `apps/mobile/navigation/` |
| `react-navigation` | W2c | `~/.claude/skills/react-navigation` | Native tabs that never change their visible set, header configuration, safe areas | `apps/mobile/app/(tabs)/_layout.tsx` (`hidden` instead of swapping navigators), `registryProblems` rule against gated tab entries |
| `ecc:react-patterns` | W2c | ECC plugin 2.2.3 | The `react-hooks/static-components` lint fix (a `NavIcon` component over a module-level map), derived state during render, the lazy drawer | `packages/app/screens/shell/WebShell.tsx` |
| `accessibility` | W2c | `~/.claude/skills/accessibility` | Semantic `<nav>` landmarks with labels, `aria-current`, skip link, `aria-expanded` and `aria-controls` on the menu button, the drawer focus trap and focus return | `WebShell.tsx`, `packages/ui/motion-recipes/KineticDrawer.web.tsx`; on-screen checks in `DEVICES.md` are NOT VERIFIED |
| `kotlin` | W2c | `~/.claude/skills/kotlin` | The `CHAIR` row added to W2a's `MaterialSymbol.kt` | `apps/mobile/modules/atelier-navigation/android/src/main/java/dev/spatialstarter/ateliernavigation/MaterialSymbol.kt` |
| `verification-before-completion` | W2c | `~/.claude/skills/verification-before-completion` | Every gate claim: each exit code in the PR body and in `PERF.md` comes from a run whose log was read | `docs/evidence/W2/PERF.md`, PR #52 body |
| `no-ai-slop` | W2c | `~/.claude/skills/no-ai-slop` | Commit messages, the PR body, this folder | PR #52, `docs/evidence/W2/` |
| `expo-module`, `expo-ui` (Compose) | W2a | `skills/expo/` (per #51's ADR 0004 row) | The `atelier-navigation` Expo module with `@expo/ui` Compose Hosts | `apps/mobile/modules/atelier-navigation/`, `packages/app/navigation/NativeNavigation.android.tsx` (#51) |
| `kotlin` | W2a | `~/.claude/skills/kotlin` | Rail, drawer, spacing and record types, one type per file | `.../ateliernavigation/*.kt`, `RailSpacingTest.kt`, `NavItemMappingTest.kt` (#51) |
| `expo-module`, `expo-ui` (SwiftUI) | W2b | `skills/expo/` | The `native-navigation` Expo module registering `RailView` and `DrawerView` | `apps/mobile/modules/native-navigation/`, `NativeNavigation.ios.tsx` (#50) |
| `swift` | W2b | `~/.claude/skills/swift` | Layout math as plain Swift, `NavBadge` replacing two paired optionals, one extension per file | `ios/Layout/`, `ios/Extensions/`, XCTest target (#50) |
| `engineering:code-review` | W2b | run as a Codex review (#50 body, "Codex review") | Overflowing rail ignored fold and camera bands | `RailLayout.scrollSpan`, commit `53b882e` (#50) |

The W2a and W2b sessions are not in this checkout's history beyond their PR bodies, so the "Loaded from" paths for those rows are what the PRs and ADR 0004 name; whether each skill went through the Skill tool there is NOT VERIFIED from here.
