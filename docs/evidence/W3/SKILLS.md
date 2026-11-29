# W3 skills ledger (native control roles, contract PR)

Format: `docs/spec/prompts/SKILLS.md` §L. "Loaded" means the skill was invoked through the Skill tool in the session that did the work.

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `expo:expo-ui` | Claude plugin `expo` 1.13.9 | Which layer (universal, `swift-ui`, `jetpack-compose`) owns each control; the universal `Host` lacks `colorOverrides` | `docs/evidence/W3/INVENTORY.md` |
| `expo:expo-ui-jetpack-compose` | Claude plugin `expo` 1.0.0 | Read the installed `.d.ts` files: `MaterialColors`, `isDynamicColorAvailable`, `Host` `colorOverrides` and `seedColor`, the Compose control exports | `packages/theme/native-roles.ts`, `INVENTORY.md` replacement column |
| `expo:expo-ui-swift-ui` | Claude plugin `expo` 1.0.0 | `Host` `seedColor`, `tint`, `foregroundStyle`, `ShapeStyle`, `pickerStyle`, `Alert`, `ConfirmationDialog`, `Toggle`, `ProgressView` | `SWIFTUI_COLORS`, `INVENTORY.md` |
| `ecc:design-system` | ECC plugin 2.2.3 | One semantic layer feeding both toolkits; the role table is generated, not hand-typed | `native-roles.ts`, `contrast-docs.ts`, `docs/design/CONTRAST.md` |
| `accessibility` | `~/.claude/skills/accessibility` | SC 1.4.3, 1.4.6 and 1.4.11 thresholds per pair; decorative rows carry a reason | `native-contrast.ts`, `native-roles.test.ts` |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Red-green on the AA test (remapping `onPrimary` to `structure` failed 6 subtests and the override test; restoring it passed); every gate exit code read from its log | `PERF.md`, PR body |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | Commit message, PR body, this folder, the CONTRAST.md prose | PR body, `docs/evidence/W3/` |

## W3c (web native controls)

| Skill | Loaded from | Applied to | Artifact |
| --- | --- | --- | --- |
| `accessibility` | `~/.claude/skills/accessibility` | SC 4.1.2 (one dialog role, names from `<label for>` and `aria-label`), 2.4.3 focus return, 1.4.11 for the picker focus outline (3.04:1 light) | `Dialog.web.tsx`, `Select.web.tsx`, `CONTRAST.md` row "focus outline on highlighted picker row" |
| `ecc:frontend-a11y` | ECC plugin 2.2.3 | Label and error wiring on the Select; modal focus in and out; decorative scrim `aria-hidden` and not focusable | `Select.web.tsx`, `Dialog.web.tsx` |
| `ecc:react-patterns` | ECC plugin 2.2.3 | Mount the open dialog as its own component so its layout effect owns `showModal()` and cleanup; no derived state | `Dialog.web.tsx` |
| `frontend-patterns` | `~/.claude/skills/frontend-patterns` | Platform fork by file extension, shared surface module, props in a types file | `dialog-card.tsx`, `Dialog.types.ts`, `progress/progress-root*.tsx` |
| `ecc:motion-patterns` | ECC plugin 2.2.3 | Modal rules (focus trap, Escape, scroll lock, role); exit plays before unmount | `KineticDrawer.web.tsx`, `modal-scroll-lock.web.ts` |
| `verification-before-completion` | `~/.claude/skills/verification-before-completion` | Red-green on the story checks; every gate exit code read from its log | `REVIEW.md`, `PERF.md` |
| `no-ai-slop` | `~/.claude/skills/no-ai-slop` | This section, the other W3c sections, code comments, commit message, PR body | `docs/evidence/W3/` |
