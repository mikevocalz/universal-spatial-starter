# Configure: handoff

Skill: `design:design-handoff` (loaded). Source: `packages/app/configurator/ConfiguratorScreen.tsx`, `StudioSections.tsx`, `packages/app/copy/configurator.ts`, `copy/lighting.ts`; frame `packages/ui/layout/SceneFrame.tsx`. Web only; fold postures do not apply on web, foldables are W4.

## Grid and widths

Outer `ScrollView flex-1 bg-bg` (the shell provides `main`); body `max-w-content-wide self-center px-4 md:px-10 pt-8 pb-24 gap-10`.

| Width | Header | Stage | Options |
|---|---|---|---|
| 320 / 375 | back link, H1 `text-4xl`, intro `max-w-content-measure` | `SceneFrame` full width, `aspect-square` | below the stage, full width |
| 768 | H1 `md:text-5xl`, gutter `md:px-10` | `md:aspect-[4/3]` | below the stage |
| 1024 | as 768 | `lg:basis-7/12`, row with options (`lg:flex-row lg:items-start`) | `lg:min-w-0 lg:flex-1` |
| 1440 | as 1024, capped at 72rem | as 1024 | as 1024 |

## Tokens

`bg`, `text`, `text-muted`, `border` (section rules), `surface-sunken` (SceneFrame fill and the scene `background` param from `semantic['surface-sunken'][scheme]`), `cta` / `on-cta`, `danger` (refusal), `border-strong` (outline links), `focus`; radius `rounded-surface` (SceneFrame), `rounded-control` (buttons, selects).

## Components

| Element | Kit component | Variant / props |
|---|---|---|
| Back | `Link` + `Text` | `LINK_TEXT` |
| Stage | `SceneFrame` > `ConfiguratorCanvas` | default `aspect="stage" surface="page"`, `aria-busy` while loading |
| Fallback stage | `ModelStage` (Viro) | when `status === 'failed'` or `backend === 'none'` |
| Options | `SemanticSelect` per option | `skin="semantic"`, swatch `preview`, premium values suffixed `· Studio+ finish` |
| Add to bag | `Button` | solid, `size="lg"`, `fullWidth`, `disabled={!variant?.available}`, `loading={busy}` |
| View bag | `Link` + `Text` | `LINK_TEXT` |
| View in your room (native only) | `LinkButton` | `variant="outline"` |
| Lighting (Studio+) | `PremiumGate` > `LightingControls` | locked: `Pressable` with `LINK_TEXT` label |
| Design sheet | `ExportPanel` | below lighting |
| No model | `NoModel` | H2, body, `LinkButton` solid back to the product |

## States

| State | Renders |
|---|---|
| Loading product | `PageSkeleton` |
| Product read failed / offline | `LoadFailed` (solid retry) |
| Missing product | `ProductMissing` |
| No approved model | `NoModel` |
| Model loading | `SceneFrame aria-busy`, centred `copy.modelLoading` |
| Model failed | Viro `ModelStage` + `copy.modelFailedBody` |
| No WebGPU | Viro `ModelStage` + `copy.noWebGpuBody` |
| One finish only | `copy.noMaterialsBody` |
| Material picked / no tile | `materialPicked(name)` / `noSwatch` (polite) |
| Premium finish picked | `premiumPreview` |
| Adding / added / refused / unavailable | Button `loading`; `added(1)` + View bag; `refused(message)` in `text-danger`; `unavailable` |
| Studio+ checking / locked / member | `lightingCopy.checking`; locked link; `LightingControls` |
| Signed-out | Lighting shows the locked link; the gate opens the plans route |

CTA for this view: "Add to bag" (`Button` solid). `NoModel` replaces the body and carries its own single solid `LinkButton`.
