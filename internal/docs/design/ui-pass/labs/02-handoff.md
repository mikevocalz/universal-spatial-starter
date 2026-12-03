# Labs: handoff

Files: `packages/app/screens/{parts,ShowcaseScreen,NativeScreen,HybridScreen,GameScreen}.tsx`, `packages/camera/lab-ui.tsx`.

## Look

Night ground (`bg-ink-950`), ink panels, royal accents: the labs look, kept on purpose (decision 1). Corners follow the radius roles like everything else.

| Element | Before | After |
|---|---|---|
| Glow discs behind the hero and frame | `rounded-full` coloured blobs | removed (decorative, and full circles are reserved for avatars, switches, dots and loaders) |
| `Panel` | square | `rounded-media`, `overflow-hidden`; label dot `rounded-xs` |
| "Live workspace" chip | square | `rounded-control` |
| Labs `ActionButton` | hand-built square Pressable | kit `Button`, `cut` + `tone="royal"`, solid or outline, size lg |
| Camera Lab button | hand-built `rounded-full` pill | kit `Button`, `cut` + royal |
| Camera Lab title scrim | `rounded-full` | `rounded-control` |
| Camera Lab status panel | `rounded-2xl` (over the ceiling) | `rounded-surface` |
| Detection box and its label | `rounded-lg`, `rounded-md` | `rounded-media`, `rounded-control` |
| `/native` search | raw `TextInput` | kit `SearchBar variant="neon" tone="royal"` |
| Stat tiles, rows, demo cards | square | `rounded-control` / `rounded-media`; left-ruled items `rounded-r-*` |
| Game stage | square | `rounded-surface` |

## One primary per view

`/native`: "Scan with Camera Lab" (native only) is solid; Back, Show/Hide inspector are outline. `/game`: Start/Resume solid, Pause outline while running. Camera Lab: the status action solid, Close outline.

## Breakpoints

Unchanged: `/native` splits at `resolveWorkspaceLayout`; `/hybrid` and `/game` split when wide. Fold NOT VERIFIED on a device.
