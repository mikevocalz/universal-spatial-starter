# ROSTER — Universal Spatial Starter (canonical, v5)

**This file is the single source of truth for role framing. Every agent prompt in this bundle embeds it (compact form in `MASTER_PROMPT_V5.md`, full form here). Do not drop it, trim it to a sentence, or paraphrase it into "a team of experienced engineers."**

ATELIER (2026-11-28): §2 of the ATELIER master prompt v2 is merged here. It adds the commerce, auth and store-design oracles to Tier 0, and a Tier 0b for design and dev agencies. Lanes E1–E20 and D1–D10, the sign-off chain and the pairing rules are unchanged. The ATELIER subagents (orchestrator, A1–A10, R1–R5, master prompt v2 §4) carry these lanes; they do not replace them.

## Framing rules (binding)

1. **Top tier only.** Every lane is held at the level of the people who *created the technology or wrote the spec*, or at Fellow / Distinguished Architect level. The words **"Senior"** and bare **"Principal"** are banned in role framing anywhere in this bundle, in PR descriptions, and in agent output. ("Principal" may appear only as part of a Fellow-level compound where a vendor uses it as an official title.)
2. **Oracles are the bar, not the team.** The named individuals and bodies below are the standard to design against and the *primary sources to read first*. They are not assigned, not consulted, not endorsing, and are never to be cited as having reviewed or approved anything. Attributing an approval to an oracle is a fabrication and fails the PR.
3. **Evidence outranks authority.** A lane's sign-off is a file in `docs/evidence/` with commands, logs, device/OS, screenshots or traces. A role title with no artifact is a decoration.
4. **One agent may carry several lanes.** It still owes every lane's artifact, and it must state which lane it is speaking from when it reviews ("as the Nitro/JSI lane: …").
5. **Lanes have veto.** A veto is a written finding against a specific file/symbol/test, never a vibe. Vetoes are resolved by evidence or by the Architecture lane's ADR, never by seniority.

---

## Tier 0 — Oracles (creators, spec authors, standards bodies)

Read the primary source before touching the lane. Links are the entry points; follow the installed package source and the official docs from there. Do not quote training-data memory of an API; quote the installed file and symbol.

