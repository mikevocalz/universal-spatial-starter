# Square sync screen: design system use

## Constraint found while building

`@acme/ui/admin` is the console barrel, but its Button, SegmentedControl, Badge, Banner, EmptyState, KeyValueList and `notify` render through `react-native` (`Platform`, Pressable) and `./tw` (Uniwind). Medusa's admin is bundled by Medusa's own Vite config with no react-native-web alias, and `apps/medusa` does not depend on `react-native`. The Payload admin host has the same limit (apps/admin-vite/vite.config.ts) and uses only the DOM entries. This screen does the same.

DOM-safe kit entries used:

| Import | Used for |
|---|---|
| `@acme/ui/admin/table` → `DataTable`, `ColumnDef` | Every table: TanStack columns, visually hidden caption, record layout under 600 px, loading rows, `emptyState` |
| `@acme/ui/admin/form` → `useAppForm` (`form.AppField` → `field.Select`, `form.AppForm` → `form.SubmitButton`) | Settings section |
| `@acme/ui/html/host` → `Section`, `Header`, `Heading`, `View`, `Paragraph`, `Text`, `List`, `ListItem`, `Label`, `Select`, `Button` | All structure and controls |
| `@acme/ui/html/elements` → `Button` | Tab buttons, which need `aria-selected`, `tabIndex` and `onKeyDown` that the host Button's prop type does not expose |
| `@acme/ui/use-instance-store` → `useInstanceStore`, `useStore` | Page state |

## Tokens

Colours, type and elevation come from the dashboard's own `@medusajs/ui-preset` Tailwind tokens, so the screen sits inside Medusa Admin without a second visual language. No hex values, no arbitrary values.

| Role | Classes |
|---|---|
| Card | `rounded-lg bg-ui-bg-base shadow-elevation-card-rest`, rows split by `divide-ui-border-base` |
| Title / section heading / body | `txt-xlarge-plus`, `txt-compact-medium-plus`, `txt-small` |
| Secondary and tertiary text | `text-ui-fg-subtle`, `text-ui-fg-muted` |
| Status chip | `bg-ui-tag-{green,orange,red,neutral,blue}-bg` + `-text` + `-border` |
| Primary / secondary button | `bg-ui-button-inverted shadow-buttons-inverted` / `bg-ui-button-neutral shadow-buttons-neutral` |
| Focus | `focus-visible:shadow-borders-focus` |
| Disabled | `bg-ui-bg-disabled text-ui-fg-disabled` |
| Ids (Square order, variation, location) | `font-mono`, `break-all` |

ATELIER restraint: one primary button on the page (Process events now), colour only on status chips and result messages, no gradients, no glow, no sparkline.

## New pieces, and why

Kept local in `apps/medusa/src/admin/components/square/sync-ui.tsx`, built only from the entries above:

| Piece | Why not an existing component |
|---|---|
| `SectionSwitch` | `SegmentedControl` is React Native. Ten sections also exceed what a segmented control should hold; this is a WAI-ARIA tab list from `sm` up and a labelled `Select` below. |
| `ActionButton` | Host `Button` is unstyled; `@acme/ui/admin/form` `Button` hard-codes "Saving…" as its busy text. Adds per-action busy text and a row-specific accessible name. |
| `Tag` | `Badge` is React Native. |
| `Panel`, `StateBlock`, `FailureBlock`, `RemoteTable`, `Pager` | Compositions; no new visual primitive. |

Kit follow-up: a `SegmentedControl.host.tsx` / `Badge.host.tsx` in `packages/ui` (beside `DataTable.host.tsx`) would let Medusa and Payload admins drop these local pieces. Not done here: `packages/ui` is outside this change.
