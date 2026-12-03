# Configure: system

Skill: `design:design-system` (loaded). Diff read from the W3 working tree. The 3D renderer, scene params and `configurator-scene` are unchanged.

## Token diffs

None in `packages/theme/tokens.ts`.

## Kit additions

None new in this lane. `SceneFrame` (W2, PR #120) already owns the stage corner (`rounded-surface`), fill and aspect.

## Variants used

`Button` solid lg fullWidth; `LinkButton` outline (native AR) and solid (`NoModel`); `SceneFrame` default; `SemanticSelect skin="semantic"`.

## Hardcoded values removed (before, after)

| Before | After |
|---|---|
| `const cta = 'min-h-12 items-center justify-center self-start bg-cta px-7 hover:opacity-90 focus-visible:outline-2 ...'` on a `Pressable role="button"` with `aria-disabled`, `aria-busy` and `opacity-60` | `Button title={busy ? copy.adding : copy.addToBag} size="lg" fullWidth disabled loading` |
| `const quiet = 'min-h-12 ... border border-border-strong px-7 ...'` wrapping "View in your room" | `LinkButton variant="outline"` |
| `NoModel` back link as `Link > View className={cta}` | `LinkButton` (solid) |
| Root `Main className="w-full max-w-content-wide ..."` | `View` with the same classes: the shell already renders `main`, so the page had two |
| import of `Main`, `Pressable` from `@acme/ui/tw` | removed |

## Hardcoded values still present

- `StudioSections.tsx` locked lighting `Pressable ... focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus` instead of `FOCUS_RING`; label uses `LINK_TEXT` correctly.
- "View bag" is `Link > Text LINK_TEXT` with no `min-h`; the product page uses `LinkButton variant="link"` for the same action.
- `StudioSections.tsx` JSX is indented two levels deeper than its fragment (formatting only).
- The scene `sky: atelier.linen` and `ground: atelier.well` read raw palette entries, not semantic roles; they are renderer inputs, left as they were.
