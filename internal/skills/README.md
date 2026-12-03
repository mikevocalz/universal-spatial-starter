# Skill packs

The agent skill packs this starter was built with, vendored so an agent in a full checkout loads them by path, with no network or user profile. They are build-process material: nothing in the build, the tests or CI reads them, and `internal/` is left out of release archives (see `.gitattributes`), so a copy made with `git archive` does not include them. Point the agent at a pack's `SKILL.md` by its path from the repository root, for example `internal/skills/margelo/build-nitro-modules/SKILL.md`, and read that pack's own instructions first: Impeccable, agent-device and the Callstack performance skill expect a tool on `PATH` and say so in their first lines.

Each pack folder has the upstream licence file, where upstream ships one, and a `SOURCE.md` with the upstream URL, commit, vendoring date, subpaths and licence. A re-copy repeats that record. Nothing under `internal/skills/` is edited after copying. The registry that says which lane loads which skill, and the artifact it must produce, is [`internal/docs/spec/prompts/SKILLS.md`](../docs/spec/prompts/SKILLS.md).

## Vendored

| Pack | Load path | Upstream | Commit | Licence |
| --- | --- | --- | --- | --- |
| `agent-device/` | `internal/skills/agent-device/SKILL.md` | https://github.com/callstackincubator/agent-device | `22ae872` | MIT |
| `anthropic/` | `internal/skills/anthropic/algorithmic-art/SKILL.md` | https://github.com/anthropics/skills | `6e83444` | Apache-2.0 |
| `awesome-gamedev/` | `internal/skills/awesome-gamedev/threejs-gltf-loading/SKILL.md`, `performance-optimization/SKILL.md`, `camera-systems/SKILL.md` (also `threejs-scene-setup`, `game-feel`) | https://github.com/gamedev-skills/awesome-gamedev-agent-skills | `0a70cfc` | Apache-2.0 |
| `blender-skills/` | `internal/skills/blender-skills/blender-director/SKILL.md` (routes to the other 93) | https://github.com/arjun988/blender-skills | `8f778d2` | MIT |
| `callstack-create-react-native-library/` | `internal/skills/callstack-create-react-native-library/SKILL.md` | https://github.com/callstackincubator/agent-skills | `59e9d17` | MIT |
| `callstack-react-native-best-practices/` | `internal/skills/callstack-react-native-best-practices/SKILL.md` | https://github.com/callstackincubator/agent-skills | `59e9d17` | MIT |
| `callstack-react-native-testing/` | `internal/skills/callstack-react-native-testing/SKILL.md` | https://github.com/callstack/react-native-testing-library | `5678d04` | MIT |
| `expo/` | `internal/skills/expo/<skill>/SKILL.md` for `expo-overview`, `expo-router`, `expo-native-ui`, `expo-animation` (`d4f4840`) and `expo-module`, `expo-ui`, `expo-upgrade` (`8f2b6c0`) | https://github.com/expo/skills | see `SOURCE.md` | MIT |
| `gesture-handler-3-migration/` | `internal/skills/gesture-handler-3-migration/SKILL.md` | https://github.com/software-mansion/react-native-gesture-handler | `66a032a` | MIT |
| `impeccable/` | `internal/skills/impeccable/SKILL.md` | https://github.com/pbakaus/impeccable | `abf5779` | Apache-2.0 |
| `margelo/` | `internal/skills/margelo/build-nitro-modules/SKILL.md` | https://github.com/margelo/react-native-skills | `1e9e17b` | MIT (frontmatter) |
| `mengto/` | `internal/skills/mengto/ui/<skill>/SKILL.md` for `no-ai-design-slop`, `audit-ai-design-slop`, `design-first-ui-prompting`; `internal/skills/mengto/web-design/<skill>/SKILL.md` for nine web-design skills (see `SOURCE.md`) | https://github.com/MengTo/Skills | `5521c16` | MIT |
| `mattpocock/` | `internal/skills/mattpocock/engineering/<skill>/SKILL.md`, e.g. `domain-modeling`, `codebase-design`, `code-review` | https://github.com/mattpocock/skills | `49dd158` | MIT |
| `mikevocalz-foldable-layouts/` | `internal/skills/mikevocalz-foldable-layouts/SKILL.md` | https://github.com/mikevocalz/universal-spatial-starter | `256a97b`, revised (see `SOURCE.md`) | MIT |
| `no-ai-slop/` | `internal/skills/no-ai-slop/SKILL.md` | https://github.com/petergyang/no-ai-slop | `000650b` | MIT |
| `react-native-nitro-fetch/` | `internal/skills/react-native-nitro-fetch/SKILL.md` | https://github.com/margelo/react-native-nitro-fetch | `277e099` (`v1.9.0`) | MIT |
| `software-mansion/` | `internal/skills/software-mansion/react-native-best-practices/SKILL.md` (Reanimated, Gesture Handler, Worklets), `fishjam/SKILL.md`, `typegpu/SKILL.md` and eight more | https://github.com/software-mansion-labs/skills | `c8b363d` | MIT (README) |
| `swiftui-iphone-duo/` | `internal/skills/swiftui-iphone-duo/SKILL.md` | https://github.com/FloWritesCode/fwc-swiftui-skills | `3a6c74b` | MIT |
| `taste-skill/` | `internal/skills/taste-skill/SKILL.md` (install name `design-taste-frontend`; HTML kit not copied, see `SOURCE.md`) | https://github.com/Leonxlnx/taste-skill | `952435f` | MIT |
| `three-agent-skills/` | `internal/skills/three-agent-skills/three-best-practices/SKILL.md` (`r3f-best-practices` ships with it, unused) | https://github.com/emalorenzo/three-agent-skills | `f950f95` | MIT (frontmatter) |
| `threejs-skills/` | `internal/skills/threejs-skills/threejs-<topic>/SKILL.md` for fundamentals, geometry, materials, textures, lighting, shaders, animation, interaction, loaders, postprocessing | https://github.com/CloudAI-X/threejs-skills | `b1c6230` | MIT |
| `vercel-react-native-skills/` | `internal/skills/vercel-react-native-skills/SKILL.md` | https://github.com/vercel-labs/agent-skills | `063bee9` | MIT (README, frontmatter) |

