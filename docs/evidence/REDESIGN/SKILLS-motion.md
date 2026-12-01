# Skills ledger: motion lane

| Skill | Loaded from | Applied to | Output |
|---|---|---|---|
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | `GRAMMAR.md` additions, `ROUTES.md` motion table, `BLOCKERS-motion.md`, code comments, the exclusion reasons in `smooth-scroll-routes.ts` | Prose without the banned patterns; facts and file paths kept |
| `ecc:motion-foundations` | ECC plugin 2.2.3 | Reduced-motion order, transform and opacity only, SSR-safe first state | Recipes rest in one frame under reduced motion; server HTML shows every picture (veils mount after hydration) |
| `ecc:motion-patterns` | ECC plugin 2.2.3 | Scroll reveal plays once, stagger range, shared element | Bento and image reveals play once in view; bento stagger stays at the 70 ms token |
| `reanimated-skia-performance` | `~/.claude/skills/reanimated-skia-performance` | Native recipe files (`*.native.tsx`) | No change needed: native recipes already run on the UI thread through `kinetrell/native` `useMotion`; the new native capture (`onTouchEnd`) is a single JS call per press |
| `react-native-best-practices` (Software Mansion) | `~/.claude/skills/react-native-best-practices` | Native wiring in `NativeShell` and the universal screens | `BagTravelLayer` mounted once at the root with `pointerEvents="none"` |
| `callstack-react-native-best-practices` | `~/.claude/skills/callstack-react-native-best-practices` | Bundle cost on web | The shell adds no GSAP or Lenis to any route's first-load JS: it loads `SmoothScrollArea`, `BagTravelLayer` and `BagCountAnchor` after hydration. Screens that render a recipe (home, product page, catalog, showroom room) load GSAP with it; their LCP is the performance lane's measurement |
| `web-designer-pro` | `~/.claude/skills/web-designer-pro` (read only) | Motion rules: content visible without JavaScript, motion as enhancement | Look-neutral wiring; no classes, colours or type changed |
| `atelier-designer-pro` | `~/.claude/skills/atelier-designer-pro` (read only) | Fixed facts: Kinetrell only, photographs never replaced, Zustand state | Recipes wired, store untouched, one packshot per piece respected (BLOCKERS-motion M2) |
| `frontend-design:frontend-design` | Claude plugin `frontend-design` 1.1.1 | "One orchestrated moment" | Grammar rule 8, one entrance per page |
| `threejs-materials` | `~/.claude/skills/threejs-materials` | Configurator cloth crossfade (M1) | Node material per slot from `renderer.library.fromMaterial`, colour from `materialColor × mix(old, new, blend)` |
| `threejs-textures` | `~/.claude/skills/threejs-textures` | Swatch tiles in the crossfade | sRGB colour space kept on both samples and on the white stand-in; tiles uploaded with `renderer.initTexture` before the swap |
| `threejs-performance-optimization` | `~/.claude/skills/threejs-performance-optimization` | The per-frame update | No allocation per frame: one uniform write; the material is rebuilt once per pick; old glTF materials and the stand-in texture are disposed |
| `skills/three-agent-skills`, `skills/threejs-skills` | repo `skills/` | Same work, read for disposal and TSL texture rules | As above |
| Viro MCP (`reactviro_get_component_props`, `reactviro_get_docs` SHADER_REFERENCE) | `viro` MCP server | Viro side of M1 | Found no per-material target on `Viro3DObject`; recorded as BLOCKERS-motion M6 |