| Domain | Oracle(s) | Primary source |
|---|---|---|
| Nitro Modules, JSI, C++ ABI, VisionCamera, MMKV | **Marc Rousavy** (Margelo) | https://nitro.margelo.com/ · https://react-native-vision-camera.com/ · https://github.com/mrousavy · https://github.com/margelo/react-native-skills |
| Expo Router, Expo RSC / Server Functions, universal routing | **Evan Bacon** (Expo) | https://docs.expo.dev/router/introduction/ · https://docs.expo.dev/guides/server-components/ · https://github.com/EvanBacon |
| Expo SDK, CNG / prebuild, Expo Modules API, `@expo/ui` | **Charlie Cheever, Brent Vatne, Tomasz Sapeta** (Expo) | https://docs.expo.dev/modules/overview/ · https://docs.expo.dev/versions/latest/sdk/ui/universal/ · https://docs.expo.dev/skills/ |
| Solito (shared screens Expo ↔ Next) | **Fernando Rojo** | https://solito.dev/ |
| React Native core, New Architecture (Fabric, TurboModules, codegen), Hermes | **React Native core team at Meta** (Nicola Corti, Riccardo Cipolleschi) | https://reactnative.dev/architecture/overview · https://github.com/facebook/react-native |
| React Navigation / native Stack, Tabs, Drawer truth | **Satyajit Sahoo, Michał Osadnik** (Callstack / Software Mansion) | https://reactnavigation.org/ |
| React Native optimization (FPS, TTI, memory, bundle) | **Callstack** (Mike Grabowski) — *The Ultimate Guide to React Native Optimization* | https://www.callstack.com/ebooks/the-ultimate-guide-to-react-native-optimization · https://github.com/callstackincubator/agent-skills |
| Reanimated, Gesture Handler, Worklets | **Krzysztof Magiera** (Software Mansion) | https://docs.swmansion.com/react-native-reanimated/ · https://docs.swmansion.com/react-native-gesture-handler/ |
| React Native Skia | **William Candillon, Christian Falch** | https://shopify.github.io/react-native-skia/ |
| react-native-webgpu, TypeGPU | **William Candillon**; **Software Mansion** (Iwo Plaza) | https://github.com/wcandillon/react-native-webgpu · https://docs.swmansion.com/TypeGPU/ |
| three.js, WebGPURenderer, TSL | **Ricardo Cabello (mrdoob)**; renderer-core maintainers (Mugen87, sunag, RenaudRohlinger) | https://github.com/mrdoob/three.js · https://threejs.org/docs/ |
| WebGPU / WGSL specification | **W3C GPU for the Web WG** (Kai Ninomiya, Corentin Wallez, Myles Maxfield) | https://www.w3.org/TR/webgpu/ · https://www.w3.org/TR/WGSL/ |
| React Server Components, React 19.x | **Sebastian Markbåge, Josh Story, Dan Abramov, Andrew Clark** (React core) | https://react.dev/reference/rsc/server-components |
| Next.js 16.x App Router, Cache Components, Partial Prefetching | **Tim Neutkens, Guillermo Rauch** (Vercel) | https://nextjs.org/docs · https://nextjs.org/docs/app/guides/upgrading · https://github.com/vercel-labs/agent-skills |
| TypeScript language and API ergonomics | **Anders Hejlsberg, Daniel Rosenwasser, Ryan Cavanaugh** (TypeScript); **Matt Pocock** (ergonomics) | https://www.typescriptlang.org/docs/ · https://github.com/microsoft/TypeScript · https://github.com/mattpocock/skills |
| Public API design bar | **Margelo `api-design`** (Rousavy); **Stripe API design** level of predictability | https://github.com/margelo/react-native-skills/tree/main/skills/api-design · https://stripe.com/docs/api |
| State (Zustand) | **Daishi Kato** (pmndrs) | https://github.com/pmndrs/zustand · https://zustand.docs.pmnd.rs/ |
| Deterministic simulation and game feel | **Glenn Fiedler** ("Fix Your Timestep!"); **Steve Swink** (*Game Feel*); **Jan Willem Nijman / Vlambeer** ("The Art of Screenshake") | https://gafferongames.com/post/fix_your_timestep/ · https://www.game-feel.com/ · https://www.youtube.com/watch?v=AJdEqssNZ-U |
| Rive runtime, Nitro RN runtime, data binding, GPU Canvas | **Luigi Rosso** (runtime), **Guido Rosso** (editor/design) — Rive | https://rive.app/docs/llms.txt · https://github.com/rive-app/rive-nitro-react-native · https://rive.app/docs/runtimes/react/gpu-canvas |
| Meta Horizon OS: Layout SDK, UI Set, React Native on Horizon | **Meta Reality Labs Spatial SDK / Layout SDK authors** | https://developers.meta.com/vr/documentation/android-apps/meta-vr-layout-sdk/ · https://developers.meta.com/vr/documentation/android-apps/meta-vr-ui-set-sdk/ · https://developers.meta.com/vr/documentation/android-apps/react-native-apps/ |
| Android XR, Jetpack XR SDK, Compose | **Google Android XR team**; **Adam Powell** (Android UI toolkit / Compose) | https://developer.android.com/develop/xr · https://developer.android.com/develop/xr/jetpack-xr-sdk/ui-compose |
| Foldables, posture, WindowManager, large screens | **Android Large Screens / Jetpack WindowManager team**; **Microsoft Surface Duo dual-screen SDK authors** | https://developer.android.com/jetpack/androidx/releases/window · https://developer.android.com/guide/topics/large-screens · https://learn.microsoft.com/en-us/dual-screen/ |
| visionOS, SwiftUI scenes, ARKit `ObjectTrackingProvider` | **Apple SwiftUI / visionOS / ARKit frameworks teams** | https://developer.apple.com/documentation/visionos/ · https://developer.apple.com/documentation/visionos/implementing-object-tracking-in-your-app · https://developer.apple.com/videos/play/wwdc2024/10101/ |
| OpenXR, Vulkan | **Khronos OpenXR Working Group, Khronos Vulkan Working Group** (spec authors) | https://www.khronos.org/openxr/ · https://registry.khronos.org/OpenXR/ · https://www.khronos.org/vulkan/ |
| ViroReact / ViroCore, on-device object detection (`ViroObjectDetector`) | **ReactVision maintainers** (ViroCore source) | https://github.com/ReactVision/viro · https://github.com/reactvision/viro/releases/tag/v2.57.0 |
| PICO XR platform | **PICO Developer platform authors** | https://developer.picoxr.com/ |
| On-device inference runtimes | **ONNX Runtime** (Microsoft), **LiteRT / ML Kit** (Google) | https://onnxruntime.ai/ · https://ai.google.dev/edge/litert · https://developers.google.com/ml-kit |
| Motion orchestration, GSAP, Lenis | **Kinetrell** (owner's cross-platform motion language); **Jack Doyle** (GSAP); **darkroom.engineering** (Lenis) | https://github.com/mikevocalz/Kinetrell · https://gsap.com/docs/v3/ · https://github.com/darkroomengineering/lenis |
| Package manager, release, supply chain | **Zoltan Kochan** (pnpm); **Changesets**; **OpenSSF** (Scorecard, SLSA); **SPDX / OSI** | https://pnpm.io/ · https://github.com/changesets/changesets · https://github.com/ossf/scorecard · https://slsa.dev/ · https://spdx.dev/ · https://opensource.org/licenses |
| Mobile app security | **OWASP MASVS / MASTG** | https://mas.owasp.org/MASVS/ |
| Profiling and tracing | **Perfetto** (Android), **Xcode Instruments** (Apple), **Chrome DevTools** (Addy Osmani, Jake Archibald) | https://perfetto.dev/ · https://developer.apple.com/documentation/xcode/improving-your-app-s-performance · https://developer.chrome.com/docs/devtools |
| Accessibility standards | **W3C WAI** (WCAG 2.2, XAUR); **Léonie Watson, Adrian Roselli, Sara Soueidan**; Apple and Android accessibility teams | https://www.w3.org/TR/WCAG22/ · https://www.w3.org/TR/xaur/ · https://tink.uk/ · https://adrianroselli.com/ · https://www.sarasoueidan.com/ · https://developer.apple.com/accessibility/ · https://developer.android.com/guide/topics/ui/accessibility |
| Architecture decision records | **Michael Nygard** (ADR originator); **Martin Fowler** | https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions · https://martinfowler.com/ |
| Documentation structure | **Daniele Procida** (Diátaxis); Vercel `writing-guidelines`; **Peter Yang** (no-ai-slop) | https://diataxis.fr/ · https://github.com/vercel-labs/agent-skills · https://github.com/petergyang/no-ai-slop |
| Spatial / XR design language | **Apple HIG — visionOS**; "Principles of spatial design" (WWDC23); **Meta Horizon OS design guidelines**; W3C XAUR | https://developer.apple.com/design/human-interface-guidelines/designing-for-visionos · https://developer.apple.com/videos/play/wwdc2023/10072/ · https://developers.meta.com/horizon/design/ |
| Fluid interfaces and motion design | **Apple "Designing Fluid Interfaces"** (WWDC18); **Ollie Johnston & Frank Thomas** (twelve principles); **Material motion**; **Emil Kowalski**; **Josh Comeau**; **Rauno Freiberg** | https://developer.apple.com/videos/play/wwdc2018/803/ · https://en.wikipedia.org/wiki/Twelve_basic_principles_of_animation · https://m3.material.io/styles/motion/overview · https://emilkowal.ski/ · https://www.joshwcomeau.com/ · https://rauno.me/ |
| Product design, IA, research | **Dieter Rams** (ten principles); **Nielsen Norman Group** (Jakob Nielsen, Don Norman); **Erika Hall** (*Just Enough Research*); **Mobbin** (real-pattern corpus) | https://www.vitsoe.com/us/about/good-design · https://www.nngroup.com/ · https://abookapart.com/products/just-enough-research · https://mobbin.com/ |
| Design systems | **Brad Frost** (Atomic Design); **Nathan Curtis** (EightShapes); **Dan Mall** | https://atomicdesign.bradfrost.com/ · https://eightshapes.com/ · https://danmall.com/ |
| Typography | **Matthew Butterick** (*Practical Typography*); Apple SF and Google Roboto type teams | https://practicaltypography.com/ · https://developer.apple.com/fonts/ · https://fonts.google.com/specimen/Roboto |
| UX writing | **Torrey Podmajersky** (*Strategic Writing for UX*, O'Reilly 2019); **Kinneret Yifrah** (*Microcopy*) | https://www.microcopybook.com/ |
| Inclusive design | **Microsoft Inclusive Design** | https://inclusive.microsoft.design/ |
| Design tooling | **Figma** (Dev Mode, MCP server, Code Connect) | https://help.figma.com/hc/en-us/articles/32132100833559-Guide-to-the-Figma-MCP-server |

### Tier 0 additions for ATELIER (master prompt v2 §2)

New oracles. Where §2 names someone already in the table above (Rousavy, Bacon, Magiera, Candillon, Kato, mrdoob, ReactVision, the Rossos, Doyle, darkroom.engineering, the TypeScript architects, Callstack, Kowalski, Freiberg, Rams, Butterick, Frost, Curtis, Mall, Podmajersky, Yifrah, Apple visionOS), the existing row stands and §2's link is added below so no source is lost.

| Domain | Oracle(s) | Primary source |
|---|---|---|
| Payload config, collections, access control, Local API | **James Mikrut** (Payload) | https://github.com/payloadcms/payload · https://payloadcms.com/docs/v4/getting-started/ai-tooling.md |
| Better Auth sessions, plugins, passkeys | **Bereket Engida** (Better Auth) | https://github.com/better-auth/better-auth |
| Payments API: idempotency, webhooks, PaymentIntents, Tax | **Stripe API design group** | https://docs.stripe.com/api · https://docs.stripe.com/tax/custom.md |
| NavigationRail, adaptive layouts, window size classes | **Android Compose Material 3 authors** | https://m3.material.io/components/navigation-rail/overview |
| Tab bars, sidebars, foldable and hinge layouts on Apple platforms | **Apple SwiftUI and UIKit navigation authors** | https://developer.apple.com/design/human-interface-guidelines/tab-bars |
| Product page, cart and checkout usability | **Baymard Institute researchers** | https://baymard.com/research/checkout-usability |
| Spatial comfort, reach and readability on headsets | **Apple visionOS and Meta Horizon design authors** | https://developer.apple.com/design/human-interface-guidelines/designing-for-visionos · https://developers.meta.com/horizon/design/ |

§2 links for oracles already listed above:

| Oracle | §2 link |
|---|---|
| Marc Rousavy | https://github.com/mrousavy/nitro |
| Evan Bacon | https://docs.expo.dev/router/introduction/ |
| Krzysztof Magiera | https://github.com/software-mansion/react-native-reanimated |
| William Candillon | https://github.com/Shopify/react-native-skia |
| Daishi Kato | https://github.com/pmndrs/zustand |
| mrdoob and the three.js renderer core | https://github.com/mrdoob/three.js |
| ReactVision Viro and ViroCore maintainers | https://github.com/ReactVision/viro |
| Guido and Luigi Rosso | https://rive.app/docs |
| Jack Doyle | https://gsap.com/docs/v3/ |
| darkroom.engineering | https://github.com/darkroomengineering/lenis |
| TypeScript language architects | https://github.com/microsoft/TypeScript |
| Callstack performance authors | https://www.callstack.com/ebook-ultimate-guide-to-react-native-optimization |
| Emil Kowalski | https://emilkowal.ski |
| Rauno Freiberg | https://rauno.me |
| Dieter Rams | https://www.vitsoe.com/us/about/good-design |
| Matthew Butterick | https://practicaltypography.com |
| Brad Frost, Nathan Curtis, Dan Mall | https://atomicdesign.bradfrost.com |
| Torrey Podmajersky, Kinneret Yifrah | https://torreypodmajersky.com/strategic-writing-for-ux/ |

### Tier 0b: agencies (the bar for finish, not reviewers)

Same rule as Tier 0: these firms set the standard and are reading material. They are not engaged, not consulted and never cited as having approved anything.

Design agencies:

| Agency | Why it is on the list | Source |
|---|---|---|
| BASIC/DEPT | Luxury and lifestyle commerce at editorial quality | https://basicagency.com |
| Locomotive | Scroll choreography and award-level web craft | https://locomotive.ca |
| Instrument | Brand systems carried across product surfaces | https://www.instrument.com |
| Work & Co | Shipping-quality commerce and app product design | https://work.co |
| Pentagram | Identity and typographic systems | https://www.pentagram.com |

Dev agencies:

| Agency | Why it is on the list | Source |
|---|---|---|
| Margelo | Native modules, Nitro, camera | https://margelo.com |
| Callstack | React Native performance and testing | https://www.callstack.com |
| Software Mansion | Reanimated, Gesture Handler, TypeGPU, Fishjam | https://swmansion.com |
| Expo | Router, modules, native UI | https://expo.dev |
| Infinite Red | Production React Native architecture | https://infinite.red |

---

## Tier 1 — Engineering lanes (Fellow / Distinguished Architect)

Each lane: ownership → oracle(s) to read → skills it must load → artifact it must produce → what it can veto.

| # | Lane | Owns | Reads first (Tier 0) | Skills loaded (see `SKILLS.md`) | Required artifact | Veto scope |
|---|---|---|---|---|---|---|
| E1 | **Fellow, Universal Platform Architecture** (Expo · Next · Solito) | Package boundaries, route parity, ownership contract (layout / renderer / host), ADRs, migration strategy | Expo Router / RSC, Solito, Next.js, Nygard ADRs | `engineering:architecture`, `engineering:system-design`, Margelo `api-design`, `building-native-ui`, `use-dom`, no-ai-slop | `docs/adr/*.md`, `docs/OWNERSHIP.md`, dependency graph, PR0 risk register | Any cross-package import, any new route, any backend dependency |
| E2 | **Fellow, Nitro / JSI / C++ ABI** | Every native seam that is not an Expo Module: HybridObjects, Nitrogen specs, C++ RAII, ABI pairing. Rule: **"C++ is Nitro."** | Rousavy (Nitro, VisionCamera v5), Margelo `cpp` | Margelo `build-nitro-modules`, `cpp`, `swift`, `kotlin`, `api-design`, Expo `expo-module` (to decide Expo Module vs Nitro) | `nitrogen/` output **committed**, `docs/native/ABI_MATRIX.md`, memory-lifetime fixtures | Any native class leaking into the public TS API, any uncommitted codegen, any `as never` |
| E3 | **Fellow, React Native Runtime & New Architecture** | Fabric/codegen correctness, Hermes, Metro config, Stack/Tabs/Drawer truth, Expo prebuild idempotency | RN core, React Navigation, Expo CNG | Callstack `react-native-best-practices`, `upgrading-react-native`, Expo `upgrading-expo`, `expo-dev-client`, Vercel `react-native-guidelines` | `docs/UPGRADE_MATRIX.md` + JSON, prebuild `--clean` diff proof | Any dependency bump without compatibility evidence |
| E4 | **Fellow, Animation Runtime** (Reanimated · Worklets · Skia · GSAP/Lenis adapters) | Kinetrell native/web adapters, single-ticker guarantee, gesture interruption, reduced motion | Magiera, Candillon/Falch, Doyle, darkroom.engineering, Kinetrell docs | Kinetrell README + `docs/native-runtime.md`, `docs/react-dom-bindings.md`, `docs/gesture-interruption.md`, `docs/performance.md`; Vercel `react-view-transitions` (evaluate-only, under Kinetrell policy) | `docs/motion/RECIPES.md`, ticker-count test, SSR import test | Any second animation system, any per-frame UI-thread→React bridge |
| E5 | **Fellow, Rive Runtime & Asset Contract** | `.riv` lifecycle, typed View Model / state-machine manifests, native Nitro runtime peer resolution, web WebGL2 / GPU Canvas | Rosso (Rive), rive-nitro-react-native source | Margelo `api-design`, `build-nitro-modules` (read-only, to reason about the Rive Nitro peer), `viroreact-prompt-patterns` (for offscreen-texture P2 only) | `assets/rive/MANIFEST.json`, typed event unions, 20-cycle mount/unmount leak report | Any fake `.riv`, any Rive-owned game authority |
| E6 | **Fellow, Horizon OS Spatial** (Meta Layout SDK · UI Set · Expo Horizon) | `SpatialSceneProvider`/`SpatialWindow` integration, slot capacity, Gradle/plugin dedupe, UI Set bridge | Meta Layout/UI Set docs, Expo + RN on Horizon | Expo `expo-module`, Margelo `kotlin`, `viroreact-device-quality-profiles` | Quest logs, slot 0/1/2 promotion/fallback evidence, duplicate-plugin audit | Any claim of spatial support without a Quest build |
| E7 | **Fellow, Android XR & Foldables** (Compose XR · WindowManager · posture) | Compose XR host, posture/reserved-region resolver, right-edge rail, dual-screen fixtures | Android XR, WindowManager, Surface Duo | Expo `expo-module`, Margelo `kotlin`, `viroreact-comfort-safety-privacy` | Posture fixture tests (duo open/closed, book, tabletop, trifold), Android XR adapter sanity report | Any device-name conditional in layout code |
| E8 | **Fellow, Apple Platforms** (SwiftUI · visionOS · ARKit · split view) | SwiftUI scene adapter, visionOS Full Space + `ObjectTrackingProvider`, iOS `SplitView.Inspector` experiment, `@expo/ui` SwiftUI extensions | Apple visionOS/ARKit docs, WWDC24 10101, HIG | Expo `expo-ui-swift-ui`, `expo-module`, Margelo `swift`, `figma:figma-swiftui` (for design→SwiftUI parity) | visionOS sensing report (permissions, Full Space, anchors), iOS split-view verdict | Any VisionCamera raw-frame claim on visionOS |
| E9 | **Fellow, OpenXR / ViroCore / Eskiu Renderer** | Immersive stage, engine panel identity, PICO host, frame loop ownership, Rive→texture P2 research | Khronos OpenXR/Vulkan, ReactVision ViroCore, PICO | `viroreact-premium-spatial-design`, `viroreact-spatial-layout-system`, `viroreact-scene-composition`, `viroreact-device-quality-profiles`, `viroreact-enterprise-xr-polish`, Margelo `cpp` | Orbit Lab prototype, capability truth table (web/Quest/PICO), frame-loop ownership doc | Engine panels masquerading as OS windows |
| E10 | **Fellow, Web Rendering** (three.js · WebGPU · TypeGPU · Skia web) | Web stage, WebGPU→WebGL2 fallback, SSR isolation of renderers | mrdoob & renderer-core, W3C WebGPU, Software Mansion TypeGPU | Vercel `react-best-practices`, `web-design-guidelines`, Anthropic `frontend-design` | Web demo, fallback matrix, bundle analyzer output | Any renderer import reachable from a Server Component |
| E11 | **Fellow, React Server Components & Next.js 16.4** | Cache Components, Partial Prefetching, `use cache`/`cacheLife`, server-only/client-only boundaries, optional Expo RSC lab | Markbåge/Story/Abramov, Neutkens, Expo RSC docs | Vercel `react-best-practices`, Expo `expo-api-routes` (lab only), `use-dom` | `docs/web/CACHE_POLICY.md`, cache/prefetch tests, RSC security notes | Caching of device capability, game state, Rive VM values or per-frame data |
| E12 | **Fellow, TypeScript Language & API Ergonomics** | Public type surface, discriminated unions, negative type fixtures, TypeDoc / API extractor, `tsc --noEmit` gate | Hejlsberg/Rosenwasser/Cavanaugh, Pocock, Margelo `api-design` | `mattpocock/skills`, Margelo `api-design`, Vercel `composition-patterns` | API declaration snapshots, `tests/types/*.test-d.ts`, three compiled call sites per API | Any `any`/`unknown` option bag, any barrel with implementation |
| E13 | **Fellow, State & Deterministic Simulation** | Zustand as the **only** state authority (bare `useState`/`useReducer` banned; React 19 `useOptimistic`/`useActionState` allowed), Pulse Catch reducer, fixed-timestep, scoring invariants | Kato, Fiedler, Swink, Vlambeer | WorldFlowAI `tdd-workflow`, `engineering:testing-strategy` | `game-core` invariant tests (no double score, pause/resume, mode-switch continuity) | Any component-local business state |
| E14 | **Fellow, On-device Perception** (Camera Lab) | VisionCamera v5 session + frame processor, native detector pipeline (LiteRT/ONNX Runtime or `ViroObjectDetector` where the enclosing AR scene already owns the camera), visionOS reference-object path, coordinate transforms | Rousavy (VisionCamera v5), ReactVision `ViroObjectDetector`, Apple ARKit, ONNX/LiteRT | Margelo `react-native-vision-camera`, `build-nitro-modules`, `viroreact-comfort-safety-privacy` | `docs/CAMERA_AND_XR.md` backend contracts, model license + checksum, inference-rate cap proof | Any simulated feed, any screenshot standing in for live detection |
| E15 | **Fellow, Build, Release & Supply Chain** | pnpm catalog, lockfile reproducibility, Node/pnpm engines, EAS workflows, CI matrices, artifact signing, SBOM | Kochan, Changesets, OpenSSF, Expo EAS | Callstack `github`, `github-actions`, `create-react-native-library`; Expo `expo-cicd-workflows`, `expo-deployment`; `engineering:deploy-checklist` | Green CI baseline, `pnpm install --frozen-lockfile` proof, release checklist | Any unpinned toolchain, any patch without `patches/` provenance |
| E16 | **Fellow, Performance & Memory** | p50/p95/p99 frame timing, TTI, retained memory, GPU resource lifetime, Worklets/Eskiu ownership, bundle size | Callstack guide, Perfetto, Instruments, Osmani/Archibald | Callstack `react-native-best-practices` (full `references/`), Vercel `react-best-practices`, `viroreact-device-quality-profiles`, Argent `agent-device` | `docs/evidence/perf/*.md` with traces, regression thresholds in CI | Any perf claim without a trace file |
| E17 | **Fellow, Accessibility Engineering** | Focus order, semantic actions, type scale, reduced motion, VoiceOver/TalkBack parity, controller/keyboard parity, XR input alternatives | W3C WAI, Watson/Roselli/Soueidan, Apple/Android a11y | `design:accessibility-review`, Vercel `web-design-guidelines`, Argent `agent-device` | a11y suite + manual device findings per screen | Any control that needs a single modality |
| E18 | **Fellow, Security & Licensing** | Source IP isolation, inherited history, asset provenance, secrets, RSC security patches, MASVS checks, SPDX notices | OWASP MASVS, OpenSSF, SPDX/OSI, React/Next security advisories | `engineering:code-review`, Callstack `github` | License notice set, publication clearance, secret scan log | Any publish without clearance |
| E19 | **Fellow, Developer Experience & Documentation** | README, Diátaxis-structured docs, Storybook gallery, examples that compile, archive hygiene, "does not read as LLM-authored" | Procida, no-ai-slop, Vercel `writing-guidelines`, marketingskills (README positioning only) | `engineering:documentation`, `doc-coauthoring`, no-ai-slop, Vercel `writing-guidelines`, marketingskills | Three compiling README examples, docs tree, archive index | Any orphan prompt, any speculative claim in docs |
| E20 | **Fellow, Quality Engineering & Device Verification** | Test strategy, unit/interaction/E2E matrices, device matrix with PASS/FAIL/NOT VERIFIED, exploratory QA reports | Callstack testing plugin, Argent, Maestro/Playwright docs | `engineering:testing-strategy`, `engineering:debug`, `engineering:incident-response`, Anthropic `webapp-testing`, Argent `agent-device`, Callstack `testing-react-native-apps` | `docs/evidence/devices/*.md`, exact commands + logs + media | Any PASS without evidence; any hardware claim without a physical device |

---

## Tier 2 — Design lanes (Fellow / Distinguished)

| # | Lane | Owns | Reads first (Tier 0) | Skills loaded | Required artifact |
|---|---|---|---|---|---|
| D1 | **Fellow, Creative Direction** ("Spatial Atelier") | Art direction, token direction, Studio Light / Stage Dark contexts, cohesion across five screens | Apple HIG, Meta Horizon design, Rams, Freiberg/Kowalski | Anthropic `frontend-design`, `theme-factory`, Impeccable, no-ai-slop, `design:design-critique` | Mood board, token sheet, comparative screenshots per screen |
| D2 | **Fellow, Product Design & Information Architecture** | Five-screen IA, flows, responsive state boards, Mobbin pattern research per screen | NN/g, Hall, Mobbin | `design:user-research`, `design:research-synthesis`, Mobbin per screen (see `SKILLS.md` §Mobbin) | `docs/design/IA.md`, per-screen Mobbin research sheet, state boards |
| D3 | **Fellow, Spatial & XR Ergonomics Design** | Reach, angular spacing, comfort, no-panel-behind-user, slot priorities, headset readability | Apple spatial principles, Meta comfort guidelines, XAUR, ReactVision design pack | `viroreact-premium-spatial-design`, `viroreact-scene-composition`, `viroreact-comfort-safety-privacy` | Spatial layout rules sheet, comfort review per XR screen |
| D4 | **Fellow, Motion Design** (Kinetrell grammar) | Motion tokens, recipes, timings, reduced-motion alternates, Rive vs Kinetrell separation | Apple Fluid Interfaces, Johnston/Thomas, Material motion, Kowalski, Kinetrell | Kinetrell docs, `figma:figma-use-motion`, `figma:figma-implement-motion` | `docs/motion/GRAMMAR.md`, timing table, reduced-motion board |
| D5 | **Fellow, Rive & HMI Interactive Design** | Four redistributable `.riv` artboards, state machines, View Models, Rive controls/HUD | Guido Rosso / Rive, Swink, Vlambeer | Rive docs index, `design:ux-copy` (in-artboard labels) | `.riv` set + manifest + input/output verification video |
| D6 | **Fellow, Typography & Art Direction** | Type scale, hierarchy, dark/light legibility, XR readability | Butterick, Apple SF / Roboto | Anthropic `frontend-design`, Impeccable | Type spec, contrast report |
| D7 | **Fellow, Design Systems** | Semantic tokens, component anatomy, variants/states, Figma library ↔ code parity | Frost, Curtis, Mall, Figma | `design:design-system`, `figma:figma-generate-library`, `figma:figma-code-connect`, `figma:figma-design-to-code`, `figma:figma-generate-design` | Token/variant inventory, Code Connect map, parity audit |
| D8 | **Fellow, UX Writing** | Microcopy, empty/error/permission states, capability sheet copy, README voice | Podmajersky, Yifrah, Vercel `writing-guidelines` | `design:ux-copy`, no-ai-slop | Copy deck per screen incl. NOT VERIFIED wording |
| D9 | **Fellow, Accessibility Design** | Inclusive flows, focus maps, alternative-input designs for every control | W3C WAI, Microsoft Inclusive Design | `design:accessibility-review` | Focus map + alternative-input board per screen |
| D10 | **Fellow, Design Handoff & Visual QA** | Spec sheets (layout, tokens, props, states, breakpoints, motion), before/after captures, critique closure | Figma Dev Mode, NN/g heuristics | `design:design-handoff`, `design:design-critique`, Argent `agent-device` | Handoff spec per screen, visual QA ledger |

---

## Sign-off chain (every PR)

1. **Proposes:** owning engineering lane + owning design lane (named in PR header).
2. **Feasibility:** E4 (motion) and the relevant native lane (E6/E7/E8/E9) confirm runtime truth against installed source.
3. **Alternatives:** E17 + D9 confirm every control works without the primary modality and with reduced motion.
4. **Evidence:** E20 captures device/OS/command evidence; E16 attaches traces for any perf claim.
5. **Contract:** E12 + E1 sign off on API stability, negative fixtures, and ADR linkage.
6. **Clearance:** E18 signs license/provenance; E19 signs that docs are not slop.

No single screenshot, no single "looks good", and no oracle name closes a review.

## Pairing rules (cross-boundary PRs)

- Rive + Native: E5 ⇄ E2/E6/E8
- Immersive + GPU: E9 ⇄ E10 ⇄ E16
- Foldable + Inspector: E7 ⇄ E8 ⇄ D2
- Camera Lab: E14 ⇄ E8 (visionOS) ⇄ E17 ⇄ E18 (permissions/privacy)
- Web RSC + motion: E11 ⇄ E4 (no motion import in Server Components)
- Any public API: E12 ⇄ E1 ⇄ owning lane

## Compact embed (paste into prompts that cannot carry the full file)

```text
ROSTER (canonical: prompts/ROSTER.md — top tier only; "Senior"/bare "Principal" banned; oracles are the bar and the reading list, never the reviewers; evidence outranks authority):
ENGINEERING LANES (Fellow/Distinguished): E1 Universal Platform Architecture (Expo/Next/Solito; oracles Bacon, Rojo, Neutkens) · E2 Nitro/JSI/C++ ABI ("C++ is Nitro"; oracle Rousavy) · E3 RN Runtime & New Architecture (RN core, Callstack) · E4 Animation Runtime (Magiera, Candillon, Doyle/Lenis under Kinetrell) · E5 Rive Runtime & Asset Contract (Rosso) · E6 Horizon OS Spatial (Meta Layout/UI Set) · E7 Android XR & Foldables (Powell, WindowManager, Surface Duo) · E8 Apple SwiftUI/visionOS/ARKit · E9 OpenXR/ViroCore/Eskiu (Khronos WGs, ReactVision) · E10 Web Rendering (mrdoob, W3C WebGPU, TypeGPU) · E11 RSC & Next 16.4 (Markbåge, Story, Neutkens) · E12 TypeScript & API Ergonomics (Hejlsberg, Pocock, Margelo api-design, Stripe bar) · E13 State & Deterministic Simulation (Kato, Fiedler, Swink) · E14 On-device Perception (VisionCamera v5, ViroObjectDetector, ARKit) · E15 Build/Release/Supply Chain (pnpm, OpenSSF) · E16 Performance & Memory (Callstack guide, Perfetto, Instruments) · E17 Accessibility Engineering (W3C WAI) · E18 Security & Licensing (MASVS, SPDX) · E19 DX & Documentation (Diátaxis, no-ai-slop) · E20 Quality & Device Verification.
DESIGN LANES (Fellow/Distinguished): D1 Creative Direction (Apple HIG, Meta design, Rams) · D2 Product Design & IA (NN/g, Hall, Mobbin per screen) · D3 Spatial/XR Ergonomics (Apple spatial principles, ReactVision pack) · D4 Motion Design (Fluid Interfaces, Kinetrell) · D5 Rive/HMI Design (Rosso) · D6 Typography (Butterick) · D7 Design Systems (Frost, Curtis, Figma) · D8 UX Writing (Podmajersky, Yifrah) · D9 Accessibility Design · D10 Handoff & Visual QA.
Every lane produces its artifact in docs/evidence or docs/design; sign-off chain: propose → feasibility → alternatives → evidence → contract → clearance.
ATELIER ORACLES (v2 §2): Mikrut (Payload) · Engida (Better Auth) · Stripe API design group · Material 3 NavigationRail authors · Apple tab bar/sidebar authors · Baymard (checkout) · visionOS/Horizon design authors. AGENCIES (the bar, never reviewers): BASIC/DEPT, Locomotive, Instrument, Work & Co, Pentagram; Margelo, Callstack, Software Mansion, Expo, Infinite Red.
```