"Frontmatter" and "README" mean upstream ships no `LICENSE` file and states the licence there instead; `SOURCE.md` quotes where.

## Not vendored

| Skill | Load from | Why |
| --- | --- | --- |
| Margelo `api-design`, `cpp`, `swift`, `kotlin`, `react-native-vision-camera`, `react-native-vision-camera-realtime` | https://github.com/margelo/react-native-skills/tree/main/skills (`npx skills add margelo/react-native-skills`) | No licence: no `LICENSE` file, none in the README, no `license` field in these `SKILL.md` files (checked 2026-11-28 at `1e9e17b`). Redistribution is not granted. |
| ReactVision `viroreact-*` (premium-spatial-design, spatial-layout-system, scene-composition, comfort-safety-privacy, device-quality-profiles, enterprise-xr-polish, prompt-patterns) | The Claude plugin bundle they ship in | No public upstream. They are not in https://github.com/ReactVision/viro or any other ReactVision repo (`gh api orgs/ReactVision/repos`, 2026-11-28), and carry no licence. |
| Web Designer Pro (`atelier-designer-pro`) | Installed user skill `~/.claude/skills/web-designer-pro` | Private pack, never committed (§3 E). |
| Payload official skill | `node_modules/payload/skills/payload/SKILL.md` once `payload` is installed (W4) | Ships inside the `payload` package; see `AGENTS.md`. |
| `design:*`, `engineering:*`, `figma:*` | Claude plugin bundles | Not published as repos; see the availability rule in `internal/docs/spec/prompts/SKILLS.md`. |
| everything-claude-code | Installed as the `ecc:*` Claude Code plugin, https://github.com/WorldFlowAI/everything-claude-code | Plugin, not a skill folder. |
