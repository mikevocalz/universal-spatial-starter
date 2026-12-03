# Inbox: system notes

Fallback: Brad Frost (atomic design) and Nathan Curtis (component inventories), since this records token and component diffs rather than a new system.

## Token and role diffs (this lane)

| Where | Before | After |
|---|---|---|
| Own message bubble | `bg-cta` + `text-on-cta`, square | `bg-surface-sunken` + `text`, `rounded-media`. CTA colour stays on the primary action (decision 4) |
| Other side's bubble | `bg-surface-raised`, square | `border border-border bg-surface-raised`, `rounded-media` |
| Quote, product, room cards | `border-2 border-border bg-surface-raised p-4`, square | kit `Card` page surface, `size="sm"` (raised, 1px `border`, `rounded-media`) |
| Topic and room choice | page-local `ChoiceChip` (square, `border-2`, selection by `border-text`) | kit `OptionPicker layout="cards"` (control radius, accent edge and check on the chosen option) |
| Buttons | page-local `ActionButton` (square `bg-cta`, `border-2 text-muted`) | kit `Button` solid / outline, `size="lg"` |
| Text links | `text-text underline`, square focus box | `LINK_TEXT`, `rounded-xs` focus box |
| Remove-line control | `Pressable` with a "×" glyph | kit `IconButton` ghost with the `X` icon |
| Empty list | heading and paragraph | kit `EmptyState` with the `empty` motif |
| Thread row | square focus outline | `rounded-control` face, `hover:bg-surface-sunken`, `px-2` |

## Hardcoded values found

- `"Sign in"` was a literal in `ConversationScreen` (signed-out action). Moved to `threadCopy.signIn`.
- No hex, no arbitrary radius, no `rounded-full` in the inbox files (`grep` in the lane handoff).

## State

The 32 bare `useState` calls in `InboxScreen` (9) and `ConversationScreen` (23) are now a Zustand instance store through `useFields` (`packages/app/screens/inbox/local-state.ts`), which wraps the kit's `useInstanceStore` + `useStore`. The setter keeps React's value-or-updater shape so behaviour did not change.
