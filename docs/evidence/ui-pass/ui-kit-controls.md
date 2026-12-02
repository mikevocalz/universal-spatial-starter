# ui-kit-controls (W2, controls): handoff

Branch `feat/ui-pass-w2-controls`, rebased on `origin/main` at `a34eb031` (W0, #117).

## Brief

Spec decisions 1, 3 and 5 for the controls, plus the W1 handoff items in scope:

1. Rounded is the default and the corner cut is a labs-only opt-in (`cut`). Root classes use the control radius, never `rounded-none`. One button system: three looks (solid, outline, ghost), three sizes, one height per size shared by Button, LinkButton, IconButton and AuthProviderButton, one focus ring, one pressed state, solid as the CTA colour. Type the API first, then move every call site in `apps/` and `packages/`.
2. Inputs edge in `border-strong`; the calendar's selected day in `accent`; NeonCheckbox `rounded-[4px]`; text links in ink with an underline instead of `text-accent`; badges and chips at the control radius, never pills; a radio group / option picker for the returns and configurator sheets, in the Select family, exported.
3. Remove this lane's radius-baseline findings and rewrite the baseline so it only shrinks.
4. Stories for every variant × size × state in light and dark, `docs/COMPONENTS.md` entries, Playwright captures in `docs/evidence/ui-pass/visual/w2-controls/`, looked at.
5. Gates, plus `pnpm verify:radius` and `pnpm verify:colour`. `verify:radius` stays in ratchet mode; the orchestrator flips it to `--strict` after both W2 lanes merge.

## Sources read (file + symbol)

- `/Users/mikevocalz/Downloads/ATELIER_UI_CONSISTENCY_PROMPT.md`: F1-F8, decisions 1-9, gates, checklist columns. Lane brief and `COMMON-BRIEF.md` (owner orders: existing kit only, no raw HTML).
- `.claude/agents/ui-kit-controls.md` (W0); `docs/evidence/ui-pass/ui-tokens.md` "What changes visually now, for W2"; `docs/evidence/ui-pass/DECISIONS.md`.
- `packages/ui/Button.tsx` (old `button` tv, `CUT_FACE`, `labelTone`), `IconButton.tsx`, `LinkButton.tsx`, `AuthProviderButton.tsx` (`providerButton`), `CopyButton.tsx`, `control-look.ts` (`controlLook`, `frameTone`, `layoutClasses`, `outerLayout`), `control-look.test.ts`.
- `packages/ui/press-scale.{tsx,web.tsx,native.tsx}` (`PressScale`), `neon/corner-cut.ts` (`ROUND_RADIUS`, `CutCorner`), `neon/CornerCutFrame.tsx`, `preset/tones.ts` (`resolveControlTone`, `resolveAccent`, `toneHex`, `TONE_CLASSES`), `cards/neon-field.ts` (`NEON_FIELD`).
- `packages/ui/TextField.tsx` (`field`, `raised`, `TextFieldSurface`), `Textarea.tsx`, `select-look.ts`, `Select.types.ts` (`SelectOption`), `VisualSelect.tsx`, `SegmentedControl.web.tsx` (radio keyboard), `radio-group.ts` (`nextRadioIndex`, `rovingTabIndex`), `html/index.tsx` (`Fieldset`, `Legend`, `Link`), `html/dom.web.tsx` (`InputBase`, `ButtonBase`, `PressBaseProps`), `tw.tsx`.
- `packages/ui/use-swiftui-colors.ios.ts`, `material-theme.ts` (`schemeOf`), `uniwind` `useUniwind` (as used by `material-host.android.tsx`): how a native colour value resolves from the scheme.
- `packages/theme/tokens.ts` (`semantic`, `radius`, `radiusRoles`), `theme.css` (`--radius-control`, `--color-cta`, `--color-focus`), `contrast.ts` (`PAIRS`, `usedAt`), `contrast.test.ts` ("every cited file exists"), `contrast-docs.ts`.
- `tooling/verify-radius.mjs` (`roundFiles`, inline-radius rule, `--write-baseline`), `tooling/verify-colour.mjs`, `tooling/ui-sweep-storybook.mjs`.
- `docs/design/mobbin/returns.md` (Meetup, H&M, Neo rows), `docs/design/mobbin/configurator.md` (Canva, IKEA rows).
- `packages/commerce/payment/appearance.ts` (`webAppearance`), `StripePayment.native.tsx`; `@stripe/stripe-react-native` `lib/typescript/src/types/PaymentSheet.d.ts` (`appearance.shapes.borderRadius`).
- `apps/storybook/.storybook/{main.ts,preview.ts}`, `apps/storybook/vitest.config.ts`, `apps/storybook/package.json` (no pseudo-state addon).
- `gh pr diff 113`, `gh pr diff 114` (SquareSettings hunks).

## Skills ledger

| Skill | Loaded from | Applied to | Artifact |
|---|---|---|---|
| no-ai-slop | Skill tool, `~/.claude/skills/no-ai-slop` | Comments over one line, COMPONENTS.md section, DECISIONS rows, this file, commits, PR body | Same files |
| atelier-designer-pro | Skill tool, `~/.claude/skills/atelier-designer-pro` (private, not copied) | Kit and tokens only, captures judged by eye, browser renders reported as such | `visual/w2-controls/` |
| product-decisions | Skill tool, `~/.claude/skills/product-decisions` | 15 choices | `DECISIONS.md`, lane ui-kit-controls |
| design:design-system | Skill tool, design 1.2.0 | One token module for every control face; Document format for the catalog | `control-look.ts`, `COMPONENTS.md` |
| design:accessibility-review | Skill tool, design 1.2.0 | 1.4.3 / 1.4.11 pairs, 2.4.7 focus captures, 2.5.8 target sizes, 4.1.2 states | `contrast.ts` control pairs, `state-*` captures, play functions |
| frontend-design:frontend-design | Skill tool, frontend-design 1.1.1 | Refused pill buttons, one radius on everything, accent links | Button looks, `LINK_TEXT`, Badge radius by size |
| impeccable | Skill tool, `~/.claude/skills/impeccable` | Operate mode; one batched look at the captures, then fixes (option cards, badge pills, focus capture). Launcher not run: kit components, not a surface | `OptionPicker.tsx`, `Badge.tsx` |
| expo:expo-ui | Skill tool, expo 1.13.9 | Law 7: SwiftUI and Compose forks keep the platform controls | `*.ios.tsx`, `*.android.tsx` |
| react-native-best-practices | Skill tool, `~/.claude/skills/react-native-best-practices` | Native press stays PressScale's Kinetrell spring; spinner colour from the Uniwind scheme | `control-spinner.tsx` |
| ecc:react-review | Not loaded through the Skill tool; the review ran as the `ecc:react-reviewer` agent on the branch diff | Correctness and a11y review | "Review" below |
| Meng To `no-ai-design-slop` | `skills/mengto/ui/no-ai-design-slop/SKILL.md` | Passive gate on every control edit | Button, Badge, chips |
| Meng To `tailwindcss` | `skills/mengto/web-design/tailwindcss/SKILL.md` | Class strings written in full, no built class names | `control-look.ts` |
| mattpocock `code-review` | `skills/mattpocock/engineering/code-review/SKILL.md` | Smell baseline: duplicated faces collapsed into one module | `control-look.ts`, `neon/CutButton.tsx` |

Two helper subagents (general-purpose) did the field/toggle family and the calendar/badge/chip/menu family in this clone under this lane's brief; their reports were checked against the files (cites, captures, tests) before use.

## Changes

### Button system (`packages/ui/control-look.ts`)

One module holds the faces: `CONTROL_BASE` (control radius, 1px edge on every look, `FOCUS_RING`, `active:scale-[0.98]`), `CONTROL_HEIGHT` sm 36 / md 44 / lg 48 (`min-h`, so a 200% label grows the control), `CONTROL_SQUARE`, `CONTROL_PAD`, `CONTROL_LABEL`, `LOOK_FACE` (solid = `cta`/`on-cta`; outline = `border-strong` edge, `text`; ghost = no edge, `text`; hover and press = `cta-pressed` or `surface-sunken`), `DESTRUCTIVE_FACE`, `DISABLED_FACE`, `LINK_TEXT`, `FIELD_FACE`, `CHIP_FACE`, and the labs helpers `cutCorner`, `cutTone`, `frameTone`.

API changes (old → new), typed as discriminated unions so neon props compile only with `cut`:

| Component | Old | New |
|---|---|---|
| Button | `variant`: `cornerCut \| neon \| primary \| accent \| outline \| ghost \| danger \| cta`; `rounded` default false; `tone`, `preset`, `corner`, `glow` always | `variant`: `solid \| outline \| ghost` (default solid); `destructive`; `cut?: false` or `cut: true \| CutCorner` unlocking `tone`, `preset`, `accent`, `glow`, `rounded` (default true) |
| IconButton | `variant`: `cornerCut \| neon \| primary \| outline \| ghost`; `tone`, `preset`, `corner`, `rounded` | `variant`: three looks; `destructive`; `cut` with `tone`, `preset`, `rounded` |
| LinkButton | `variant`: solid names only; `tone`, `preset` | `variant`: `solid \| outline \| ghost \| link`; `cut` with `tone`, `preset` |
| AuthProviderButton | unchanged props | lg height, control radius, focus ring, `aria-busy`; disabled draws the unavailable face |
| CopyButton | `tone`, `preset` | removed (ghost kit IconButton) |
| notify modal actions | `variant`: six names | `variant`: three looks, `destructive`; the neon facade keeps `cut` |
| MaskedValue | `tone`, `preset` (only fed its buttons) | removed |

The neon face moved to `packages/ui/neon/CutButton.tsx` (`CutButton`, `CutFace`, `cutLabelTone`). Native spinners resolve their colour role through `control-spinner.tsx` (Uniwind scheme) and `control-spinner.web.tsx` (CSS variable).

Call sites moved (each compiles; `pnpm typecheck` 19/19):
- `apps/web/app/(shell)/account/square/SquareSettings.tsx:120`: `variant={selected ? 'primary' : 'outline'}` → `variant="outline"` (the selected business is disabled and labelled). Open PRs #113 and #114 change this file but not this line (decision row).
- `packages/ui/ConfirmDestructive.tsx` (`danger` → `destructive`, ghost loses tone/preset), `Pagination.tsx`, `MaskedValue.tsx`, `notify-modal.tsx`, `form.tsx` (`SubmitButton` omits over the union), `audio/VoiceRecorder.native.tsx`, `cards/CardSlider.shared.tsx` (`cornerCut` + `corner` → `cut`).
- Stories: `Button`, `IconButton`, `LinkButton`, `AuthProviderButton`, `BottomSheet`, `CardsAll`, `Cursors`, `Dialog`, `FormsAll`, `Toast`, `Toolbar`.
- Dead `tone` props removed where the control now ignores it: `packages/app/screens/GameScreen.tsx:102`, `HybridScreen.tsx:45,47`, `account/ConsentSwitch.tsx:11`.

### Fields, toggles, selects (helper 1, checked)

Kit face by default, labs look through `variant="neon"` (TextField also `surface="well"`); `tone`, `preset` and `rounded` (default true) apply to the labs look only. No prop removed. TextField's default `surface` changed from `well` to `raised`. Details per component are in `docs/COMPONENTS.md` "Kit controls". Files: `TextField.tsx`, `Textarea.tsx`, `select-look.ts`, `PlainSelect.web.tsx`, `Select.native.tsx`, `Select.types.ts`, `select-semantic.ts`, `SearchBar.tsx`, `FormField.tsx`, `FieldGroup.{web,native,types,}.tsx`, `Checkbox.{tsx,web,ios,android}.tsx`, `Switch.{tsx,web,native,ios,android,types}.tsx`, `Slider.{tsx,web,native,ios,android,types}.tsx`, `SegmentedControl.{tsx,web,native,ios,android,types}.tsx`, their stories, `form.stories.tsx`.

### Calendar, badge, chips, menu (helper 2, checked)

`CalendarMonthGrid` (selected = `accent`/`on-accent`, today = `border-strong` ring, control radius), `YearGrid`, `Badge` (no pill; `shape` and `rounded` removed; md control radius, xs/sm `rounded-sm` after the captures showed pills), `FilterBar` (`CHIP_FACE`; `surface`, `tone`, `preset` removed), `Menu.web.tsx` + `Menu.types.ts` (`tone`, `preset` removed), `StatusRow.tsx` (focus box `rounded-control`, action link `LINK_TEXT`), `cards/NeonCheckbox.tsx:85` (`rounded-[4px]` → `rounded-sm`), `cards/slider-items/CardSliderImageItem.tsx:110` and `Elements.stories.tsx:49` (removed `shape`).

### OptionPicker (new, exported)

`packages/ui/OptionPicker.tsx`, `OptionPicker.stories.tsx`; exported from `@acme/ui` as `OptionPicker`, `OptionPickerProps`, `PickerOption`. The Select family's option shape plus `description` and `detail`, `layout="list"` (return reasons, Meetup / H&M in `returns.md`) or `"cards"` (finishes with a swatch and a price difference, Canva / IKEA in `configurator.md`). `Fieldset` + `Legend`, one `radiogroup`, roving tabindex and arrow keys from `radio-group.ts`, chosen = accent edge, accent ring and a check.

### Links (W1 item)

`LINK_TEXT` (`text-text`, `border-strong` underline, `text` underline on hover) exported from `@acme/ui/control-look` and `@acme/ui`; `LinkButton variant="link"`. The 16 `text-accent underline` link sites now use it: `apps/web/app/consent-prompt.tsx`, `packages/app/configurator/StudioSections.tsx`, `ConfiguratorScreen.tsx` ×2, `lighting/LightingControls.tsx`, `exports/ExportPanel.tsx` ×2, `spaces/RoomEditorScreen.tsx` ×3, `screens/consent/ConsentPrompt.tsx`, `showroom/ShowroomRoomScreen.tsx`, `screens/roots/HomeScreen.tsx`, `ShowroomScreen.tsx`, `screens/labs/directions/IndexHome.tsx`, `IndexProduct.tsx`. Not changed (not links; W3): `MembershipConfirmed.tsx:17`, `membership/parts.tsx:181`, `ShowroomRoomScreen.tsx:92`, `ProductScreen.tsx:125`, `HomeScreen.tsx:61`, `foundation.stories.tsx:137`.

### Web semantics (`packages/ui/html/dom.web.tsx`)

`InputBase` maps `role="searchbox"` to `type="search"` (SearchBar was announced as a plain text field). `ButtonBase` sets `aria-pressed` from `accessibilityState.selected` on plain buttons and accepts `aria-pressed` and `aria-current`; CalendarMonthGrid marks today with `aria-current="date"`.

### Radius findings and baseline

- Removed: Button, IconButton, TextField (+ story), Textarea story, Badge ×3, SearchBar, Slider.web, StatusRow, NeonCheckbox, `adaptive-panes/PaneToggle.tsx`, `adaptive-panes/SidebarSection.tsx`, and the two inline-radius findings in `packages/commerce/payment` (now `controlShape` from `packages/theme/tokens.ts`, 8px).
- `tooling/verification/radius-baseline.json` rewritten: 51 → 35 findings. Left for other lanes: `neon-field.ts` ×2, `dialog-card.tsx`, `TabBar.web.tsx`, `audio/PlayerShell.tsx`, `cards/CardSlider.web.tsx`, `elements/Timeline.tsx` ×3, `cursors/shapes.tsx`, `motion-recipes/BagTravel.*`, the stories `DropZone`, `EmptyState`, `VirtualList`, `foundation`, `primitives`, `layout/Container`, and the `rounded-full` uses in `packages/app/screens` and `packages/camera/lab-ui.tsx`.

### Contrast

`packages/theme/contrast.ts`: cites moved to the new lines; the kit field pairs now measure `border-strong`; new pairs for the outline edge, outline and ghost labels at rest and on hover, the pressed CTA, destructive labels, the disabled label, the Apple sign-in label, link text and underline, the chosen option, selected day and today ring, the checkbox mark, switch track and thumb, and menu labels. All pass in both schemes; `CONTRAST.md` and the generated `DESIGN_SYSTEM.md` tables regenerated with `node packages/theme/contrast-docs.ts`.

### Docs

`docs/COMPONENTS.md` "Kit controls (`@acme/ui`)"; `docs/design/ui-pass/CHECKLIST.md` rows for every story of the components above plus PlainSelect, SemanticSelect, VisualSelect, CalendarDatePicker; DECISIONS and SKILLS rows.

## Commands and results

Node 24 (`/opt/homebrew/bin/node`), pnpm 12.25.1 through `npx -y pnpm@12.25.1` (the pnpm shim at `~/Library/pnpm/.tools/pnpm/12.25.1` fails with ENOEXEC; same version, same lockfile). `TMPDIR=/Volumes/QNX/tmp/uss-tmp`, `PLAYWRIGHT_BROWSERS_PATH=/Volumes/QNX/cache/ms-playwright`. Logs: `/Volumes/QNX/work/w2c-g-*.log`.

| Command | Result |
|---|---|
| `pnpm install --frozen-lockfile` | pass, "Done in 3.7s using pnpm v12.25.1" |
| `pnpm typecheck` | pass, 19 of 19 tasks |
| `pnpm lint` | pass, 19 of 19 tasks; 1 warning in `packages/ui/scheduling/AdminSchedule.tsx:7` (`import/first`), a file this branch does not touch |
| `pnpm test` | pass, 19 of 19 tasks: theme 870/0, ui 338/0, app 123/0, payload 339/0, commerce 51/0, storybook 93 files, 366 tests passed |
| `pnpm verify:semantic-ui` | pass, "1684 source files, 0 raw intrinsic occurrences in 0 files" |
| `pnpm verify:routes` | pass, 44 live, 17 planned |
| `pnpm verify:radius` | pass (ratchet), "no new findings; 35 of 35 baseline findings remain" |
| `pnpm verify:colour` | pass (ratchet), "no new findings; 123 of 123 baseline findings remain" |
| `pnpm build:web` | pass |
| `node --test packages/ui/control-look.test.ts` | 12 pass |
| `npx storybook build` (apps/storybook) | pass |
| `vitest run` on the 33 control and call-site story files | first run 148 pass / 3 fail (SearchBar States and Focus: no searchbox role on web; CalendarMonthGrid Focus: selected day had no state on web); after the `dom.web.tsx` fix, all pass (also in the full `pnpm test`) |

## Screenshots

`docs/evidence/ui-pass/visual/w2-controls/`: 260 PNGs. 224 come from `tooling/ui-sweep-storybook.mjs` (static Storybook, 900px wide, reduced motion, light and dark through `data-theme`, so the dark captures are dark), one `<story id>--<theme>.png` per story of Button, IconButton, LinkButton, AuthProviderButton, CopyButton, TextField, Textarea, Select, OptionPicker, Checkbox, Switch, Slider, SegmentedControl, SearchBar, FormField, FieldGroup, Form, CalendarMonthGrid, YearGrid, Badge, FilterBar, Menu and StatusRow; manifests in `manifests/`. `state-<look>--{hover,pressed,focus-visible}--{light,dark}.png`: real hover, mouse-down and keyboard-focus states for solid, outline and ghost Button, outline IconButton, solid LinkButton and the text link, from a Playwright script against the same build.

All captures were opened, as per-component contact sheets. What they showed and what changed:
- OptionPicker `cards` crushed the label column into a one-letter-wide strip: rebuilt as a vertical card (swatch and check on top, label, description, detail), recaptured.
- Badge xs and sm at 8px read as pills: moved to `rounded-sm`, recaptured.
- The first focus capture tabbed past the control: recaptured after a reload, ring visible on every look.
- The chosen option card differed from the rest only by a 1px green edge: added an accent ring, recaptured.
- The OptionPicker story swatches used scheme tokens, so "walnut" turned pale at night: moved to palette steps, which stay put in both schemes, recaptured.

No pill and no square control remains in the kit captures; square and night faces appear only in the stories named "Labs (neon)". These are browser renders, not device evidence.

## Review

`ecc:react-reviewer` agent on `git diff origin/main...HEAD`. Findings and what was done:

| Severity | Finding | Fix |
|---|---|---|
| High | `dialog-actions.ts` still read `variant === 'danger'`, so a destructive Button never became the SwiftUI alert's destructive role; its tests still passed `variant: 'danger'` | Reads `destructive === true`; tests pass `destructive: true` (6 pass) |
| Medium | OptionPicker: when the chosen or first option is disabled the group had no Tab stop | The stop is the chosen enabled option, else the first enabled one |
| Medium | AuthProviderButton Apple loading spinner in `text-muted` on the ink face | `bg` role on the Apple face; loading keeps the provider face (as Button does) |
| Low | CutButton drew the disabled frame while loading and set no `aria-busy` | Frame follows `disabled` only; `aria-busy` set |
| Low | OptionPicker and Checkbox error and hint text not linked to the control | `aria-describedby` to the message id |
| Low | Slider webkit thumb 1px off centre (`-mt-2` for a 10px track) | `-mt-[7px]` |

## NOT VERIFIED

- Native rendering of every control (iOS, Android, other native targets): typecheck only. Devices run in W7.
- The kit-drawn native fallbacks `Checkbox.tsx` and `Switch.native.tsx` re-export the `.web.tsx` implementation for native targets that have no platform fork; they type-check but were not rendered on such a target.
- The `appearance: base-select` picker styling: Chromium headless supports it, but no capture opens the picker.
- Stripe Payment Element and PaymentSheet at 8px: the value is passed; neither was rendered (needs Stripe keys).
- One CTA per view on the real routes: the kit makes `solid` the CTA colour, and existing call sites that rendered the default variant now render it. Routes with more than one default Button need a W3 pass.
- `ecc:react-review` was not loaded as a skill; the agent review stands in.

## Open questions

None for the orchestrator. For other lanes, recorded as requests rather than edits:
- ui-kit-surfaces: the remaining radius findings listed above, and `cards/neon-field.ts` `rounded-none` (TextField and the other fields override it with `rounded-control` when `rounded` is true).
- W3: the six non-link `text-accent` uses listed under Links; screens with more than one solid Button.
- Storybook: `apps/storybook/.storybook/preview.ts` sets only `color-scheme`; captures here set `data-theme` the way the W0 sweep does.
