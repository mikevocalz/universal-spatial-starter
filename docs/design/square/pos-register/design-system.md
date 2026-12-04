# Point of Sale, register: design system use

## Kit entries

`@acme/ui/admin` renders through `react-native` and Uniwind, which Medusa's admin Vite build cannot resolve, so the page uses the DOM-safe entries only, as the Square sync screen does (`docs/design/square/synchronization/design-system.md`).

| Import | Used for |
|---|---|
| `@acme/ui/html/host`: `Section`, `Header`, `Heading`, `View`, `Paragraph`, `Text`, `List`, `ListItem`, `Label`, `Input`, `Select`, `Button`, `Link`, `Fieldset`, `Legend` | All structure and controls |
| `@acme/ui/html/elements`: `Button`, `Form` | Tabs (`role="tab"`, `tabIndex`, `onKeyDown`) and real forms so Enter submits |
| `@acme/ui/admin/table`: `DataTable`, `ColumnDef` | Transactions, session history, Square drawer shifts, devices, staff |
| `@acme/ui/use-instance-store`: `useInstanceStore`, `useStore` | The page store and the register store holder |

`@medusajs/ui` was considered: its `Container`, `Heading`, `Button` and `StatusBadge` would render the same tokens, but they are raw-element components outside the kit and the sibling sync screen does not use them. One look across Square sync and Point of Sale won over a second component source.

## Tokens

Dashboard Tailwind tokens from `@medusajs/ui-preset`, the same set as Square sync. No hex, no arbitrary values.

| Role | Classes |
|---|---|
| Card | `rounded-lg bg-ui-bg-base shadow-elevation-card-rest`, rows split by `divide-ui-border-base` |
| Page title / card heading / body | `txt-xlarge-plus`, `txt-compact-medium-plus`, `txt-small` |
| Secondary, tertiary text | `text-ui-fg-subtle`, `text-ui-fg-muted` |
| Status chip | `bg-ui-tag-{green,orange,red,neutral,blue}-bg` + `-text` + `-border` |
| Primary, secondary, destructive button | `bg-ui-button-inverted`, `bg-ui-button-neutral`, `bg-ui-button-danger` with their `shadow-buttons-*` |
| Field | `bg-ui-bg-field shadow-borders-base`, error `shadow-borders-error` |
| Focus | `focus-visible:shadow-borders-focus` |
| Amounts | `tabular-nums`, so totals line up in the cart and receipts |
| Ids (order, payment, device) | `font-mono break-all` |

## Restraint

One primary button per state: **Charge {total}** while building the sale, **New sale** on the receipt. The total in the receipt is the only large number on the page (`txt-xlarge-plus`). Colour appears on status chips, stock warnings, the Remaining line of a split and the banners, nowhere else. No gradients, no icons standing in for words (the stepper uses − and + glyphs with full accessible names).

## New pieces

In `components/pos/pos-ui.tsx`: `ActionButton` (adds `danger`, `type="submit"`, `wide`), `Tag`, `Panel`, `StateBlock`, `InlineMessage`, `Status`, `Field`, `SelectField`, `SmallForm`, `MoneyRow`, `SectionTabs`. They repeat the sync screen's `sync-ui.tsx` classes; the two files are candidates to merge into one `components/admin-ui.tsx` once both screens land (`sync-ui.tsx` belongs to another change, so it was not edited here).

`components/pos/web-payments.tsx`: `SquareMethodHost`, a labelled group that Square's SDK fills with its iframe; React renders nothing inside it.
