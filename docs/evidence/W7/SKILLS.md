# W7 skills ledger

Format: `docs/spec/prompts/SKILLS.md` §L. "Loaded" means the skill was invoked through the Skill tool in the session that did the work, including the two forked sessions that built the configurator and AR.

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `threejs-skill-router` | `~/.claude/skills/threejs-skill-router` | Routed the configurator to loaders only; no post-processing, atmosphere or procedural skills, because the visual result is the merchant's GLB and its swatches | `packages/app/configurator/configurator-scene.ts` |
| `threejs-loaders` | `~/.claude/skills/threejs-loaders` | GLTFLoader `loadAsync`, sRGB colour space and repeat wrapping on swatch tiles, bounding-box camera fit, texture cache per URL and disposal | `configurator-scene.ts` |
| `webgpu-threejs-tsl` | `~/.claude/skills/webgpu-threejs-tsl` | `three/webgpu` entry through `ThreeCanvas`; standard materials left for WebGPURenderer's node conversion rather than hand-written TSL | `configurator-scene.ts` |
| `anthropic-skills:viroreact-comfort-safety-privacy` | synced skill pack | Primer before the camera prompt with a working "Not now"; tracking as a state machine; camera off when the app backgrounds; no stored planes, anchors or frames; photos only on a button press; no locomotion in the headset Showroom | `packages/app/ar/gate.native.tsx`, `packages/spatial/ar/*`, `packages/spatial/showroom/ShowroomScene.tsx` |
| `anthropic-skills:viroreact-device-quality-profiles` | synced skill pack | ARKit/ARCore budget (one ambient, one directional, no shadow casters) for AR; Quest 2 floor for the immersive Showroom | `ProductARScene.tsx`, `ShowroomScene.tsx`, `PERF.md` |
| `anthropic-skills:viroreact-scene-composition` | synced skill pack | Head-relative frame and the arc-separation formula (§4.2) for placing Showroom pieces so none overlap | `packages/spatial/showroom/layout.ts` |
| `anthropic-skills:viroreact-premium-spatial-design` | synced skill pack | True scale in metres from the GLB, world-locked pieces, no head-locked UI | `ShowroomScene.tsx`, `ProductARScene.tsx` |
| `reanimated-skia-performance` | `~/.claude/skills/reanimated-skia-performance` | One grid path per room size (memoised), a drag committed once on release; the shared-value upgrade path recorded in PERF.md | `packages/ui/floor-plan/FloorPlanCanvas.skia.tsx`, `packages/app/spaces/FloorPlan.tsx` |
| `expo:expo-router` | `expo` plugin 1.13.9 | Pushed screens inside the Spaces and Showroom tab stacks through `tabStackScreens`; `useLocalSearchParams`; no components under `app/` | `apps/mobile/app/(tabs)/spaces/*`, `(tabs)/showroom/*`, `products/[slug]/*` |
| `ux-heuristics-review` | `~/.claude/skills/ux-heuristics-review` | H1: save state, "Unsaved changes", adding/added; H3: delete behind a typed confirmation, Remove per piece; H5: lengths validated as typed, pieces kept inside the walls; H6: the room size beside the plan; H9: each save failure says what to do | `packages/app/spaces/RoomEditorScreen.tsx`, `copy/spaces.ts` |
| `frontend-design:frontend-design` | `frontend-design` plugin 1.1.1 | Kept the storefront's existing type, tokens and single CTA tone; the tour alternates image sides only because the content is a sequence of stops | `packages/app/showroom/ShowroomRoomScreen.tsx` |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Interface copy, code comments, this folder, commit message and PR body | `copy/spaces.ts`, `copy/showroom.ts`, `docs/evidence/W7/` |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Every gate result read from its log; nothing run on a device is claimed | `REVIEW.md`, `DEVICES.md`, `HANDOFF-TESTS.md` |

Viro MCP: `reactviro_validate_scene` ran on `ProductARScene.tsx`, `MeasureRoomScene.tsx` and the `ARStage` navigator; it reported one error, `ViroARSceneNavigator` has no prop `style`, which the installed typings contradict (`dist/components/AR/ViroARSceneNavigator.d.ts`, `Props = ViewProps & …`) and `tsc` accepts. `reactviro_check_platform_support` for `ios` and `android` reported nothing unsupported.

`reactviro_validate_scene` on `packages/spatial/showroom/ShowroomScene.tsx` and its navigator reported one error, `ViroXRSceneNavigator` has no prop `trackingOrigin`. The vendored fork declares it (`@reactvision/react-viro/dist/components/ViroXRSceneNavigator.d.ts:84`, `trackingOrigin?: "eye" | "floor"`) and `SpatialViroExperience.native.tsx` already passes it; the tool indexes upstream Viro. `reactviro_check_platform_support` for `quest` reported nothing unsupported.
